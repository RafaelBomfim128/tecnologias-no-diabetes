// Baixa as imagens das categorias informadas por link na aba "Categorias"
// e salva em WebP (dist/img/cat-planilha/), do mesmo jeito que as outras capas.
// Uma cópia fica em .cache/img/cat-planilha para o modo offline.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const formatPath = require('../utils/formatPath');
const { paths } = require('../config/constants');
const { addWarning } = require('../utils/buildWarnings');

const DIR = 'img/cat-planilha';

async function downloadCategoryImages(categories, { offline = false } = {}) {
    if (!categories.length) return;
    fs.mkdirSync(path.join(paths.outputDir, DIR), { recursive: true });
    fs.mkdirSync(path.join(paths.cacheDir, DIR), { recursive: true });

    for (const cat of categories) {
        const rel = `${DIR}/${formatPath(cat.name)}.webp`;
        const file = path.join(paths.outputDir, rel);
        const cached = path.join(paths.cacheDir, rel);
        if (offline) {
            if (fs.existsSync(cached)) {
                fs.copyFileSync(cached, file);
                cat.image = rel;
            }
            continue;
        }
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 20000);
            const response = await fetch(cat.imageUrl, { signal: controller.signal, redirect: 'follow' });
            clearTimeout(timer);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const buffer = Buffer.from(await response.arrayBuffer());
            await sharp(buffer)
                .resize(480, 480, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
                .webp({ quality: 82 })
                .toFile(cached);
            fs.copyFileSync(cached, file);
            cat.image = rel;
            console.log(`Imagem da categoria "${cat.name}" baixada.`);
        } catch (error) {
            addWarning(`Categorias: a imagem de "${cat.name}" não baixou (${error.message}). Confira o link e se a foto está compartilhada como "Qualquer pessoa com o link". Por enquanto fica a imagem padrão.`);
        }
    }
}

module.exports = { downloadCategoryImages };
