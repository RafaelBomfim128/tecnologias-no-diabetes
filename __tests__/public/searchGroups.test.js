// Todo tipo de item do índice da busca (campo "k") precisa ter um título em GROUPS, no app.js:
// sem isso o item é achado, mas não aparece (foi o que aconteceu com os grupos do WhatsApp).
const fs = require('fs');
const path = require('path');
const { buildSearchIndex, enrichDownloads, buildTutorialCatalog } = require('../../src/services/catalog');

const appJs = fs.readFileSync(path.join(__dirname, '../../public/js/app.js'), 'utf8');

test('a busca do site mostra todos os tipos de item do índice', () => {
    const entries = buildSearchIndex({
        downloads: enrichDownloads([{ title: 'xDrip', shortPath: 'xdrip', fullUrl: 'https://exemplo.com/x.apk', description: '' }]),
        tutorialCatalog: buildTutorialCatalog({ xDrip: [{ title: 'Instalar o xDrip', shortPath: 'instalar-xdrip', fullUrl: 'https://youtu.be/abcdefghijk', category: 'xDrip', description: '' }] }),
        faq: [{ id: '1', question: 'O que é o xDrip?', answer: 'Um app.', url: 'duvida-o-que-e-o-xdrip.html' }],
        pdfDataToHtml: { Diversos: [{ title: 'Diário.pdf', url: './pdfs/Diversos/Diário.pdf' }] },
        groups: [{ isMain: true, name: 'Smart 2.0', title: 'Smart 2.0', category: 'Smart', categories: ['Smart'], shortPath: 'grupo-smart', description: '' }]
    });
    const kinds = [...new Set(entries.map(e => e.k))].sort();
    expect(kinds).toEqual(['app', 'faq', 'group', 'page', 'pdf', 'tool', 'tut']);

    const groups = appJs.match(/var GROUPS = \[([\s\S]*?)\];/)[1];
    const shown = [...groups.matchAll(/k: '(\w+)'/g)].map(m => m[1]).sort();
    expect(shown).toEqual(kinds);
});
