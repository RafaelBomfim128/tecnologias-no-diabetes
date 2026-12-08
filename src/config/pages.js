// src/config/pages.js
const labels = require('../config/labels.json');
const { addWarning } = require('../utils/buildWarnings');
const formatPath = require('../utils/formatPath');
const { enrichDownloads, buildTutorialCatalog, getCategoryMeta, faqForCategory, toolsForCategory, config, tools } = require('../services/catalog');
const linkify = require('../utils/linkify');
const normalizeText = require('../utils/normalizeText');
const { FAQ_SUBJECTS } = require('../formatters/faqFormatter');
const { plainText } = require('../utils/richText');
const WARRANTY = require('../../public/js/warranty-message');
// Foto própria para grupos que dividem a mesma categoria (ex.: as bombas MiniMed 780G e Medtrum,
// que ficam em "Bombas"). A chave é o link curto do grupo sem o "grupo-" (coluna F da aba Grupos).
const GROUP_IMAGES = require('./group-images.json');
const ASSISTENTE = require('./assistente.json');

// Chave pública de teste do Turnstile (a Cloudflare sempre aprova): só para testar na máquina
const TURNSTILE_TESTE = '1x00000000000000000000AA';

// Assistente com IA: ligado em src/config/assistente.json (ou ASSISTENTE_ATIVO=1 para testar na máquina)
function assistantSettings(settings = ASSISTENTE, env = process.env) {
    const forced = env.ASSISTENTE_ATIVO === '1';
    // Na máquina (ASSISTENTE_ATIVO=1) vale sempre a chave de teste: a chave de verdade recusa o localhost
    const siteKey = forced ? TURNSTILE_TESTE : String(settings.turnstileSiteKey || '').trim();
    if (settings.ativo && !siteKey) {
        addWarning('Assistente com IA: está ligado em src/config/assistente.json, mas sem a chave do Turnstile. O balão não aparece até a chave ser preenchida.');
    }
    return { ativo: Boolean((settings.ativo || forced) && siteKey), siteKey };
}

function groupMeta(group) {
    const meta = getCategoryMeta(group.category);
    const image = GROUP_IMAGES[String(group.shortPath || '').replace(/^grupo-/, '')];
    return image && meta ? { ...meta, image } : meta;
}

