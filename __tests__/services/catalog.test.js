const {
    categoriesForTitle,
    cleanDownloadTitle,
    enrichDownloads,
    buildTutorialCatalog,
    buildSearchIndex
} = require('../../src/services/catalog');

describe('catalog', () => {
    describe('categoriesForTitle()', () => {
        it.each([
            ['xDrip Pikernot (AVISO: Essa versão permite calibração sem limites)', ['xDrip']],
            ['JugglucoNG', ['JugglucoNG']],
            ['Juggluco', ['Juggluco (tradicional)']],
            ['LibreLinkUP (iPhone)', ['Libre', 'iOS']],
            ['Smart 2.0  (Android)', ['Smart']],
            ['Relógio - Android APS 3.4.2.6 (Mestre)', ['Android APS', 'Relógios']],
            ['WatchDrip+ (para Miband 4, 5 e 6)', ['Relógios']],
            ['Configurando a Bomba da Roche com Software Accu-Chek 360', ['Bombas']],
            ['Criador de Nighscout Automatico', ['Nightscout']],
            ['Gluco Check', []]
        ])('%s', (title, expected) => {
            expect(categoriesForTitle(title)).toEqual(expected);
        });
    });

    describe('cleanDownloadTitle()', () => {
        it('separa o aviso e a marcação de app em teste do título', () => {
            expect(cleanDownloadTitle('xDrip Pikernot (AVISO: Essa versão permite calibração sem limites)')).toEqual({
                title: 'xDrip Pikernot', note: 'Essa versão permite calibração sem limites', testing: false
            });
            expect(cleanDownloadTitle('Gluco Go (Aplicativo em teste)')).toEqual({ title: 'Gluco Go', note: '', testing: true });
            expect(cleanDownloadTitle('  Smart 2.0  (Android) ')).toEqual({ title: 'Smart 2.0 (Android)', note: '', testing: false });
        });
    });

    describe('enrichDownloads()', () => {
        it('acrescenta plataforma, categorias, imagem e texto de busca', () => {
            const [app] = enrichDownloads([{
                title: 'WatchDrip+ (para Miband 4, 5 e 6)',
                shortPath: 'watchdrip',
                fullUrl: 'https://github.com/x/y/releases/download/1.0.0/WatchDrip_v0.2.6.apk',
                newLink: 'https://tecnologiasnodiabetes.com.br/watchdrip',
                description: 'Relógio'
            }]);
            expect(app).toMatchObject({
                platform: expect.objectContaining({ key: 'apk' }),
                categories: ['Relógios'],
                isWatch: true,
                image: 'img/cat/relogios.webp',
                filters: 'android watch'
            });
            expect(app.search).toContain('watchdrip+');
        });
    });

    describe('buildTutorialCatalog()', () => {
        const tutorial = (title, category, url) => ({ title, shortPath: title.toLowerCase().replace(/\s/g, '-'), fullUrl: url, category, newLink: 'x', description: '' });

        it('ordena categorias pela configuração, agrupa e não deixa categoria nova de fora', () => {
            const catalog = buildTutorialCatalog({
                'Nova categoria': [tutorial('A', 'Nova categoria', 'https://youtu.be/BBEQmwHWxEY')],
                'Libre': [tutorial('B', 'Libre', 'https://youtu.be/BBEQmwHWxEY')],
                'Ponto de partida': [tutorial('C', 'Ponto de partida', 'https://example.com')]
            });
            expect(catalog.categories.map(c => c.name)).toEqual(['Ponto de partida', 'Libre', 'Nova categoria']);
            expect(catalog.groups.map(g => g.id)).toEqual(['comece', 'sensores', 'outros']);
            expect(catalog.groups.find(g => g.id === 'outros').categories.map(c => c.name)).toEqual(['Nova categoria']);
            expect(catalog.categories.find(c => c.name === 'Libre')).toMatchObject({ slug: 'libre', url: 'item-tutorial-libre.html', count: 1 });
            expect(catalog.all).toHaveLength(3);
            expect(catalog.all[0].kind.type).toBe('video');
        });
    });

    describe('buildSearchIndex()', () => {
        it('gera itens para apps, tutoriais, FAQ, ferramentas, PDFs e páginas', () => {
            const tutorialCatalog = buildTutorialCatalog({
                'Libre': [{ title: 'Como aplicar', shortPath: 'como-aplicar', fullUrl: 'https://youtu.be/SfW--C6z4vg', category: 'Libre', newLink: 'x', description: '' }]
            });
            const downloads = enrichDownloads([{ title: 'LibreLink (Android)', shortPath: 'librelink-android', fullUrl: 'https://play.google.com/store/apps/details?id=x', newLink: 'x', description: '' }]);
            const entries = buildSearchIndex({
                downloads,
                tutorialCatalog,
                faq: [{ question: 'O que é <b>sinal perdido</b>?', answer: 'Resposta <a href="#">aqui</a>', id: 'abc' }],
                pdfDataToHtml: { 'Diversos': [{ title: 'Tabela.pdf', url: './pdfs/Diversos/Tabela.pdf' }] }
            });
            const kinds = new Set(entries.map(e => e.k));
            expect([...kinds].sort()).toEqual(['app', 'faq', 'page', 'pdf', 'tool', 'tut']);
            expect(entries.find(e => e.k === 'tut')).toMatchObject({ u: 'item-tutorial-libre.html#como-aplicar', th: 'https://i.ytimg.com/vi/SfW--C6z4vg/mqdefault.jpg' });
            expect(entries.find(e => e.k === 'app')).toMatchObject({ u: 'downloads.html#librelink-android' });
            expect(entries.find(e => e.k === 'faq')).toMatchObject({ u: 'faq.html?id=abc' });
            expect(entries.find(e => e.k === 'pdf')).toMatchObject({ t: 'Tabela', u: 'pdfs/Diversos/Tabela.pdf' });
            expect(entries.find(e => e.k === 'faq').x).not.toContain('<');
        });

        it('leva os materiais que viraram link direto ao site oficial', () => {
            const entries = buildSearchIndex({
                downloads: [], tutorialCatalog: { categories: [], all: [] }, faq: [],
                pdfDataToHtml: { 'Diversos': [{ title: 'Algoritmo - SBD', displayTitle: 'Algoritmo - SBD', link: true, site: 'SBD', siteLabel: 'No site da SBD', url: 'https://diabetes.org.br/a.pdf', credit: { source: 'Sociedade Brasileira de Diabetes' } }] }
            });
            expect(entries.find(e => e.k === 'pdf')).toMatchObject({ t: 'Algoritmo - SBD', s: 'Diversos, no site da SBD', u: 'https://diabetes.org.br/a.pdf' });
            expect(entries.find(e => e.k === 'pdf').x).toContain('sociedade brasileira de diabetes');
        });
    });
});
