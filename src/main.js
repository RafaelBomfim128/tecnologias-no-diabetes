require('dotenv').config();

const { apiBaseUrl, apiKey, NODE_ENV, domainSite } = require('./config/constants')
const readSheetData = require('./utils/readSheetData');
const updateSheetLinks = require('./services/sheetUpdater');
const { writeColumn, writeRange, prepareTextBlock } = require('./services/sheetUpdater');
const { checkIncompleteRows, getWarnings, warningsBlock, MAX_LINES } = require('./utils/buildWarnings');
const { fetchFaqFeedback, faqFeedbackColumn } = require('./services/faqFeedback');
const { fillShortPaths } = require('./utils/fillShortPaths');
const formatLinksDownloads = require('./formatters/downloadsFormatter');
const formatLinksTutorials = require('./formatters/tutorialsFormatter');
const { parseFaqRows, renderFaq, faqImageLinks, faqLinkColumn } = require('./formatters/faqFormatter')
const formatNotificationsData = require('./formatters/notificationsFormatter')
const { formatGroups, formatGroupRedirects } = require('./formatters/groupsFormatter')
const formatSupport = require('./formatters/supportFormatter');
const formatOldPaths = require('./formatters/oldPathsFormatter');
const generateEncryptedQuizFile = require('./generators/generateEncryptedQuizFile');
const { generateServiceWorker } = require('./generators/generateServiceWorker');
const { applySheetCategories } = require('./services/sheetCategories');
const { downloadCategoryImages } = require('./generators/categoryImages');
const { downloadFaqImages } = require('./generators/faqImages');
const generateSitemap = require('./generators/generateSitemap');
const generateRedirects = require('./generators/generateRedirects');
const generateSearchIndex = require('./generators/generateSearchIndex');
const { generateAssistantCorpus } = require('./generators/generateAssistantCorpus');
const { generateAllThumbnails } = require('./generators/thumbnailGenerator');
const { mergeMaterials, pendingCredits, materialRedirects } = require('./services/materials');
const { copyStatic } = require('./generators/copyStatic');
const { enrichDownloads, buildTutorialCatalog, buildSearchIndex, tools } = require('./services/catalog');
const buildPages = require('./config/pages');
const { renderToFile } = require('./templates/htmlCompiler');

// Abas novas (ex.: Grupos) podem ainda não existir na planilha: o site é gerado sem elas.
async function readOptionalSheet(range) {
    try {
        return await readSheetData(range);
    } catch (error) {
        console.warn(`Aba opcional não encontrada (${range}): ${error.message}`);
        return [];
    }
}

