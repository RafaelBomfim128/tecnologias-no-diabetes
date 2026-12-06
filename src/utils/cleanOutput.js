// Apaga o site gerado (dist/) antes de um build novo, para não sobrar página de conteúdo removido.
const fs = require('fs');
const { paths } = require('../config/constants');

fs.rmSync(paths.outputDir, { recursive: true, force: true });
console.log('Pasta dist apagada.');
