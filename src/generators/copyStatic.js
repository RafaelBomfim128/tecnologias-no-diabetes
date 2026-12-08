// Copia os arquivos mantidos à mão (public/: css, js, img, pdfs, fonts) para o site pronto (dist/).
const fs = require('fs');
const path = require('path');
const { paths } = require('../config/constants');

// O CSS do Tailwind é gerado direto em dist/css; uma cópia velha esquecida em public não pode sobrescrevê-lo.
const SKIP = new Set(['css/tailwind.css']);

function copyStatic() {
    fs.mkdirSync(paths.outputDir, { recursive: true });
    fs.cpSync(paths.staticDir, paths.outputDir, {
        recursive: true,
        filter: src => !SKIP.has(path.relative(paths.staticDir, src).split(path.sep).join('/'))
    });
    console.log('Arquivos de public copiados para dist!');
}

module.exports = { copyStatic };
