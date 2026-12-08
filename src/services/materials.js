// Seção Materiais: junta os arquivos de public/pdfs com os créditos e os links de src/config/materials.json.
// - Arquivo com crédito: o card mostra a fonte e a licença.
// - Link: material que os autores não liberam para reprodução. O card abre o PDF no site oficial
//   e não tem botão de baixar.
const MATERIALS = require('../config/materials.json');

const THUMB_DIR = 'img/thumbnails/Geradas dinamicamente';

function baseName(file) {
    return String(file || '').split('/').pop().replace(/\.(pdf|png|jpe?g)$/i, '');
}

// Caminho do arquivo a partir de public/pdfs, tirado do endereço do card ("./pdfs/<categoria>/<arquivo>")
function relativePath(item) {
    return String(item.url || '').replace(/^\.?\/?pdfs\//, '');
}

// "oldFile" aceita um caminho ou uma lista (vários arquivos antigos que viraram um link só)
function oldFilesOf(link) {
    return [].concat(link.oldFile || []).filter(Boolean);
}

// Miniatura de um link: a capa gerada quando o (primeiro) arquivo ainda estava aqui, ou a indicada em "thumbnail"
function linkThumbnail(link) {
    if (link.thumbnail) return `./${String(link.thumbnail).replace(/^\.?\//, '')}`;
    return `./${THUMB_DIR}/${baseName(oldFilesOf(link)[0] || link.title)}.png`;
}

// "No site da SBD"; "siteLabel" no JSON troca a frase (ex.: "No site do ICD")
function siteLabelOf(link) {
    if (link.siteLabel) return link.siteLabel;
    return link.site ? `No site da ${link.site}` : 'No site oficial';
}

function creditOf(entry) {
    if (!entry || !entry.source) return null;
    return {
        source: entry.source,
        year: entry.year || '',
        sourceUrl: entry.sourceUrl || '',
        license: entry.license || '',
        licenseUrl: entry.licenseUrl || ''
    };
}

function sortItems(items) {
    return items.sort((a, b) => (a.sortTitle || a.title).localeCompare(b.sortTitle || b.title, 'pt-BR', { sensitivity: 'base' }));
}

// pdfData: { categoria: [{ title, bytes, ext, url, thumbnail }] } (saída do gerador de miniaturas)
function mergeMaterials(pdfData, materials = MATERIALS) {
    const credits = materials.credits || {};
    const links = materials.links || [];
    const merged = {};

    Object.entries(pdfData || {}).forEach(([category, items]) => {
        merged[category] = items.map(item => {
            const entry = credits[relativePath(item)];
            const credit = creditOf(entry);
            const title = entry && entry.title ? entry.title : '';
            return {
                ...item,
                ...(title ? { displayTitle: title } : {}),
                ...(credit ? { credit } : {}),
                sortTitle: title || baseName(item.title)
            };
        });
    });

    links.forEach(link => {
        if (!link.category || !link.title || !link.url) return;
        if (!merged[link.category]) merged[link.category] = [];
        merged[link.category].push({
            title: link.title,
            displayTitle: link.title,
            link: true,
            url: link.url,
            site: link.site || '',
            siteLabel: siteLabelOf(link),
            note: link.note || '',
            thumbnail: linkThumbnail(link),
            credit: creditOf(link),
            sortTitle: link.title
        });
    });

    Object.values(merged).forEach(sortItems);
    return merged;
}

// Créditos de arquivos que ainda não estão em public/pdfs (aguardando o PDF)
function pendingCredits(pdfData, materials = MATERIALS) {
    const present = new Set();
    Object.values(pdfData || {}).forEach(items => items.forEach(item => present.add(relativePath(item))));
    return Object.keys(materials.credits || {}).filter(file => !present.has(file));
}

// Endereços antigos dos arquivos que viraram link: redirecionam para o PDF no site oficial
function materialRedirects(materials = MATERIALS) {
    return (materials.links || [])
        .filter(link => link.url)
        .flatMap(link => oldFilesOf(link).map(file => `/pdfs/${encodeURI(String(file).normalize('NFC'))}  ${link.url}  302`))
        .join('\n');
}

module.exports = {
    mergeMaterials,
    oldFilesOf,
    pendingCredits,
    materialRedirects,
    MATERIALS
};
