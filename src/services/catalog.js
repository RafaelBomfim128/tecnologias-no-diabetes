// Junta os dados da planilha com a configuração de categorias e monta
// tudo o que as páginas e a busca precisam (categorias, grupos, apps, tutoriais).
const config = require('../config/categories.json');
const tools = require('../config/tools.json');
const formatPath = require('../utils/formatPath');
const normalizeText = require('../utils/normalizeText');
const { detectPlatform, detectTutorialType } = require('../utils/linkInfo');

const DEFAULT_CATEGORY = {
    group: 'outros',
    description: '',
    image: 'img/cat/tutorial-default.webp',
    color: '#475569',
    theme: 'light',
    match: [],
    aliases: []
};

function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(normalizedTitle, keyword) {
    const k = normalizeText(keyword);
    if (!k) return false;
    return new RegExp(`(^|[^a-z0-9])${escapeRegExp(k)}([^a-z0-9]|$)`).test(normalizedTitle);
}

function getCategoryMeta(name) {
    const found = config.categories.find(c => c.name === name) || {};
    const slug = formatPath(name);
    return {
        ...DEFAULT_CATEGORY,
        title: name,
        ...found,
        name,
        slug,
        url: `item-tutorial-${slug}.html`
    };
}

function categoriesForTitle(title) {
    const normalized = normalizeText(title);
    return config.categories
        .filter(c => (c.match || []).some(k => matchesKeyword(normalized, k)))
        .map(c => c.name);
}

function cleanDownloadTitle(rawTitle) {
    let title = String(rawTitle || '').replace(/\s+/g, ' ').trim();
    let note = '';
    const warning = title.match(/\(\s*AVISO:\s*([^)]*)\)/i);
    if (warning) {
        note = warning[1].trim();
        title = title.replace(warning[0], '').trim();
    }
    const testing = /\(\s*aplicativo em teste\s*\)/i.test(title);
    title = title.replace(/\(\s*aplicativo em teste\s*\)/i, '').trim();
    return { title, note, testing };
}

function enrichDownloads(downloadsFormatted) {
    return downloadsFormatted.map(item => {
        const { title, note, testing } = cleanDownloadTitle(item.title);
        const platform = detectPlatform(item.fullUrl);
        // Categorias escolhidas na planilha (coluna F) ou, se vazia, descobertas pelo título
        const categories = item.sheetCategories && item.sheetCategories.length
            ? item.sheetCategories.slice()
            : categoriesForTitle(item.title);
        const isWatch = categories.includes('Relógios');
        const primary = categories.length ? getCategoryMeta(categories[0]) : null;
        const filters = [platform.filter, isWatch ? 'watch' : null].filter(Boolean);

        return {
            ...item,
            title,
            note,
            testing,
            platform,
            categories,
            isWatch,
            image: primary ? primary.image : null,
            imageBg: primary ? primary.color : null,
            filters: filters.join(' '),
            search: normalizeText([title, note, item.description, platform.label, categories.join(' ')].join(' '))
        };
    });
}

function enrichTutorial(item) {
    const kind = detectTutorialType(item.fullUrl);
    return {
        ...item,
        kind,
        search: normalizeText([item.title, item.description, item.category, kind.label].join(' '))
    };
}

function buildTutorialCatalog(tutorialsFormatted) {
    const byCategory = {};
    const all = [];
    const seen = new Set();

    for (const [category, links] of Object.entries(tutorialsFormatted)) {
        byCategory[category] = links.map(link => enrichTutorial({ ...link, category: link.category || category }));
        byCategory[category].forEach(link => {
            if (!seen.has(link.shortPath)) {
                seen.add(link.shortPath);
                all.push(link);
            }
        });
    }

    const configuredNames = config.categories.map(c => c.name);
    const names = [
        ...configuredNames.filter(n => byCategory[n]),
        ...Object.keys(byCategory).filter(n => !configuredNames.includes(n))
    ];

    const categories = names.map(name => {
        const meta = getCategoryMeta(name);
        const links = byCategory[name] || [];
        return { ...meta, count: links.length, links };
    });

    const groups = config.groups
        .map(group => ({ ...group, categories: categories.filter(c => c.group === group.id) }))
        .filter(group => group.categories.length > 0);

    const knownGroups = new Set(config.groups.map(g => g.id));
    const orphans = categories.filter(c => !knownGroups.has(c.group));
    if (orphans.length) {
        const outros = groups.find(g => g.id === 'outros');
        if (outros) outros.categories.push(...orphans);
        else groups.push({ id: 'outros', title: 'Outros assuntos', description: '', categories: orphans });
    }

    return { categories, groups, all, byCategory };
}

