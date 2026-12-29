const formatPath = require('../utils/formatPath');
const OLD_PATHS = require('../config/old-paths.json').paths;

// Links curtos antigos (src/config/old-paths.json): vão direto ao destino que o caminho novo tem na planilha.
// Se o caminho antigo voltar a ser usado na planilha, vale a planilha; se o novo sumir, o antigo também sai.
function formatOldPaths(rows, oldPaths = OLD_PATHS) {
    const targets = new Map((rows || [])
        .filter(([title, shortPath, fullUrl]) => title && shortPath && fullUrl)
        .map(([, shortPath, fullUrl]) => [formatPath(shortPath), fullUrl.trim()]));
    return Object.entries(oldPaths)
        .filter(([oldPath, newPath]) => !targets.has(oldPath) && targets.has(newPath))
        .map(([oldPath, newPath]) => `${oldPath}  ${targets.get(newPath)}  302`)
        .join('\n');
}

module.exports = formatOldPaths;
