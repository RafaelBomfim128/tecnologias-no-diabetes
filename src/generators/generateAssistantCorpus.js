// Conteúdo do assistente com IA (dist/assistente-corpus.json).
//
// O backend baixa este arquivo, procura os trechos mais parecidos com a pergunta e manda só eles
// para o modelo de IA. Tudo aqui já é público no site; nada vem de fora da planilha e da configuração.
// Formato: { versao, gerado_em, site, grupos: [{ titulo, url }], trechos: [{ tipo, titulo, url, texto, links, busca }] }
//   texto: o que o modelo lê (com acentos, frases do site)
//   busca: palavras que só ajudam a achar o trecho (palavras para busca da planilha, categorias)
//   links: endereços citados no trecho (o backend só aceita na resposta links que estejam no conteúdo)
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { paths, domainSite } = require('../config/constants');
const { getCategoryMeta } = require('../services/catalog');
const { plainText } = require('../utils/richText');

const FILE = 'assistente-corpus.json';

function absolute(url) {
    const u = String(url || '').trim();
    if (!u) return '';
    return /^https?:\/\//i.test(u) ? u : domainSite + u.replace(/^\.?\//, '');
}

function clean(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
}

function join(parts, sep = ' ') {
    return parts.map(clean).filter(Boolean).join(sep);
}

// HTML da resposta (renderRichText) em texto para o modelo: passos numerados, "Dica:"/"Atenção:"
// e o endereço dos links escrito ao lado do texto. Devolve também os links encontrados.
function htmlToText(html) {
    const links = [];
    const h = String(html || '')
        .replace(/<strong class="callout__label">([^<]*)<\/strong>/g, ' $1: ')
        .replace(/<ol[^>]*>([\s\S]*?)<\/ol>/g, (_, inner) => {
            let n = 0;
            return ` ${inner.replace(/<li[^>]*>/g, () => ` ${++n}. `)} `;
        })
        .replace(/<ul[^>]*>([\s\S]*?)<\/ul>/g, (_, inner) => ` ${inner.replace(/<li[^>]*>/g, ' - ')} `)
        .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, (_, href, label) => {
            const text = plainText(label);
            const url = href.replace(/&amp;/g, '&');
            if (!/^https?:\/\//i.test(url) && !/^[\w-]+\.html/.test(url)) return ` ${text} `; // tel:, mailto:
            const full = absolute(url);
            links.push(full);
            return text && text !== url && text !== full ? ` ${text} (${full}) ` : ` ${full} `;
        });
    return { text: plainText(h).replace(/\s+([.,;:!?])(?=\s|$)/g, '$1'), links };
}

// Uma dúvida do FAQ: pergunta, resposta, "Para quem quer entender mais", "Ver também" e o grupo indicado
function faqChunk(item) {
    const answer = htmlToText(item.answer);
    const details = htmlToText(item.details);
    const lines = [`Resposta: ${answer.text}`];
    if (details.text) lines.push(`Para quem quer entender mais: ${details.text}`);
    const related = (item.relatedLinks || []).map(link => ({ ...link, href: absolute(link.href) }));
    if (related.length) {
        lines.push('Ver também: ' + related.map(link => `${link.action} "${clean(link.title)}" (${link.href})`).join('; '));
    }
    const groupUrl = item.group && item.group.shortPath ? absolute(item.group.shortPath) : '';
    if (groupUrl) lines.push(`Não resolveu? ${item.group.title} (${groupUrl})`);
    return {
        tipo: 'faq',
        titulo: clean(item.question),
        url: absolute(item.url),
        texto: lines.join('\n'),
        links: [...new Set([...answer.links, ...details.links, ...related.map(link => link.href), groupUrl].filter(Boolean))],
        busca: join([item.keywords, (item.cats || []).map(c => c.title).join(' '), item.subject ? item.subject.label : ''])
    };
}

function appChunk(app) {
    const extra = [
        app.note ? `Aviso: ${app.note}.` : '',
        app.testing ? 'Aplicativo em teste.' : ''
    ];
    return {
        tipo: 'app',
        titulo: clean(app.title),
        url: absolute(`downloads.html#${app.shortPath}`),
        texto: join([`App para baixar (${app.platform.label}).`, app.description, ...extra]),
        links: [],
        busca: join([app.categories.join(' '), app.shortPath])
    };
}

function categoryChunk(category) {
    return {
        tipo: 'pagina',
        titulo: clean(category.title),
        url: absolute(category.url),
        texto: join([`Página de tutoriais com ${category.count} ${category.count === 1 ? 'tutorial' : 'tutoriais'}.`, category.description]),
        links: [],
        busca: join([category.name, (category.aliases || []).join(' ')])
    };
}