// Perguntas do FAQ que falam de uma categoria (pelo nome ou pelas palavras de "match")
// Dúvidas de uma categoria: usa a coluna Categorias do FAQ; quando ela está vazia,
// procura o nome da categoria no texto da pergunta (como era antes).
function faqForCategory(category, faq) {
    const keywords = [category.name, category.title, ...(category.match || [])];
    return (faq || []).filter(item => {
        if (item.categories && item.categories.length) {
            const names = item.categories.map(normalizeText);
            return names.includes(normalizeText(category.name)) || names.includes(normalizeText(category.title));
        }
        const normalized = normalizeText(item.question);
        return keywords.some(k => matchesKeyword(normalized, k));
    });
}

function toolsForCategory(category) {
    return tools.filter(tool => (tool.categories || []).includes(category.name));
}

function stripHtml(html) {
    return String(html || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ');
}

function buildSearchIndex({ downloads, tutorialCatalog, faq, pdfDataToHtml, groups = [] }) {
    const entries = [];
    const short = text => normalizeText(text).slice(0, 400);

    downloads.forEach(d => entries.push({
        k: 'app',
        t: d.title,
        s: d.platform.label,
        u: `downloads.html#${d.shortPath}`,
        i: d.image || null,
        x: short([d.title, d.description, d.categories.join(' '), d.shortPath].join(' '))
    }));

    tutorialCatalog.categories.forEach(c => entries.push({
        k: 'page',
        t: c.title,
        s: `${c.count} ${c.count === 1 ? 'tutorial' : 'tutoriais'}`,
        u: c.url,
        i: c.image,
        x: short([c.title, c.name, c.description].join(' '))
    }));

    tutorialCatalog.all.forEach(t => {
        const meta = getCategoryMeta(t.category);
        entries.push({
            k: 'tut',
            t: t.title,
            s: `${meta.title} (${t.kind.label.toLowerCase()})`,
            u: `${meta.url}#${t.shortPath}`,
            th: t.kind.thumb || null,
            i: meta.image,
            x: short([t.title, t.description, meta.title, t.category, t.shortPath].join(' '))
        });
    });

    faq.forEach(f => entries.push({
        k: 'faq',
        t: f.question,
        s: f.subject ? f.subject.label : 'Dúvida frequente',
        u: f.url || `faq.html?id=${encodeURIComponent(f.id)}`,
        x: short([f.question, f.keywords, (f.categories || []).join(' '), stripHtml(f.answer)].join(' '))
    }));

    groups.filter(g => g.isMain).forEach(group => entries.push({
        k: 'group',
        t: group.title || group.name,
        s: 'Grupo do WhatsApp',
        u: `grupos.html#${group.shortPath}`,
        ic: 'message-circle',
        x: short([group.name, (group.categories || [group.category]).join(' '), group.description, 'grupo whatsapp comunidade'].join(' '))
    }));

    tools.forEach(tool => entries.push({
        k: 'tool',
        t: tool.title,
        s: tool.description,
        u: tool.url,
        ic: tool.icon,
        x: short([tool.title, tool.description].join(' '))
    }));

    Object.entries(pdfDataToHtml || {}).forEach(([category, pdfs]) => pdfs.forEach(pdf => {
        const title = pdf.displayTitle || pdf.title.replace(/\.(pdf|png|jpe?g)$/i, '');
        entries.push({
            k: 'pdf',
            t: title,
            s: pdf.link && pdf.siteLabel ? `${category}, ${pdf.siteLabel.charAt(0).toLowerCase()}${pdf.siteLabel.slice(1)}` : category,
            u: pdf.url.replace(/^\.\//, ''),
            x: short([title, category, pdf.credit ? pdf.credit.source : ''].join(' '))
        });
    }));

    [
        { t: 'Perguntas frequentes', u: 'faq.html', x: 'faq duvidas perguntas ajuda' },
        { t: 'Grupos do WhatsApp', u: 'grupos.html', x: 'grupos whatsapp comunidade ajuda suporte' },
        { t: 'Quiz', u: 'quiz.html', x: 'quiz teste conhecimentos jogo ranking' },
        { t: 'Avisos', u: 'notificacoes.html', x: 'avisos notificacoes novidades' },
        { t: 'Materiais educativos', u: 'conteudos-uteis-categorias.html', x: 'conteudos materiais pdf cartoes escola viagem kids' },
        { t: 'Todos os tutoriais', u: 'item-tutorial-total.html', x: 'todos tutoriais videos' }
    ].forEach(p => entries.push({ k: 'page', t: p.t, s: 'Página do site', u: p.u, x: p.x }));

    return entries;
}

module.exports = {
    getCategoryMeta,
    categoriesForTitle,
    cleanDownloadTitle,
    enrichDownloads,
    enrichTutorial,
    buildTutorialCatalog,
    buildSearchIndex,
    faqForCategory,
    toolsForCategory,
    matchesKeyword,
    config,
    tools
};
