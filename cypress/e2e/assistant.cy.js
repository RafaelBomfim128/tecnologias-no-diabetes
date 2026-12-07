// Assistente com IA ("Pergunte ao TnD"). Só roda quando o site foi montado com o assistente ligado
// (src/config/assistente.json com "ativo": true, ou ASSISTENTE_ATIVO=1 no build). A API e o Turnstile são simulados.
const SITE = 'https://tecnologiasnodiabetes.com.br/'

function visitWithFakeTurnstile(path = '/') {
    cy.visit(path, {
        onBeforeLoad(win) {
            win.turnstile = {
                render(el, opts) { setTimeout(() => opts.callback('token-de-teste'), 10); return 'w1' },
                reset() {},
                remove() {}
            }
        }
    })
}

function skipIfOff(ctx) {
    cy.get('body').then($body => {
        if (!$body.find('[data-ask-open]').length) ctx.skip()
    })
}

describe('Assistente com IA', function () {
    it('responde com o texto, o botão da página e o grupo', function () {
        visitWithFakeTurnstile()
        skipIfOff(this)
        cy.intercept('POST', '**/api/assistente', req => {
            expect(req.body).to.deep.equal({ pergunta: 'O sensor perdeu o sinal', token: 'token-de-teste' })
            req.reply({
                texto: `1. Ligue o Bluetooth.\n2. Deixe o celular perto.\n\nVeja: ${SITE}faq.html`,
                links: [{ titulo: 'Perguntas frequentes', url: `${SITE}faq.html` }],
                grupo: { titulo: 'Libre (1 e 2)', url: `${SITE}grupo-libre` },
                origem: 'ia',
                modelo: 'gemma'
            })
        }).as('ask')
        cy.intercept('POST', '**/api/assistente/feedback', { ok: true }).as('vote')

        cy.get('[data-cy="ask-open"]').should('be.visible').click()
        cy.get('#ask-dialog').should('be.visible')
        cy.get('[data-ask-example]').contains('O sensor perdeu o sinal').click()
        cy.wait('@ask')
        cy.get('.ask-question').should('contain', 'O sensor perdeu o sinal')
        cy.get('.ask-answer ol li').should('have.length', 2)
        cy.get('.ask-answer').should('not.contain', 'Veja:')
        cy.get('.ask-links a').should('have.attr', 'href', 'faq.html').and('contain', 'Perguntas frequentes')
        cy.get('.ask-group').should('have.attr', 'href', 'grupo-libre').and('contain', 'Libre (1 e 2)')
        cy.get('[data-ask-helpful="1"]').click()
        cy.wait('@vote').its('request.body').should('deep.equal', { ajudou: true })
        cy.get('[data-ask-vote]').should('contain', 'Obrigado')
    })

    it('a segunda pergunta leva a anterior junto, e o X fecha o painel', function () {
        visitWithFakeTurnstile()
        skipIfOff(this)
        const bodies = []
        cy.intercept('POST', '**/api/assistente', req => {
            bodies.push(req.body)
            req.reply({ texto: 'Resposta de teste.', links: [], grupo: null, origem: 'ia', modelo: 'gemma' })
        }).as('ask')

        cy.get('[data-cy="ask-open"]').click()
        cy.get('[data-cy="ask-input"]').type('como conectar o smart ao xdrip{enter}')
        cy.wait('@ask')
        cy.get('.ask-answer').should('contain', 'Resposta de teste')
        cy.get('[data-cy="ask-input"]').type('quero usando o juggluco{enter}')
        cy.wait('@ask').then(() => {
            expect(bodies[0]).to.not.have.property('anteriores')
            expect(bodies[1].anteriores).to.deep.equal(['como conectar o smart ao xdrip'])
        })

        cy.get('[data-cy="ask-close"]').should('be.visible').click()
        cy.get('#ask-dialog').should('not.be.visible')
    })

    it('sem o assistente no ar, oferece a busca do site com a pergunta', function () {
        visitWithFakeTurnstile()
        skipIfOff(this)
        cy.intercept('POST', '**/api/assistente', { statusCode: 503, body: { error: 'indisponivel' } }).as('ask')
        cy.get('[data-cy="ask-open"]').click()
        cy.get('[data-cy="ask-input"]').type('como calibrar o sensor{enter}')
        cy.wait('@ask')
        cy.get('.ask-answer--error').should('contain', 'fora do ar')
        cy.get('[data-ask-search]').click()
        cy.get('#search-dialog').should('be.visible')
        cy.get('#global-search').should('have.value', 'como calibrar o sensor')
    })

    it('sem internet, mostra o aviso e não trava a página', function () {
        visitWithFakeTurnstile()
        skipIfOff(this)
        cy.intercept('POST', '**/api/assistente', { forceNetworkError: true }).as('ask')
        cy.get('[data-cy="ask-open"]').click()
        cy.get('[data-cy="ask-input"]').type('onde baixo o xdrip{enter}')
        cy.get('.ask-answer--error').should('contain', 'internet')
        cy.get('[data-cy="ask-send"]').should('not.be.disabled')
    })
})
