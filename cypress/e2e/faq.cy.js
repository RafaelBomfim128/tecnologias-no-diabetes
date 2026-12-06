const home = require('../support/elements/home.json')
const layout = require('../support/elements/layout.json')
const faq = require('../support/elements/faq.json')

// Texto da resposta sem tags (as imagens só existem no site, depois de baixadas)
function normalizeText(text) {
    return String(text || '')
        .replace(/<figure[\s\S]*?<\/figure>/gi, '')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/\s+/g, ' ')
        .trim()
}

function answerText($answer) {
    const clone = $answer.children(faq.faq_content_div).first().clone()
    clone.find('figure').remove()
    return normalizeText(clone.text())
}

describe('FAQ section', () => {
    it('validate layout of FAQ', () => {
        cy.visit('/')
        cy.get(home.faq_open_a).click()
        cy.location('pathname').should('include', '/faq.html')
        cy.validateLayout()
        cy.get(faq.hero_div).should('be.visible').highlight()
        cy.get(faq.title_h1).should('have.text', 'Dúvidas frequentes').highlight()
        cy.get(faq.desc_p).should('be.visible').highlight()
        cy.get(faq.disclaimer_p).should('contain.text', 'equipe de saúde')
        // Abre só a primeira pergunta: abrir todas deixava o teste mais lento a cada dúvida nova
        cy.get(faq.faq_item_div).should('have.length.greaterThan', 0).first().then($el => {
            cy.wrap($el)
                .find(faq.faq_question_btn)
                .should('be.visible').highlight()
                .click()
            cy.wrap($el).should('have.attr', 'open')
            cy.wrap($el)
                .find(faq.faq_answer_div)
                .should('be.visible').highlight()
                .within(() => {
                    cy.get(faq.faq_copy_link_btn).should('be.visible')
                    cy.get(faq.faq_share_btn).should('be.visible').highlight()
                })
        })
    })

    // Amostra: primeira, do meio e última pergunta (o conteúdo de cada uma já é coberto pelos testes do Jest)
    it('validate data of FAQ', () => {
        cy.visit('/')
        cy.get(home.faq_open_a).click()
        cy.getFaqDataSheet().then(data => {
            cy.get(faq.faq_item_div).should('have.length', data.length)
            if (data.some(item => item.featured)) cy.get(faq.featured_section).should('be.visible')
            const sample = [...new Set([0, Math.floor(data.length / 2), data.length - 1])]
            sample.forEach(idx => {
                const item = data[idx]
                cy.get(`${faq.faq_item_div}[data-id="${item.id}"]`).first().then($el => {
                    cy.wrap($el)
                        .find(faq.faq_question_btn)
                        .scrollIntoView()
                        .should('be.visible').highlight()
                        .then($question => {
                            expect(normalizeText($question.text())).to.eq(normalizeText(item.question))
                            cy.wrap($question).click()
                        })

                    cy.wrap($el)
                        .find(faq.faq_answer_div)
                        .should('be.visible').highlight()
                        .then($answer => {
                            expect(answerText($answer)).to.eq(normalizeText(item.answer))
                            expect($answer.find(faq.faq_share_btn).attr('data-share-link')).to.eq(item.url)
                            expect($answer.find(faq.faq_copy_link_btn).attr('data-copy-link')).to.eq(item.url)
                            expect($answer.find(faq.faq_more_details).length).to.eq(item.details ? 1 : 0)
                            expect($answer.find(faq.faq_vote_div).length).to.eq(1)
                        })
                })
            })
        })
    })

    it('records the vote of "Isso ajudou?" only once per question', () => {
        cy.visit('/faq.html')
        cy.get(faq.faq_question_btn).first().click()
        cy.get(faq.faq_vote_div).first().within(() => {
            cy.get('[data-vote=yes]').click()
            cy.get('[data-vote=yes]').should('have.attr', 'aria-pressed', 'true').and('be.disabled')
            cy.get('[data-vote=no]').should('be.disabled')
            cy.get('[data-vote-thanks]').should('be.visible')
        })
        cy.reload()
        cy.get(`${faq.faq_vote_div} [data-vote=yes]`).first().should('have.attr', 'aria-pressed', 'true')
    })

    it('filters by device and subject', () => {
        cy.visit('/faq.html')
        cy.get('body').then($body => {
            if (!$body.find(faq.device_chip_btn).length) return
            cy.get(`${faq.device_chip_btn}:not([data-filter=all])`).first().then($chip => {
                const token = $chip.attr('data-filter')
                cy.wrap($chip).click().should('have.attr', 'aria-pressed', 'true')
                cy.get(`${faq.faq_item_div}:visible`).should('have.length.greaterThan', 0).each($item => {
                    expect($item.attr('data-filters').split(' ')).to.include(token)
                })
                cy.get(faq.featured_section).should('not.be.visible')
            })
            cy.get(`${faq.device_chip_btn}[data-filter=all]`).click()
            cy.get(`${faq.subject_chip_btn}:not([data-filter=all])`).first().then($chip => {
                const token = $chip.attr('data-filter')
                cy.wrap($chip).click()
                cy.get(`${faq.faq_item_div}:visible`).each($item => {
                    expect($item.attr('data-filters').split(' ')).to.include(token)
                })
            })
        })
    })

    it('opens the question from a shared link and filters by text', () => {
        cy.getFaqDataSheet().then(data => {
            const item = data[data.length - 1]
            cy.visit(`/faq.html?id=${item.id}`)
            cy.get(`${faq.faq_item_div}[data-id="${item.id}"]`).should('have.attr', 'open')
            cy.get(`${faq.faq_item_div}[data-id="${item.id}"]`).find(faq.faq_answer_div).should('be.visible')
        })
        cy.get(layout.search_bar_ipt).type('nenhuma dúvida com esse texto')
        cy.get(faq.no_results_div).should('be.visible')
    })

    it('has one page for each question', () => {
        cy.getFaqDataSheet().then(data => {
            data.slice(0, 1).forEach(item => {
                cy.visit(`/${item.url}`)
                cy.get(faq.duvida_title_h1).should('have.text', item.question)
                cy.title().should('contain', item.question)
                cy.get(faq.duvida_article).should('have.attr', 'data-id', item.id).then($article => {
                    expect(answerText($article)).to.eq(normalizeText(item.answer))
                })
                cy.get('script[type="application/ld+json"]').should('exist')
                cy.get('[data-nav="duvidas"].is-active').should('exist')
            })
        })
    })
})