function sizeLabel(bytes) {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

// Linha de crédito do card: "Fonte: X, ano" e a licença (src/config/materials.json)
function creditLine(credit) {
    if (!credit || !credit.source) return null;
    return {
        ...credit,
        yearLabel: credit.year ? `, ${credit.year}` : ''
    };
}

function enrichMaterial(item, category) {
    const isImage = ['png', 'jpg', 'jpeg'].includes(item.ext);
    const title = item.displayTitle || item.title.replace(/\.(pdf|png|jpe?g)$/i, '');
    const credit = creditLine(item.credit);
    const searchText = [title, category, credit ? credit.source : ''].join(' ');

    // Material que só pode ser linkado: abre no site oficial, sem baixar daqui
    if (item.link) {
        return {
            ...item,
            displayTitle: title,
            category,
            credit,
            sizeLabel: '',
            siteLabel: item.siteLabel || (item.site ? `No site da ${item.site}` : 'No site oficial'),
            kindLabel: 'Link',
            action: 'Abrir',
            icon: 'external-link',
            search: normalizeText(searchText)
        };
    }

    return {
        ...item,
        displayTitle: title,
        category,
        credit,
        sizeLabel: sizeLabel(item.bytes),
        kindLabel: isImage ? 'Imagem' : 'PDF',
        action: isImage ? 'Ver imagem' : 'Abrir',
        icon: isImage ? 'camera' : 'file-text',
        search: normalizeText(searchText)
    };
}

const TOOL_GROUPS = [
    { id: 'sensores', title: 'Sensores', description: 'Troca em garantia e QR Code da caixa para o Juggluco.' },
    { id: 'nightscout', title: 'Nightscout', description: 'Testar, ver as glicemias e criar o seu Nightscout.' },
    { id: 'outros', title: 'Outros', description: '' }
];

// Geradores de QR Code (o conteúdo do QR fica em public/js/qr-payload.js)
const QR_TOOLS = [
    {
        output: 'gerador-qr-code-juggluco-sibionics.html',
        kind: 'sibionics',
        category: 'Sibionics',
        file: 'qrcode-juggluco-sibionics',
        title: 'QR Code do Sibionics',
        description: 'Gere de novo o QR Code da caixa do Sibionics para iniciar o sensor no Juggluco.',
        text: 'Para iniciar o sensor no Juggluco quando o QR Code da caixa não funciona.',
        warning: 'Funciona só no Juggluco. No app oficial da Sibionics, use o QR Code impresso na caixa.',
        where: 'caixa',
        paren: true,
        ref: {
            src: 'img/qr/sibionics-caixa.webp',
            width: 574,
            height: 430,
            alt: 'Etiqueta da caixa do Sibionics com a linha do código destacada em amarelo',
            caption: 'Na etiqueta da caixa, use a linha destacada em amarelo: os 2 números entre parênteses e os 18 números logo depois.'
        },
        fields: [
            { id: 'qrInput1', label: 'Entre parênteses', size: 2, placeholder: '00', paren: true },
            { id: 'qrInput2', label: 'Depois dos parênteses', size: 18, placeholder: '18 números' }
        ]
    },
    {
        output: 'gerador-qr-code-juggluco-smart2.html',
        kind: 'smart2',
        category: 'Smart',
        file: 'qrcode-juggluco-smart2',
        title: 'QR Code do Smart 2.0',
        description: 'Gere o QR Code do sensor Smart 2.0 a partir do número de série para iniciar no Juggluco.',
        text: 'Crie o QR Code do sensor a partir do número de série para iniciar no Juggluco.',
        warning: '',
        where: 'caixa ou no app Smart',
        paren: false,
        ref: {
            src: 'img/qr/smart2-numero-serie.webp',
            width: 760,
            height: 743,
            alt: 'Onde achar o número de série: no topo do app Smart e na caixa, ao lado de SN (21)',
            caption: 'O número de série (SN) aparece no topo do app Smart e na caixa, logo depois de "SN (21)". São 10 caracteres.'
        },
        fields: [
            { id: 'qrInput', label: 'Número de série (SN)', size: 10, placeholder: '10 caracteres' }
        ]
    }
];

const TYPE_FILTERS = [
    { id: 'video', label: 'Vídeos' },
    { id: 'doc', label: 'Documentos' },
    { id: 'site', label: 'Sites' }
];

const PLATFORM_FILTERS = [
    { id: 'android', label: 'Android' },
    { id: 'iphone', label: 'iPhone' },
    { id: 'watch', label: 'Relógio' },
    { id: 'computer', label: 'Computador' }
];

function countBy(items, predicate) {
    return items.filter(predicate).length;
}

// Coluna "Ver também" do FAQ: caminhos curtos de tutoriais e downloads, o endereço de uma ferramenta do site
// (ex.: assistente-garantia) ou um link qualquer
function resolveRelated(tokens, downloads, catalog) {
    return (tokens || []).map(token => {
        const key = formatPath(String(token).replace(/^https?:\/\/(www\.)?tecnologiasnodiabetes\.com\.br\//i, ''));
        const tutorial = catalog.all.find(t => formatPath(t.shortPath) === key);
        if (tutorial) {
            return { title: tutorial.title, href: tutorial.fullUrl, external: true, icon: tutorial.kind.icon || 'circle-play', action: tutorial.kind.action || 'Abrir' };
        }
        const app = downloads.find(d => formatPath(d.shortPath) === key);
        if (app) return { title: app.title, href: `downloads.html#${app.shortPath}`, external: false, icon: 'download', action: 'Baixar' };
        const toolKey = formatPath(String(token).replace(/^https?:\/\/(www\.)?tecnologiasnodiabetes\.com\.br\//i, '').replace(/\.html$/i, ''));
        const tool = tools.find(t => !t.external && formatPath(String(t.url).replace(/\.html$/i, '')) === toolKey);
        if (tool) return { title: tool.title, href: tool.url, external: false, icon: tool.icon || 'wrench', action: 'Abrir' };
        if (/^https?:\/\//i.test(token)) {
            let host = token;
            try { host = new URL(token).hostname.replace(/^www\./, ''); } catch (e) { /* mantém o link */ }
            return { title: host, href: token, external: true, icon: 'external-link', action: 'Abrir' };
        }
        addWarning(`FAQ: o "Ver também" usa o caminho "${token}", que não existe em Tutoriais, em Downloads nem nas Ferramentas. Esse item não aparece na resposta.`);
        return null;
    }).filter((link, i, list) => link && list.findIndex(other => other && other.href === link.href) === i);
}

function typeFiltersFor(links) {
    const filters = TYPE_FILTERS
        .map(f => ({ ...f, count: countBy(links, l => l.kind.filter === f.id) }))
        .filter(f => f.count > 0);
    return filters.length > 1 ? filters : [];
}

// O Google mostra cerca de 60 caracteres do título: em perguntas longas, o nome do site sai do título
const SITE_NAME = 'Tecnologias no Diabetes';
const MAX_TITLE = 65;
function pageTitleFor(question) {
    const full = `${question} | ${SITE_NAME}`;
    return full.length <= MAX_TITLE ? full : question;
}

function tutorialPageData(category, sections, common) {
    const links = sections.flatMap(s => s.links);
    return {
        ...common,
        category,
        sections,
        count: links.length,
        typeFilters: typeFiltersFor(links),
        hasExtras: Boolean((common.groups || []).length || (common.apps || []).length || (common.tools || []).length || (common.faqs || []).length)
    };
}

module.exports = function buildPages({
    supportFormatted = [],
    downloadsFormatted,
    tutorialsFormatted,
    faqFormatted,
    notificationsFormatted,
    groupsFormatted = [],
    pdfDataToHtml,
    apiBaseUrl,
    apiKey,
    mostRecentNotificationId
}) {
    const pages = [];
    const common = { apiBaseUrl, apiKey, mostRecentNotificationId, assistente: assistantSettings() };

    const downloads = enrichDownloads(downloadsFormatted);
    const catalog = buildTutorialCatalog(tutorialsFormatted);
    const groupById = id => catalog.groups.find(g => g.id === id);
    const sensorCategories = (groupById('sensores') || { categories: [] }).categories;
    const startCategory = catalog.categories.find(c => c.name === 'Ponto de partida') || null;
    const apkHelp = catalog.all.find(t => t.shortPath === 'desativando-play-protect') || null;
    const recentTutorials = catalog.all.slice(-4).reverse().map(t => ({ ...t, meta: getCategoryMeta(t.category) }));
    const mainGroups = groupsFormatted.filter(g => g.isMain);
    const groupsFor = name => mainGroups.filter(g => g.categories.includes(name));

    // index
    pages.push({
        template: 'template-index.html',
        output: 'index.html',
        data: {
            ...common,
            nav: 'inicio',
            stats: { downloads: downloads.length, tutorials: catalog.all.length, faq: faqFormatted.length },
            sensors: sensorCategories,
            startCategory,
            latestNotification: notificationsFormatted[0] || null,
            recentTutorials,
            tools,
            groupsCount: mainGroups.length
        }
    });

    // downloads
    pages.push({
        template: 'template-downloads.html',
        output: 'downloads.html',
        data: {
            ...common,
            nav: 'downloads',
            links: downloads,
            platformFilters: PLATFORM_FILTERS
                .map(f => ({ ...f, count: countBy(downloads, d => d.filters.split(' ').includes(f.id)) }))
                .filter(f => f.count > 0),
            apkHelp,
            hasApk: downloads.some(d => d.platform.key === 'apk')
        }
    });

    // tutorials hub
    pages.push({
        template: 'template-tutoriais.html',
        output: 'tutoriais.html',
        data: {
            ...common,
            nav: 'tutoriais',
            groups: catalog.groups.filter(g => g.id !== 'comece'),
            startCategory,
            total: catalog.all.length
        }
    });

    // sensors hub (URL antiga mantida)
    pages.push({
        template: 'template-tutoriais-grupo.html',
        output: 'tutoriais-sensores.html',
        data: {
            ...common,
            nav: 'tutoriais',
            title: 'Sensores',
            description: 'Escolha o seu sensor para ver os tutoriais.',
            image: 'img/cat/sensores.webp',
            categories: sensorCategories
        }
    });

    // Juggluco hub (URL antiga mantida)
    pages.push({
        template: 'template-tutoriais-grupo.html',
        output: 'tutoriais-juggluco.html',
        data: {
            ...common,
            nav: 'tutoriais',
            title: 'Juggluco',
            description: 'Escolha a versão do Juggluco que você usa.',
            image: 'img/cat/jugglucong.webp',
            categories: catalog.categories.filter(c => ['JugglucoNG', 'Juggluco (tradicional)'].includes(c.name))
        }
    });

    // category of tutorials
    for (const category of catalog.categories) {
        const data = tutorialPageData(category, [{ links: category.links }], {
            ...common,
            nav: 'tutoriais',
            apps: downloads.filter(d => d.categories.includes(category.name)),
            tools: toolsForCategory(category),
            faqs: faqForCategory(category, faqFormatted).slice(0, 6),
            groups: groupsFor(category.name)
        });
        pages.push({ template: 'template-tutoriais-item.html', output: `item-tutorial-${category.slug}.html`, data });
        (category.aliases || []).forEach(alias => {
            pages.push({ template: 'template-tutoriais-item.html', output: `item-tutorial-${formatPath(alias)}.html`, data });
        });
    }

    // all tutorials, grouped by category (each tutorial appears once)
    const placed = new Set();
    const totalSections = catalog.categories
        .map(category => {
            const links = category.links.filter(l => !placed.has(l.shortPath));
            links.forEach(l => placed.add(l.shortPath));
            return { title: category.title, url: category.url, color: category.color, theme: category.theme, links };
        })
        .filter(s => s.links.length > 0);

    pages.push({
        template: 'template-tutoriais-item.html',
        output: 'item-tutorial-total.html',
        data: tutorialPageData({
            name: 'Todos os tutoriais',
            title: 'Todos os tutoriais',
            description: 'Todos os vídeos e guias do site, separados por assunto.',
            image: 'img/cat/tutorial-default.webp',
            color: config.categories[0].color,
            theme: 'light',
            slug: 'total'
        }, totalSections, { ...common, nav: 'tutoriais' })
    });

    // faq
    const generalGroup = mainGroups.find(g => g.categories.some(c => normalizeText(c) === 'geral')) || null;
    const faqCategories = catalog.categories
        .map(category => ({ category, items: faqForCategory(category, faqFormatted) }))
        .filter(entry => entry.items.length > 0);
    const faqItems = faqFormatted.map(item => {
        // Mantém a ordem escrita na planilha (a primeira categoria define a cor da página e o grupo)
        const written = (item.categories || []).map(normalizeText);
        const position = c => {
            const i = written.findIndex(w => w === normalizeText(c.name) || w === normalizeText(c.title));
            return i < 0 ? written.length : i;
        };
        const cats = faqCategories.filter(entry => entry.items.includes(item)).map(entry => entry.category)
            .sort((a, b) => position(a) - position(b));
        const firstCat = cats[0] || null;
        const group = (firstCat && groupsFor(firstCat.name)[0]) || generalGroup;
        return {
            ...item,
            cats: cats.map(c => ({ name: c.name, title: c.title, url: c.url })),
            filters: [
                ...(cats.length ? cats.map(c => `cat-${c.slug}`) : ['cat-geral']),
                item.subject ? `sub-${item.subject.id}` : 'sub-outros'
            ].join(' '),
            search: normalizeText([item.question, item.keywords, cats.map(c => c.title).join(' '), item.subject ? item.subject.label : '', item.summary].join(' ')),
            relatedLinks: resolveRelated(item.related, downloads, catalog),
            group: group ? {
                href: group.link,
                shortPath: group.shortPath,
                title: firstCat && group !== generalGroup ? `Pergunte no grupo do ${firstCat.title}` : 'Pergunte no grupo geral',
                desc: 'Não resolveu? Outras famílias e os admins ajudam no WhatsApp.'
            } : null
        };
    });
    const countWith = token => faqItems.filter(i => i.filters.split(' ').includes(token)).length;
    const faqDeviceFilters = [
        ...faqCategories.map(({ category }) => ({ id: `cat-${category.slug}`, label: category.title, image: category.image, count: countWith(`cat-${category.slug}`) })),
        ...(countWith('cat-geral') ? [{ id: 'cat-geral', label: 'Geral', icon: 'circle-help', count: countWith('cat-geral') }] : [])
    ];
    const faqSubjectFilters = [
        ...FAQ_SUBJECTS.map(s => ({ id: `sub-${s.id}`, label: s.label, icon: s.icon, count: countWith(`sub-${s.id}`) })),
        { id: 'sub-outros', label: 'Outros', icon: 'circle-help', count: countWith('sub-outros') }
    ].filter(f => f.count > 0);

    pages.push({
        template: 'template-faq.html',
        output: 'faq.html',
        data: {
            ...common,
            nav: 'duvidas',
            questionAnswer: faqItems,
            featured: faqItems.filter(i => i.featured).slice(0, 6),
            deviceFilters: faqDeviceFilters.length > 1 ? faqDeviceFilters : [],
            subjectFilters: faqSubjectFilters.length > 1 ? faqSubjectFilters : []
        }
    });

    // uma página para cada dúvida (o Google encontra pela pergunta)
    faqItems.forEach(item => {
        const firstCat = item.cats[0] ? catalog.categories.find(c => c.name === item.cats[0].name) : null;
        const others = faqItems
            .filter(other => other !== item && (firstCat ? other.cats.some(c => c.name === firstCat.name) : !other.cats.length))
            .slice(0, 5);
        pages.push({
            template: 'template-duvida.html',
            output: item.url,
            data: {
                ...common,
                nav: 'duvidas',
                pageTitle: pageTitleFor(item.question),
                description: item.summary,
                item,
                meta: firstCat || { title: 'Dúvidas frequentes', color: '#5B3FD6', theme: 'light', url: 'faq.html' },
                others,
                jsonLd: JSON.stringify({
                    '@context': 'https://schema.org',
                    '@type': 'FAQPage',
                    mainEntity: [{
                        '@type': 'Question',
                        name: item.question,
                        acceptedAnswer: { '@type': 'Answer', text: plainText(item.answer + ' ' + item.details) }
                    }]
                }).replace(/</g, '\\u003c')
            }
        });
    });

    // WhatsApp groups
    const isGeneral = g => g.categories.some(c => normalizeText(c) === 'geral');
    const knownCategory = g => config.categories.some(c => c.name === g.category);
    const groupSections = [
        { title: 'Grupo geral', description: 'Para qualquer assunto sobre as tecnologias.', groups: mainGroups.filter(isGeneral) },
        {
            title: 'Grupos por sensor, app e bomba',
            description: 'Escolha o grupo do que você usa.',
            groups: mainGroups
                .filter(g => !isGeneral(g) && knownCategory(g))
                .sort((a, b) => config.categories.findIndex(c => c.name === a.category) - config.categories.findIndex(c => c.name === b.category))
                .map(g => ({ ...g, meta: groupMeta(g) }))
        },
        {
            title: 'Outros grupos',
            description: '',
            groups: mainGroups.filter(g => !isGeneral(g) && !knownCategory(g))
        }
    ].filter(section => section.groups.length > 0);

    pages.push({
        template: 'template-grupos.html',
        output: 'grupos.html',
        data: { ...common, nav: 'mais', sections: groupSections, count: mainGroups.length }
    });

    // notifications
    pages.push({
        template: 'template-notificacoes.html',
        output: 'notificacoes.html',
        data: {
            ...common,
            nav: 'mais',
            notifications: notificationsFormatted.map((n, i) => ({ ...n, isLatest: i === 0, preview: String(n.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140) }))
        }
    });

    // notification opened
    notificationsFormatted.forEach(notification => {
        pages.push({
            template: 'template-notificacao-aberta.html',
            output: `detalhes-aviso-${formatPath(notification.id)}.html`,
            data: { ...common, nav: 'mais', notification: { ...notification, content: linkify(notification.content || '') } }
        });
    });

    //quiz
    pages.push({
        template: 'template-quiz.html',
        output: 'quiz.html',
        data: { ...common }
    });

    //useful contents
    const materialCategories = [];
    const allMaterialSections = [];

    for (const [category, pdfs] of Object.entries(pdfDataToHtml)) {
        const labelInfo = labels.usefulContents.find(item => item.category === category) || {};
        const meta = {
            title: labelInfo.category || category,
            description: labelInfo.description || '',
            image: labelInfo.image || 'img/cat/educacao-diabetes.webp',
            color: labelInfo.color || '#0E7490',
            theme: labelInfo.theme || 'light',
            url: `${formatPath(category)}.html`
        };
        const items = pdfs.map(pdf => enrichMaterial(pdf, meta.title));

        pages.push({
            template: 'template-conteudos-uteis.html',
            output: meta.url,
            data: { ...common, nav: 'mais', meta, sections: [{ items }], count: items.length }
        });

        allMaterialSections.push({ title: meta.title, url: meta.url, items });
        materialCategories.push({ ...meta, count: items.length });
    }

    const seeAllLabel = labels.usefulContents.find(item => item.category === 'Ver tudo') || {};
    const totalMaterials = allMaterialSections.reduce((n, s) => n + s.items.length, 0);
    pages.push({
        template: 'template-conteudos-uteis.html',
        output: 'conteudos-uteis-total.html',
        data: {
            ...common,
            nav: 'mais',
            meta: {
                title: 'Todos os materiais',
                description: seeAllLabel.description || '',
                image: seeAllLabel.image || 'img/cat/educacao-diabetes.webp',
                color: seeAllLabel.color || '#0E7490',
                theme: 'light',
                url: 'conteudos-uteis-total.html'
            },
            sections: allMaterialSections,
            count: totalMaterials
        }
    });

    pages.push({
        template: 'template-conteudos-uteis-categorias.html',
        output: 'conteudos-uteis-categorias.html',
        data: { ...common, nav: 'mais', categories: materialCategories, total: totalMaterials }
    });

    // tools
    const toolGroups = TOOL_GROUPS
        .map(group => ({ ...group, tools: tools.filter(t => (t.group || 'outros') === group.id) }))
        .filter(group => group.tools.length);
    pages.push({
        template: 'template-ferramentas.html',
        output: 'ferramentas.html',
        data: { ...common, nav: 'ferramentas', groups: toolGroups, count: tools.length }
    });

    // QR Code do Sibionics e do Smart 2.0 para o Juggluco
    QR_TOOLS.forEach(tool => {
        pages.push({
            template: 'template-ferramenta-qr.html',
            output: tool.output,
            data: { ...common, nav: 'ferramentas', tool, meta: getCategoryMeta(tool.category) }
        });
    });

    // Assistente de troca em garantia (contatos da aba Atendimento)
    const support = supportFormatted.map(contact => ({ ...contact, meta: getCategoryMeta(contact.sensor) }));
    pages.push({
        template: 'template-assistente-garantia.html',
        output: 'assistente-garantia.html',
        data: {
            ...common,
            nav: 'ferramentas',
            support,
            contacts: supportFormatted,
            problems: Object.entries(WARRANTY.PROBLEMS).map(([id, label]) => ({ id, label })),
            evidence: Object.entries(WARRANTY.EVIDENCE).map(([id, label]) => ({ id, label: label.charAt(0).toUpperCase() + label.slice(1) }))
        }
    });

    // tool Nightscout tester
    pages.push({
        template: 'template-testador-nightscout.html',
        output: 'testador-nightscout.html',
        data: { ...common, nav: 'ferramentas', meta: getCategoryMeta('Nightscout') }
    });

    // tool Nightscout viewer
    pages.push({
        template: 'template-visualizador-glicemias-nightscout.html',
        output: 'visualizador-glicemias-nightscout.html',
        data: { ...common, nav: 'ferramentas', meta: getCategoryMeta('Nightscout') }
    });

    // Página mostrada pelo service worker quando não há internet
    pages.push({
        template: 'template-offline.html',
        output: 'offline.html',
        data: { ...common, nav: 'offline' }
    });

    return pages;
};

module.exports.pageTitleFor = pageTitleFor;
module.exports.assistantSettings = assistantSettings;
