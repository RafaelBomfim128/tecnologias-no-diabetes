const fs = require('fs')
const path = require('path')
const os = require('os')

function load(outputDir = os.tmpdir()) {
    jest.resetModules()
    jest.doMock('../../src/config/constants', () => ({ paths: { outputDir }, domainSite: 'https://site/' }))
    return require('../../src/generators/generateAssistantCorpus')
}

afterEach(() => jest.dontMock('../../src/config/constants'))

const faqItem = {
    question: 'O sensor perdeu o sinal',
    answer: '<p>Aproxime o celular do sensor.</p><ol class="steps"><li>Abra o app</li><li>Espere 10 minutos</li></ol>',
    details: '<p>O Bluetooth alcança poucos metros.</p>',
    url: 'duvida-sensor-perdeu-sinal.html',
    keywords: 'sem leitura, sumiu glicose',
    cats: [{ name: 'Libre', title: 'Libre' }],
    subject: { label: 'Conexão e sinal' },
    relatedLinks: [
        { title: 'xDrip+', href: 'downloads.html#xdrip', action: 'Baixar' },
        { title: 'Como parear', href: 'https://youtu.be/abc', action: 'Abrir' }
    ],
    group: { title: 'Pergunte no grupo do Libre', shortPath: 'grupo-libre', href: 'https://chat.whatsapp.com/x' }
}

const groups = [
    { name: 'Libre 1 - Tecnologias no Diabetes', title: 'Libre 1', categories: ['Libre'], description: '', shortPath: 'grupo-libre', isMain: true },
    { name: 'Libre 2', title: 'Libre 2', categories: ['Libre'], description: '', shortPath: 'grupo-libre', isMain: false }
]

