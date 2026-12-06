const buildPages = require('../../src/config/pages');
const formatFaqData = require('../../src/formatters/faqFormatter');

describe('buildPages', () => {
    it('builds a consistent page list from representative site data', () => {
        const sharedTutorial = {
            title: 'Tutorial de exemplo',
            shortPath: 'tutorial-de-exemplo',
            fullUrl: 'https://example.com/tutorial'
        };
        const pages = buildPages({
            downloadsFormatted: [{ title: 'Download de exemplo' }],
            tutorialsFormatted: {
                'Categoria de exemplo': [sharedTutorial],
                'Outra categoria': [sharedTutorial],
                'Juggluco (tradicional)': [sharedTutorial],
                'JugglucoNG': [sharedTutorial]
            },
            faqFormatted: formatFaqData([['Pergunta de exemplo', 'Resposta de exemplo', 'faq-1']]),
            notificationsFormatted: [{ id: 'aviso-de-exemplo' }],
            pdfDataToHtml: {
                'Cartões de Identificação': [{ title: 'PDF de exemplo' }]
            },
            apiBaseUrl: 'https://api.example.com',
            apiKey: 'test-key',
            mostRecentNotificationId: 'aviso-de-exemplo'
        });
        const outputs = pages.map(page => page.output);
        const pageByOutput = output => pages.find(page => page.output === output);

        expect(pages.length).toBeGreaterThan(0);
        expect(pages).toEqual(expect.arrayContaining([
            expect.objectContaining({ template: 'template-index.html', output: 'index.html' }),
            expect.objectContaining({ template: 'template-downloads.html', output: 'downloads.html' }),
            expect.objectContaining({ template: 'template-tutoriais.html', output: 'tutoriais.html' }),
            expect.objectContaining({ template: 'template-tutoriais-grupo.html', output: 'tutoriais-sensores.html' }),
            expect.objectContaining({ template: 'template-tutoriais-grupo.html', output: 'tutoriais-juggluco.html' }),
            expect.objectContaining({ template: 'template-faq.html', output: 'faq.html' }),
            expect.objectContaining({ template: 'template-duvida.html', output: 'duvida-pergunta-exemplo.html' }),
            expect.objectContaining({ template: 'template-notificacoes.html', output: 'notificacoes.html' }),
            expect.objectContaining({ template: 'template-ferramentas.html', output: 'ferramentas.html' }),
            expect.objectContaining({ template: 'template-tutoriais-item.html', output: 'item-tutorial-categoria-de-exemplo.html' }),
            expect.objectContaining({ template: 'template-tutoriais-item.html', output: 'item-tutorial-outra-categoria.html' }),
            expect.objectContaining({ template: 'template-tutoriais-item.html', output: 'item-tutorial-juggluco-tradicional.html' }),
            expect.objectContaining({ template: 'template-tutoriais-item.html', output: 'item-tutorial-jugglucong.html' }),
            expect.objectContaining({ template: 'template-tutoriais-item.html', output: 'item-tutorial-total.html' })
        ]));

        expect(pages.every(page =>
            typeof page.template === 'string' &&
            typeof page.output === 'string' &&
            page.data !== null &&
            typeof page.data === 'object'
        )).toBe(true);
        expect(new Set(outputs).size).toBe(outputs.length);
        const totalLinks = pageByOutput('item-tutorial-total.html').data.sections.flatMap(s => s.links);
        expect(totalLinks).toHaveLength(1);
        expect(totalLinks[0]).toMatchObject(sharedTutorial);
        expect(pageByOutput('item-tutorial-juggluco-tradicional.html').data.category).toMatchObject({
            name: 'Juggluco (tradicional)',
            title: 'Juggluco',
            image: 'img/cat/juggluco.webp',
            color: '#5E8CE1',
            theme: 'dark'
        });
        expect(pageByOutput('item-tutorial-jugglucong.html').data.category).toMatchObject({
            image: 'img/cat/jugglucong.webp',
            color: '#A8C6F4',
            theme: 'dark'
        });
        // Categoria que não está em categories.json ganha valores padrão e não fica de fora
        expect(pageByOutput('item-tutorial-categoria-de-exemplo.html').data.category).toMatchObject({
            title: 'Categoria de exemplo',
            group: 'outros',
            image: 'img/cat/tutorial-default.webp'
        });
        expect(pageByOutput('tutoriais-juggluco.html').data.categories.map(c => c.name)).toEqual(['JugglucoNG', 'Juggluco (tradicional)']);
        expect(pageByOutput('item-tutorial-total.html').data.category.image).toBe('img/cat/tutorial-default.webp');
        expect(pageByOutput('index.html').data).toMatchObject({
            apiBaseUrl: 'https://api.example.com',
            apiKey: 'test-key',
            mostRecentNotificationId: 'aviso-de-exemplo'
        });
    });

    it('uses each pump group photo instead of the shared Bombas image', () => {
        const { formatGroups } = require('../../src/formatters/groupsFormatter');
        const groupsFormatted = formatGroups([
            ['Bomba MiniMed 780g', 'Bombas', 'https://chat.whatsapp.com/a', 'Aberto', '', '780g'],
            ['Bomba Medtrum', 'Bombas', 'https://chat.whatsapp.com/b', 'Aberto', '', 'medtrum'],
            ['Libre', 'Libre', 'https://chat.whatsapp.com/c', 'Aberto', '', '']
        ]);
        const pages = buildPages({ groupsFormatted, downloadsFormatted: [], tutorialsFormatted: {}, faqFormatted: [], notificationsFormatted: [], pdfDataToHtml: {} });
        const grupos = pages.find(page => page.output === 'grupos.html');
        const rows = grupos.data.sections.flatMap(section => section.groups);
        const imageOf = shortPath => rows.find(group => group.shortPath === shortPath).meta.image;

        expect(imageOf('grupo-780g')).toBe('img/grupos/minimed-780g.webp');
        expect(imageOf('grupo-medtrum')).toBe('img/grupos/medtrum.webp');
        expect(imageOf('grupo-libre')).toBe('img/cat/libre.webp');
        expect(rows.find(group => group.shortPath === 'grupo-780g').meta.title).toBe('Bombas de insulina');
    });

    it('creates the warranty assistant and resolves tool pages in "Ver também"', () => {
        const formatSupport = require('../../src/formatters/supportFormatter');
        const faq = formatFaqData([['Como pedir a troca?', 'Resposta', 'faq-9', '', '', 'Mensagens de erro', 'assistente-garantia, https://tecnologiasnodiabetes.com.br/assistente-garantia.html', '', '', 'Publicada']]);
        const pages = buildPages({ supportFormatted: formatSupport([]), downloadsFormatted: [], tutorialsFormatted: {}, faqFormatted: faq, notificationsFormatted: [], pdfDataToHtml: {} });
        const assistant = pages.find(page => page.output === 'assistente-garantia.html');
        expect(assistant.template).toBe('template-assistente-garantia.html');
        expect(assistant.data.support).toHaveLength(5);
        expect(assistant.data.problems.map(p => p.id)).toEqual(['parou', 'erro', 'descolou', 'sangrou', 'leituras', 'outro']);
        const answer = pages.find(page => page.template === 'template-duvida.html');
        expect(answer.data.item.relatedLinks).toEqual([
            { title: 'Pedir troca em garantia', href: 'assistente-garantia.html', external: false, icon: 'shield-check', action: 'Abrir' }
        ]);
    });

    it('shows credits on hosted materials and opens link-only materials on the official site', () => {
        const pages = buildPages({
            downloadsFormatted: [], tutorialsFormatted: {}, faqFormatted: [], notificationsFormatted: [],
            pdfDataToHtml: {
                'Educação em Diabetes': [
                    { title: 'Guia - MS.pdf', bytes: 2 * 1024 * 1024, ext: 'pdf', url: './pdfs/Educação em Diabetes/Guia - MS.pdf', thumbnail: './img/a.png', credit: { source: 'Ministério da Saúde', year: 2014, license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/', sourceUrl: '' } },
                    { title: 'Algoritmo - SBD', displayTitle: 'Algoritmo - SBD', link: true, site: 'SBD', url: 'https://diabetes.org.br/a.pdf', thumbnail: './img/b.png', credit: { source: 'Sociedade Brasileira de Diabetes', year: '', license: '', licenseUrl: '', sourceUrl: '' } }
                ]
            }
        });
        const items = pages.find(page => page.output === 'educacao-em-diabetes.html').data.sections[0].items;
        expect(items[0]).toMatchObject({ displayTitle: 'Guia - MS', sizeLabel: '2,0 MB', kindLabel: 'PDF', credit: { source: 'Ministério da Saúde', yearLabel: ', 2014' } });
        expect(items[1]).toMatchObject({ displayTitle: 'Algoritmo - SBD', link: true, kindLabel: 'Link', icon: 'external-link', siteLabel: 'No site da SBD', sizeLabel: '' });
        expect(items[1].search).toContain('sociedade brasileira de diabetes');
    });
});

