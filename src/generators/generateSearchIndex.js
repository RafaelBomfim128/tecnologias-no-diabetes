const fs = require('fs');
const path = require('path');
const { paths } = require('../config/constants');

// Gera o arquivo usado pela busca geral do site (dist/search-index.json).
function generateSearchIndex(entries) {
    const file = path.join(paths.outputDir, 'search-index.json');
    fs.writeFileSync(file, JSON.stringify(entries));
    console.log(`search-index.json gerado com ${entries.length} itens!`);
}

module.exports = generateSearchIndex;
