// Gera dist/sitemap.xml e dist/robots.txt para o Google encontrar todas as páginas,
// inclusive as páginas de cada dúvida (duvida-*.html).
const fs = require('fs');
const path = require('path');
const { paths, domainSite } = require('../config/constants');

const SKIP = new Set(['offline.html']);

function priorityFor(file) {
    if (file === 'index.html') return '1.0';
    if (/^duvida-/.test(file)) return '0.6';
    return '0.8';
}

function generateSitemap(outputs) {
    const today = new Date().toISOString().slice(0, 10);
    const files = [...new Set(outputs)].filter(file => /\.html$/.test(file) && !SKIP.has(file)).sort();
    const urls = files.map(file => {
        const loc = file === 'index.html' ? domainSite : `${domainSite}${file}`;
        return `  <url><loc>${loc}</loc><lastmod>${today}</lastmod><priority>${priorityFor(file)}</priority></url>`;
    });
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
    fs.writeFileSync(path.join(paths.outputDir, 'sitemap.xml'), xml);
    fs.writeFileSync(path.join(paths.outputDir, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${domainSite}sitemap.xml\n`);
    console.log(`sitemap.xml gerado com ${files.length} páginas!`);
    return files.length;
}

module.exports = generateSitemap;
