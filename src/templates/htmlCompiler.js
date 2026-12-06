const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const handlebars = require('handlebars');
const { paths } = require('../config/constants');
const registerPartials = require('./partialLoader')

handlebars.registerHelper('eq', function(a, b) {
  return a === b;
});

// {{icon "download" "ico-lg"}} -> ícone SVG do sprite (public/img/sprite.svg)
handlebars.registerHelper('icon', function(name, extraClass) {
  const cls = typeof extraClass === 'string' ? ` ${extraClass}` : '';
  return new handlebars.SafeString(
    `<svg class="ico${cls}" aria-hidden="true" focusable="false"><use href="img/sprite.svg#${handlebars.escapeExpression(name)}"></use></svg>`
  );
});

// {{plural 3 "tutorial" "tutoriais"}} -> "3 tutoriais"
handlebars.registerHelper('plural', function(count, singular, plural) {
  const n = Number(count) || 0;
  return `${n} ${n === 1 ? singular : plural}`;
});

handlebars.registerHelper('year', function() {
  return new Date().getFullYear();
});

handlebars.registerHelper('json', function(value) {
  return new handlebars.SafeString(JSON.stringify(value).replace(/</g, '\\u003c'));
});

function compile(templateFileName) {
    const tplPath = path.join(paths.templatesDir, templateFileName);
    const content = fs.readFileSync(tplPath, 'utf8');
    return handlebars.compile(content);
}

function render(templateFileName, data) {
    const tpl = compile(templateFileName);
    return tpl(data);
}

// Versão de cada arquivo CSS/JS (hash do conteúdo): o navegador e o modo offline
// só baixam de novo quando o arquivo muda de verdade.
const assetHashes = new Map();

function assetVersion(relPath) {
    if (!assetHashes.has(relPath)) {
        const file = path.join(paths.outputDir, relPath);
        const hash = fs.existsSync(file)
            ? crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex').slice(0, 10)
            : null;
        assetHashes.set(relPath, hash);
    }
    return assetHashes.get(relPath);
}

function versionAssets(html) {
    return html
        .replace(/(href|src)="(\.\/)?((?:css|js)\/[^"?#]+\.(?:css|js))"/g, (match, attr, dot, rel) => {
            const v = assetVersion(rel);
            return v ? `${attr}="${dot || ''}${rel}?v=${v}"` : match;
        })
        .replace(/img\/sprite\.svg#/g, () => {
            const v = assetVersion('img/sprite.svg');
            return v ? `img/sprite.svg?v=${v}#` : 'img/sprite.svg#';
        });
}

function renderToFile(templateFileName, outputFileName, data) {
    registerPartials();
    const html = versionAssets(render(templateFileName, data));
    const outPath = path.join(paths.outputDir, outputFileName);
    fs.writeFileSync(outPath, html, 'utf8');
    console.log(`${outputFileName} gerado com sucesso!`);
}

module.exports = { compile, render, renderToFile, versionAssets, assetVersion };
