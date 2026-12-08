const formatFaqData = require('../../src/formatters/faqFormatter')
const { parseFaqRows, faqImageLinks, faqLinkColumn, renderFaq } = require('../../src/formatters/faqFormatter')

const ID = '856e7ede-6606-443c-93e8-8d861ae974b0'

describe('formatFaqData', () => {
    it('formats the FAQ correctly', () => {
        const input = [['Question 1', 'Answer 1', ID]]
        const result = formatFaqData(input)
        expect(result).toMatchObject([{
            question: 'Question 1',
            answer: '<p>Answer 1</p>',
            id: ID,
            url: 'duvida-question-1.html',
            details: '',
            categories: [],
            subject: null,
            featured: false
        }])
    })

    it('missing fields in function parameter', () => {
        const input = [
            ['', 'Answer 1', ID],
            ['Question 1', '', ID],
            ['Question 1', 'Answer 1', '']
        ]
        const result = formatFaqData(input)
        expect(result).toEqual([])
    })

    it('keeps line breaks inside a paragraph', () => {
        const input = [['Question 1', 'In this answer, has\ntwo\nline breaks', ID]]
        const result = formatFaqData(input)
        expect(result[0].answer).toEqual('<p>In this answer, has<br>two<br>line breaks</p>')
    })

    it('reads the new columns (D to L)', () => {
        const row = [
            'O xDrip mostra "Sinal perdido"', 'Resposta', ID,
            'Detalhe técnico', 'xDrip, Libre', 'Conexão e sinal', 'inicio-xdrip, xdrip',
            'sem sinal, desconectou', 'TRUE', 'Publicada', '27/11/2026 10:00:00',
            'https://tecnologiasnodiabetes.com.br/duvida-sinal-perdido-xdrip'
        ]
        const [item] = formatFaqData([row])
        expect(item).toMatchObject({
            details: '<p>Detalhe técnico</p>',
            categories: ['xDrip', 'Libre'],
            subject: { id: 'sinal', label: 'Conexão e sinal' },
            related: ['inicio-xdrip', 'xdrip'],
            keywords: 'sem sinal, desconectou',
            featured: true,
            updatedAt: '27/11/2026',
            slug: 'sinal-perdido-xdrip',
            url: 'duvida-sinal-perdido-xdrip.html'
        })
    })

    it('hides drafts and keeps their link column untouched', () => {
        const rows = [
            ['Pergunta publicada', 'Resposta', 'a'],
            ['Pergunta em rascunho', 'Resposta', 'b', '', '', '', '', '', '', 'Rascunho', '', 'https://x/duvida-antiga'],
            ['Mesma pergunta', 'Resposta', 'c'],
            ['Mesma pergunta', 'Resposta', 'd']
        ]
        const items = parseFaqRows(rows)
        expect(items.map(i => i.id)).toEqual(['a', 'c', 'd'])
        expect(items.map(i => i.slug)).toEqual(['pergunta-publicada', 'mesma-pergunta', 'mesma-pergunta-2'])
        expect(faqLinkColumn(rows, items, 'https://site/')).toEqual([
            'https://site/duvida-pergunta-publicada',
            'https://x/duvida-antiga',
            'https://site/duvida-mesma-pergunta',
            'https://site/duvida-mesma-pergunta-2'
        ])
    })

    it('keeps the page address when the question changes', () => {
        const [item] = parseFaqRows([['Pergunta com texto novo', 'Resposta', 'a', '', '', '', '', '', '', '', '', 'https://site/duvida-pergunta-antiga']])
        expect(item.url).toBe('duvida-pergunta-antiga.html')
    })

    it('lists and replaces images from "Imagem:" lines', () => {
        const items = parseFaqRows([['Pergunta', '1. Abra o app\nImagem: https://drive.google.com/file/d/abc/view Tela inicial', 'a']])
        expect(faqImageLinks(items)).toEqual(['https://drive.google.com/file/d/abc/view'])
        const [withImage] = renderFaq(items, { 'https://drive.google.com/file/d/abc/view': 'img/faq/abc.webp' })
        expect(withImage.answer).toContain('<img src="img/faq/abc.webp" alt="Tela inicial"')
        const [withoutImage] = renderFaq(items, {})
        expect(withoutImage.answer).not.toContain('<img')
    })
})
