const { domainSite } = require('../config/constants');
const formatPath = require('../utils/formatPath');

// Aba "Downloads":
// A Título | B Caminho curto | C Link completo | D Descrição | E Novo link (automático) | F Categorias (opcional, separadas por vírgula)
function formatLinksDownloads(arrItemsSheet) {
    return arrItemsSheet
        .filter(([title, shortPath, fullUrl]) => title && shortPath && fullUrl)
        .map(([title, shortPath, fullUrl, description, , categories]) => {
            const item = {
                title,
                shortPath: formatPath(shortPath),
                fullUrl,
                newLink: `${domainSite}${formatPath(shortPath)}`,
                description: description ? description.trim() : ''
            };
            const list = String(categories || '').split(',').map(c => c.trim()).filter(Boolean);
            // Quando a coluna F está vazia, o site descobre as categorias pelo título
            if (list.length) item.sheetCategories = list;
            return item;
        });
}

module.exports = formatLinksDownloads;