describe('buildAssistantCorpus', () => {
    it('turns each FAQ question into one chunk with answer, details, related links and group', () => {
        const { buildAssistantCorpus } = load()
        const { trechos } = buildAssistantCorpus({ faqItems: [faqItem] })
        const faq = trechos.find(t => t.tipo === 'faq')
        expect(faq.titulo).toBe('O sensor perdeu o sinal')
        expect(faq.url).toBe('https://site/duvida-sensor-perdeu-sinal.html')
        expect(faq.texto).toContain('Resposta: Aproxime o celular do sensor. 1. Abra o app 2. Espere 10 minutos')
        expect(faq.texto).toContain('Para quem quer entender mais: O Bluetooth alcança poucos metros.')
        expect(faq.texto).toContain('Baixar "xDrip+" (https://site/downloads.html#xdrip)')
        expect(faq.texto).toContain('Não resolveu? Pergunte no grupo do Libre (https://site/grupo-libre)')
        expect(faq.texto).not.toMatch(/<[a-z]/)
        expect(faq.links).toEqual(['https://site/downloads.html#xdrip', 'https://youtu.be/abc', 'https://site/grupo-libre'])
        expect(faq.busca).toBe('sem leitura, sumiu glicose Libre Conexão e sinal')
    })

    it('keeps the step numbers after a list in the middle of the steps', () => {
        const { buildAssistantCorpus } = load()
        const { renderRichText } = require('../../src/utils/richText')
        const answer = renderRichText('1. Abra o app\n2. Escolha:\n- Opção A\n- Opção B\n3. Espere')
        const [faq] = buildAssistantCorpus({ faqItems: [{ ...faqItem, answer, details: '', relatedLinks: [], group: null }] }).trechos
        expect(faq.texto).toContain('2. Escolha: - Opção A - Opção B 3. Espere')
    })

    it('keeps tips, warnings and links written in the answer readable for the model', () => {
        const { buildAssistantCorpus } = load()
        const { renderRichText } = require('../../src/utils/richText')
        const answer = renderRichText([
            'Veja no site https://www.freestyle.com.br/ajuda ou ligue 0800 703 0128.',
            '- Android',
            '- iPhone',
            'Dica: os links estão em Baixar apps.'
        ].join('\n'))
        const [faq] = buildAssistantCorpus({ faqItems: [{ ...faqItem, answer, details: '', relatedLinks: [], group: null }] }).trechos
        expect(faq.texto).toContain('https://www.freestyle.com.br/ajuda')
        expect(faq.texto).toContain('ligue 0800 703 0128.')
        expect(faq.texto).toContain('- Android - iPhone')
        expect(faq.texto).toContain('Dica: Os links estão em Baixar apps.')
        expect(faq.texto).not.toContain('Para quem quer entender mais')
        expect(faq.links).toEqual(['https://www.freestyle.com.br/ajuda'])
    })

    it('adds apps, tutorials, tools, materials and only the main group of each family', () => {
        const { buildAssistantCorpus } = load()
        const corpus = buildAssistantCorpus({
            downloads: [{ title: 'xDrip+', shortPath: 'xdrip', description: 'Lê o sensor', platform: { label: 'Android (APK)' }, categories: ['Libre'], note: '', testing: false }],
            tutorialCatalog: {
                categories: [{ name: 'Libre', title: 'Libre', url: 'item-tutorial-libre.html', count: 1, description: 'Vídeos do Libre' }],
                all: [{ title: 'Ver a glicose', shortPath: 'ver-glicose', category: 'Libre', description: '', fullUrl: 'https://youtu.be/v', kind: { label: 'Vídeo' } }]
            },
            tools: [
                { title: 'Testar meu Nightscout', description: 'Confere o site', url: 'nightscout-tester.html', external: false },
                { title: 'Site de fora', url: 'https://fora.com', external: true }
            ],
            pdfDataToHtml: { Escola: [{ title: 'Cartao.pdf', url: './pdfs/escola/cartao.pdf', credit: { source: 'SBD' } }] },
            groups
        })
        const byType = tipo => corpus.trechos.filter(t => t.tipo === tipo)

        expect(byType('app')[0]).toMatchObject({ url: 'https://site/downloads.html#xdrip', texto: 'App para baixar (Android (APK)). Lê o sensor' })
        expect(byType('tutorial')[0]).toMatchObject({ url: expect.stringMatching(/^https:\/\/site\/item-tutorial-libre\.html#ver-glicose$/), links: ['https://youtu.be/v'] })
        expect(byType('ferramenta').map(t => t.titulo)).toEqual(['Testar meu Nightscout'])
        expect(byType('material')[0]).toMatchObject({ titulo: 'Cartao', url: 'https://site/pdfs/escola/cartao.pdf', texto: 'Material para baixar (Escola). Fonte: SBD.' })
        expect(byType('grupo')).toHaveLength(1)
        expect(corpus.grupos).toEqual([{ titulo: 'Libre 1', url: 'https://site/grupo-libre', assuntos: ['Libre'] }])
        expect(corpus.trechos.some(t => t.url === 'https://site/faq.html')).toBe(true)
        expect(corpus.site).toBe('https://site/')
    })

    it('knows every main page of the site (quiz, tools, notices, home) and each materials category page', () => {
        const { buildAssistantCorpus } = load()
        const corpus = buildAssistantCorpus({
            pdfDataToHtml: { 'Viagem de Avião': [{ title: 'Lista de itens.pdf', url: './pdfs/viagem/lista.pdf' }] }
        })
        const pages = corpus.trechos.filter(t => t.tipo === 'pagina')
        const urls = pages.map(t => t.url.replace('https://site/', ''))
        expect(urls).toEqual(expect.arrayContaining([
            'index.html', 'faq.html', 'grupos.html', 'item-tutorial-total.html', 'downloads.html',
            'quiz.html', 'ferramentas.html', 'notificacoes.html', 'conteudos-uteis-categorias.html', 'conteudos-uteis-total.html'
        ]))
        expect(pages.find(t => t.url.endsWith('quiz.html')).texto).toMatch(/quiz/i)
        expect(pages.find(t => t.url.endsWith('quiz.html')).busca).toMatch(/quiz/)
        expect(pages.find(t => t.titulo === 'Materiais: Viagem de Avião')).toMatchObject({
            url: 'https://site/viagem-de-aviao.html',
            texto: expect.stringContaining('Lista de itens')
        })
    })

    it('keeps the same version while the content does not change', () => {
        const { buildAssistantCorpus } = load()
        const a = buildAssistantCorpus({ faqItems: [faqItem], groups })
        const b = buildAssistantCorpus({ faqItems: [faqItem], groups })
        const c = buildAssistantCorpus({ faqItems: [{ ...faqItem, question: 'Outra pergunta' }], groups })
        expect(a.versao).toMatch(/^[0-9a-f]{12}$/)
        expect(b.versao).toBe(a.versao)
        expect(c.versao).not.toBe(a.versao)
    })

    it('leaves out FAQ drafts (they never reach the FAQ page data)', () => {
        const { buildAssistantCorpus } = load()
        const { parseFaqRows, renderFaq } = require('../../src/formatters/faqFormatter')
        const rows = [
            ['Pergunta publicada', 'Resposta', 'id-1', '', '', '', '', '', '', 'Publicada'],
            ['Pergunta em rascunho', 'Resposta', 'id-2', '', '', '', '', '', '', 'Rascunho']
        ]
        const { trechos } = buildAssistantCorpus({ faqItems: renderFaq(parseFaqRows(rows)) })
        expect(trechos.filter(t => t.tipo === 'faq').map(t => t.titulo)).toEqual(['Pergunta publicada'])
    })
})

describe('generateAssistantCorpus', () => {
    it('writes dist/assistente-corpus.json', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'assistente-'))
        const { generateAssistantCorpus, FILE } = load(dir)
        generateAssistantCorpus({ faqItems: [faqItem], groups })
        const saved = JSON.parse(fs.readFileSync(path.join(dir, FILE), 'utf8'))
        expect(FILE).toBe('assistente-corpus.json')
        expect(saved.trechos.filter(t => t.tipo === 'faq')).toHaveLength(1)
        expect(saved.grupos).toHaveLength(1)
    })
})
