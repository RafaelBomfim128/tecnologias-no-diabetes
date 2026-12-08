const formatPath = require('../utils/formatPath');

// 302 (redirecionamento temporário): o navegador não guarda o destino, então quando
// o link muda na planilha (nova versão do app, grupo novo) todo mundo já vai para o novo.

function formatRedirects(links) {
    return links
        .filter(([_, shortPath, fullUrl]) => _ && shortPath && fullUrl)
        .map(([_, shortPath, fullUrl]) => `${formatPath(shortPath.trim())}  ${fullUrl.trim()}  302`)
        .join('\n');
}

module.exports = formatRedirects;