async function main() {
    const offline = process.env.SHEETS_SOURCE === 'cache';

    const downloads = await readSheetData('Downloads!A:F');
    const tutorials = await readSheetData('Tutoriais!A:E');
    const faq = await readSheetData('FAQ!A:L');
    const notifications = await readSheetData('Avisos!A:D');
    const quiz = await readSheetData('Quiz!A:J');
    const groupsRows = await readOptionalSheet('Grupos!A:F');
    const categoryRows = await readOptionalSheet('Categorias!A:G');
    const supportRows = await readOptionalSheet('Atendimento!A:H');

    // Aba "Categorias": título, grupo, cor, imagem e palavras de busca de cada sensor/app
    const remoteImages = applySheetCategories(categoryRows);
    await downloadCategoryImages(remoteImages, { offline });

    // "Caminho curto" dos tutoriais é opcional: se estiver vazio, cria a partir do título
    const filledShortPaths = fillShortPaths(tutorials, downloads.map(row => row[1]));
    if (filledShortPaths > 0) {
        console.log(`${filledShortPaths} caminho(s) curto(s) criado(s) automaticamente na aba Tutoriais.`);
        if (NODE_ENV !== 'read_only' && !offline) {
            await writeColumn('Tutoriais', 'B', tutorials.map(row => row[1]));
        }
    }

    // Linhas pela metade não aparecem no site: vira aviso na aba Publicar
    checkIncompleteRows(tutorials, {
        tab: 'Tutoriais', consider: [0, 1, 2, 3, 4], effect: 'O vídeo não aparece no site.',
        required: { 0: 'o título', 2: 'o link completo', 3: 'a categoria' }
    });
    checkIncompleteRows(downloads, {
        tab: 'Downloads', consider: [0, 1, 2, 3, 5], effect: 'O app não aparece no site.',
        required: { 0: 'o título', 1: 'o caminho curto', 2: 'o link completo' }
    });

    const downloadsFormatted = formatLinksDownloads(downloads);
    const tutorialsFormatted = formatLinksTutorials(tutorials);
    // FAQ: prints das respostas ("Imagem: <link>") são baixados antes de montar o HTML
    const faqParsed = parseFaqRows(faq);
    const faqImages = await downloadFaqImages(faqImageLinks(faqParsed), { offline });
    const faqFormatted = renderFaq(faqParsed, faqImages);
    const notificationsFormatted = formatNotificationsData(notifications);
    const groupsFormatted = formatGroups(groupsRows);
    // Aba "Atendimento": contatos do SAC de cada sensor, usados no assistente de garantia
    const supportFormatted = formatSupport(supportRows);

    // Link curto do assistente de garantia: tecnologiasnodiabetes.com.br/garantia
    const toolRedirects = 'garantia  /assistente-garantia.html  302';
    // Materiais que viraram link: o endereço antigo do PDF leva ao site oficial
    await generateRedirects(downloads, tutorials, [formatGroupRedirects(groupsFormatted), toolRedirects, formatOldPaths([...downloads, ...tutorials]), materialRedirects()].filter(Boolean).join('\n'))

    // No modo offline só regera o quiz se houver cópia da aba Quiz (senão usa o último arquivo gerado).
    if (!offline || quiz.length > 0) {
        await generateEncryptedQuizFile(quiz);
    } else if (!generateEncryptedQuizFile.restoreEncryptedQuizFile()) {
        console.warn('Quiz sem dados no modo offline: rode "npm run sheets:cache" uma vez para ter o quiz local.');
    }

    if (NODE_ENV !== 'read_only' && !offline) {
        await updateSheetLinks('Downloads', 'E', downloads);
        await updateSheetLinks('Tutoriais', 'F', tutorials);
        // Coluna L do FAQ: endereço da página de cada dúvida (só grava se mudou)
        const faqLinks = faqLinkColumn(faq, faqParsed, domainSite);
        if (faqLinks.some((link, i) => link !== String((faq[i] && faq[i][11]) || '').trim())) {
            await writeColumn('FAQ', 'L', faqLinks);
        }
        // Coluna M do FAQ: votos do "Isso ajudou?" (só se o token do backend estiver configurado)
        const feedback = await fetchFaqFeedback({ baseUrl: process.env.API_BASE_URL, token: process.env.FAQ_FEEDBACK_TOKEN });
        if (feedback) {
            await writeColumn('FAQ', 'M', faqFeedbackColumn(faq, feedback));
        }
    }

    // Materiais: arquivos de public/pdfs + créditos e links de src/config/materials.json
    const pdfFiles = await generateAllThumbnails();
    const pdfDataToHtml = mergeMaterials(pdfFiles);
    const waitingFiles = pendingCredits(pdfFiles);
    if (waitingFiles.length) console.log(`Materiais com crédito pronto, aguardando o PDF em public/pdfs: ${waitingFiles.length}`);
    copyStatic();
    const mostRecentNotificationId = notificationsFormatted[0]?.id || '';

    const downloadsEnriched = enrichDownloads(downloadsFormatted);
    const tutorialCatalog = buildTutorialCatalog(tutorialsFormatted);
    generateSearchIndex(buildSearchIndex({
        downloads: downloadsEnriched,
        tutorialCatalog,
        faq: faqFormatted,
        pdfDataToHtml,
        groups: groupsFormatted
    }));

    const pages = buildPages({
        supportFormatted,
        downloadsFormatted,
        tutorialsFormatted,
        faqFormatted,
        notificationsFormatted,
        groupsFormatted,
        pdfDataToHtml,
        apiBaseUrl,
        apiKey,
        mostRecentNotificationId
    });

    for (const page of pages) {
        renderToFile(page.template, page.output, page.data);
    }
    generateSitemap(pages.map(page => page.output));

    // Conteúdo do assistente com IA: as dúvidas já montadas para a página do FAQ ("Ver também" e grupo resolvidos)
    const faqPage = pages.find(page => page.output === 'faq.html');
    generateAssistantCorpus({
        faqItems: faqPage ? faqPage.data.questionAnswer : [],
        downloads: downloadsEnriched,
        tutorialCatalog,
        tools,
        pdfDataToHtml,
        groups: groupsFormatted
    });

    generateServiceWorker();

    // Avisos para os administradores na aba Publicar (A11 em diante)
    if (NODE_ENV !== 'read_only' && !offline) {
        try {
            await prepareTextBlock('Publicar', 11, 11 + MAX_LINES);
            await writeRange(`Publicar!A11:A${11 + MAX_LINES}`, warningsBlock(getWarnings()).map(line => [line]));
        } catch (error) {
            console.warn(`Avisos não gravados na aba Publicar: ${error.message}`);
        }
    }
}

if (require.main === module) {
    main().catch(error => {
        console.error("Erro durante a execução do script:", error);
        process.exit(1);
    });
}
