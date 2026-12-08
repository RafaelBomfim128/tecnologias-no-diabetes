const fs = require('fs');
const path = require('path');
const { mergeMaterials, pendingCredits, materialRedirects, oldFilesOf, MATERIALS } = require('../../src/services/materials');
const labels = require('../../src/config/labels.json');

const ROOT = path.join(__dirname, '../..');
const PDF_DIR = path.join(ROOT, 'public/pdfs');

const sample = {
    credits: {
        'Educação em Diabetes/Guia - MS.pdf': {
            source: 'Ministério da Saúde',
            year: 2014,
            license: 'CC BY-NC-SA 4.0',
            licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br',
            sourceUrl: 'https://bvsms.saude.gov.br/guia.pdf'
        },
        'Educação em Diabetes/Insulina, voce ja ouviu falar - UFMA.pdf': { title: 'Insulina: você já ouviu falar?', source: 'UFMA' },
        'Educação em Diabetes/Ainda nao chegou.pdf': { source: 'UFF' }
    },
    links: [
        {
            category: 'Educação em Diabetes',
            title: 'Algoritmo do Pé - SBD',
            url: 'https://diabetes.org.br/algoritmo.pdf',
            site: 'SBD',
            source: 'Sociedade Brasileira de Diabetes',
            oldFile: 'Educação em Diabetes/Algoritmo do PÉ - SBD.pdf'
        },
        { category: 'Viagem de Avião', title: 'Só link', url: 'https://exemplo.org/a.pdf' },
        {
            category: 'Viagem de Avião',
            title: 'Pacote - ICD',
            url: 'https://icdrs.org.br/p.pdf',
            site: 'ICD',
            siteLabel: 'No site do ICD',
            source: 'ICD',
            oldFile: ['Viagem de Avião/Parte 1.pdf', 'Viagem de Avião/Parte 2.pdf']
        }
    ]
};

const pdfData = {
    'Educação em Diabetes': [
        { title: 'Guia - MS.pdf', bytes: 10, ext: 'pdf', url: './pdfs/Educação em Diabetes/Guia - MS.pdf', thumbnail: './img/x.png' },
        { title: 'Insulina, voce ja ouviu falar - UFMA.pdf', bytes: 10, ext: 'pdf', url: './pdfs/Educação em Diabetes/Insulina, voce ja ouviu falar - UFMA.pdf', thumbnail: './img/y.png' },
        { title: 'Bomba - Marina.pdf', bytes: 10, ext: 'pdf', url: './pdfs/Educação em Diabetes/Bomba - Marina.pdf', thumbnail: './img/z.png' }
    ]
};

describe('mergeMaterials()', () => {
    const merged = mergeMaterials(pdfData, sample);
    const items = merged['Educação em Diabetes'];

    it('coloca fonte e licença nos arquivos que têm crédito', () => {
        expect(items.find(i => i.title === 'Guia - MS.pdf').credit).toEqual({
            source: 'Ministério da Saúde',
            year: 2014,
            sourceUrl: 'https://bvsms.saude.gov.br/guia.pdf',
            license: 'CC BY-NC-SA 4.0',
            licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br'
        });
        expect(items.find(i => i.title === 'Bomba - Marina.pdf').credit).toBeUndefined();
    });

    it('usa o título do crédito quando o nome do arquivo não pode ter ? ou :', () => {
        expect(items.find(i => i.title.startsWith('Insulina')).displayTitle).toBe('Insulina: você já ouviu falar?');
    });

    it('acrescenta os links sem botão de baixar, com a capa do arquivo antigo', () => {
        const link = items.find(i => i.link);
        expect(link).toMatchObject({
            title: 'Algoritmo do Pé - SBD',
            url: 'https://diabetes.org.br/algoritmo.pdf',
            site: 'SBD',
            thumbnail: './img/thumbnails/Geradas dinamicamente/Algoritmo do PÉ - SBD.png',
            credit: { source: 'Sociedade Brasileira de Diabetes' }
        });
        expect(link.bytes).toBeUndefined();
    });

    it('cria a categoria quando ela só tem links', () => {
        expect(merged['Viagem de Avião']).toHaveLength(2);
        expect(merged['Viagem de Avião'].find(i => i.title === 'Só link').credit).toBeNull();
    });

    it('monta a frase do site e usa a capa do primeiro arquivo antigo', () => {
        expect(items.find(i => i.link).siteLabel).toBe('No site da SBD');
        expect(merged['Viagem de Avião'].find(i => i.title === 'Só link').siteLabel).toBe('No site oficial');
        expect(merged['Viagem de Avião'].find(i => i.title === 'Pacote - ICD')).toMatchObject({
            siteLabel: 'No site do ICD',
            thumbnail: './img/thumbnails/Geradas dinamicamente/Parte 1.png'
        });
    });

    it('ordena cada categoria pelo título', () => {
        expect(items.map(i => i.displayTitle || i.title)).toEqual([
            'Algoritmo do Pé - SBD',
            'Bomba - Marina.pdf',
            'Guia - MS.pdf',
            'Insulina: você já ouviu falar?'
        ]);
    });

    it('lista os créditos que ainda esperam o PDF', () => {
        expect(pendingCredits(pdfData, sample)).toEqual(['Educação em Diabetes/Ainda nao chegou.pdf']);
    });

    it('redireciona cada endereço antigo do PDF para o link oficial', () => {
        expect(materialRedirects(sample).split('\n')).toEqual([
            '/pdfs/Educa%C3%A7%C3%A3o%20em%20Diabetes/Algoritmo%20do%20P%C3%89%20-%20SBD.pdf  https://diabetes.org.br/algoritmo.pdf  302',
            '/pdfs/Viagem%20de%20Avi%C3%A3o/Parte%201.pdf  https://icdrs.org.br/p.pdf  302',
            '/pdfs/Viagem%20de%20Avi%C3%A3o/Parte%202.pdf  https://icdrs.org.br/p.pdf  302'
        ]);
    });
});

describe('src/config/materials.json', () => {
    const categories = labels.usefulContents.map(item => item.category);

    it('cada link tem categoria conhecida, endereço https e capa existente', () => {
        MATERIALS.links.forEach(link => {
            expect(categories).toContain(link.category);
            expect(link.title).toBeTruthy();
            expect(link.url).toMatch(/^https:\/\//);
            expect(link.source).toBeTruthy();
            const base = oldFilesOf(link)[0] ? path.basename(oldFilesOf(link)[0], '.pdf') : link.title;
            const thumb = link.thumbnail || `img/thumbnails/Geradas dinamicamente/${base}.png`;
            expect(path.basename(thumb)).not.toMatch(/[?:*"<>|]/); // nome que o Windows aceita
            expect(fs.existsSync(path.join(ROOT, 'public', thumb))).toBe(true);
        });
    });

    it('um material que virou link não fica também como arquivo', () => {
        MATERIALS.links.flatMap(oldFilesOf).forEach(file => {
            expect(fs.existsSync(path.join(PDF_DIR, file))).toBe(false);
        });
    });

    it('cada crédito aponta para uma categoria conhecida e tem fonte; licença com endereço é CC', () => {
        Object.entries(MATERIALS.credits).forEach(([file, credit]) => {
            expect(categories).toContain(file.split('/')[0]);
            expect(file).toMatch(/\.(pdf|png|jpe?g)$/i);
            expect(file).not.toMatch(/[?:*"<>|]/);
            expect(credit.source).toBeTruthy();
            if (credit.licenseUrl) expect(credit.licenseUrl).toMatch(/^https:\/\/creativecommons\.org\//);
        });
    });
});