function tutorialChunk(tutorial) {
    const meta = getCategoryMeta(tutorial.category);
    return {
        tipo: 'tutorial',
        titulo: clean(tutorial.title),
        url: absolute(`${meta.url}#${tutorial.shortPath}`),
        texto: join([`${tutorial.kind.label} da página ${meta.title}.`, tutorial.description]),
        links: tutorial.fullUrl ? [absolute(tutorial.fullUrl)] : [],
        busca: join([tutorial.category, tutorial.shortPath])
    };
}

function toolChunk(tool) {
    return {
        tipo: 'ferramenta',
        titulo: clean(tool.title),
        url: absolute(tool.url),
        texto: join(['Ferramenta do site.', tool.description]),
        links: [],
        busca: join([(tool.categories || []).join(' ')])
    };
}

function materialChunks(pdfDataToHtml) {
    return Object.entries(pdfDataToHtml || {}).flatMap(([category, items]) => items.map(pdf => ({
        tipo: 'material',
        titulo: clean(pdf.displayTitle || String(pdf.title || '').replace(/\.(pdf|png|jpe?g)$/i, '')),
        url: absolute(pdf.url),
        texto: join([`Material para baixar (${category}).`, pdf.credit && pdf.credit.source ? `Fonte: ${pdf.credit.source}.` : '']),
        links: [],
        busca: category
    })));
}

function groupChunk(group) {
    return {
        tipo: 'grupo',
        titulo: clean(group.title || group.name),
        url: absolute(group.shortPath),
        texto: join(['Grupo do WhatsApp da comunidade.', `Assuntos: ${group.categories.join(', ')}.`, group.description]),
        links: [],
        // "whats" e "zap" são como as mães escrevem
        busca: 'grupo whatsapp whats zap comunidade ajuda'
    };
}

// Páginas gerais do site (as mesmas da busca do site)
const SITE_PAGES = [
    { titulo: 'Perguntas frequentes', url: 'faq.html', texto: 'Todas as dúvidas frequentes, separadas por aparelho e por assunto.' },
    { titulo: 'Grupos do WhatsApp', url: 'grupos.html', texto: 'Lista dos grupos do WhatsApp da comunidade, um por aparelho, e o grupo geral.' },
    { titulo: 'Todos os tutoriais', url: 'item-tutorial-total.html', texto: 'Todos os vídeos e guias do site, separados por assunto.' },
    { titulo: 'Materiais educativos', url: 'conteudos-uteis-categorias.html', texto: 'Materiais para baixar: cartões, escola, viagem, área kids.' },
    { titulo: 'Downloads', url: 'downloads.html', texto: 'Todos os apps para baixar, com filtro por Android, iPhone, relógio e computador.' }
];

function buildAssistantCorpus({ faqItems = [], downloads = [], tutorialCatalog = { categories: [], all: [] }, tools = [], pdfDataToHtml = {}, groups = [] }) {
    const mainGroups = groups.filter(g => g.isMain);
    const trechos = [
        ...faqItems.map(faqChunk),
        ...tools.filter(t => !t.external).map(toolChunk),
        ...downloads.map(appChunk),
        ...tutorialCatalog.categories.map(categoryChunk),
        ...tutorialCatalog.all.map(tutorialChunk),
        ...mainGroups.map(groupChunk),
        ...materialChunks(pdfDataToHtml),
        ...SITE_PAGES.map(p => ({ tipo: 'pagina', titulo: p.titulo, url: absolute(p.url), texto: p.texto, links: [], busca: '' }))
    ].filter(t => t.titulo && t.url);

    const grupos = mainGroups.map(g => ({ titulo: clean(g.title || g.name), url: absolute(g.shortPath), assuntos: g.categories }));
    // A versão só muda quando o conteúdo muda: o backend usa para saber se precisa recarregar
    const versao = crypto.createHash('sha1').update(JSON.stringify({ grupos, trechos })).digest('hex').slice(0, 12);
    return { versao, gerado_em: new Date().toISOString(), site: domainSite, grupos, trechos };
}

function generateAssistantCorpus(data) {
    const corpus = buildAssistantCorpus(data);
    fs.writeFileSync(path.join(paths.outputDir, FILE), JSON.stringify(corpus));
    console.log(`${FILE} gerado com ${corpus.trechos.length} trechos!`);
    return corpus;
}

module.exports = { buildAssistantCorpus, generateAssistantCorpus, FILE };
