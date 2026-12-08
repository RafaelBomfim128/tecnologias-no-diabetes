// Baixa os prints usados nas respostas do FAQ ("Imagem: <link>") e salva em WebP
// (dist/img/faq/). Links do Google Drive são convertidos para download direto.
// O nome do arquivo vem do link: se já existe uma cópia em .cache/img/faq, não baixa de novo.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const { paths } = require('../config/constants');
const { addWarning } = require('../utils/buildWarnings');
const { directImageUrl } = require('../services/sheetCategories');

const DIR = 'img/faq';
const MAX_WIDTH = 720;

function fileFor(link) {
    const hash = crypto.createHash('sha1').update(String(link)).digest('hex').slice(0, 12);
    return `${DIR}/${hash}.webp`;
}

// Devolve { link: 'img/faq/xxxx.webp' } só com as imagens disponíveis.
async function downloadFaqImages(links, { offline = false } = {}) {
    const map = {};
    if (!links.length) return map;
    fs.mkdirSync(path.join(paths.outputDir, DIR), { recursive: true });
    fs.mkdirSync(path.join(paths.cacheDir, DIR), { recursive: true });

    for (const link of links) {
        const rel = fileFor(link);
        const file = path.join(paths.outputDir, rel);
        const cached = path.join(paths.cacheDir, rel);
        if (fs.existsSync(cached)) {
            fs.copyFileSync(cached, file);
            map[link] = rel;
            continue;
        }
        if (offline || !/^https?:\/\//i.test(link)) continue;
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 20000);
            const response = await fetch(directImageUrl(link), { signal: controller.signal, redirect: 'follow' });
            clearTimeout(timer);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const buffer = Buffer.from(await response.arrayBuffer());
            await sharp(buffer)
                .rotate()
                .resize({ width: MAX_WIDTH, withoutEnlargement: true })
                .webp({ quality: 80 })
                .toFile(cached);
            fs.copyFileSync(cached, file);
            map[link] = rel;
            console.log(`Imagem do FAQ baixada: ${link}`);
        } catch (error) {
            addWarning(`FAQ: uma imagem não baixou (${link}). Confira o link e se a imagem está compartilhada como "Qualquer pessoa com o link". A resposta sai sem ela.`);
        }
    }
    return map;
}

module.exports = { downloadFaqImages, fileFor };
