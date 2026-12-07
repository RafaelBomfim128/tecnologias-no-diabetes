// Assistente com IA ("Pergunte ao TnD"). Só roda quando o site foi montado com o assistente ligado
// (src/config/assistente.json com "ativo": true, ou ASSISTENTE_ATIVO=1 no build). A API e o Turnstile são simulados.
const SITE = 'https://tecnologiasnodiabetes.com.br/'

// manual: a "Cloudflare" de mentira não aprova sozinha; o teste chama win.__turnstileOptions (como o toque da pessoa)
function visitWithFakeTurnstile(path = '/', { pass, manual = false } = {}) {
    cy.visit(path, {
        onBeforeLoad(win) {
            win.sessionStorage.clear()
            if (pass) win.sessionStorage.setItem('tnd-assistente-passe', JSON.stringify(pass))
            let options = null
            win.__turnstileChecks = 0
            const check = () => {
                win.__turnstileChecks += 1
                if (!manual) setTimeout(() => options.callback('token-de-teste'), 10)
            }
            win.turnstile = {
                render(el, opts) { options = opts; win.__turnstileOptions = opts; check(); return 'w1' },
                reset() { check() },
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

    it('a segunda pergunta leva a anterior e usa o passe (sem novo "não sou um robô"); o X fecha o painel', function () {
        visitWithFakeTurnstile()
        skipIfOff(this)
        const bodies = []
        cy.intercept('POST', '**/api/assistente', req => {
            bodies.push(req.body)
            const passe = bodies.length === 1 ? { passe: { valor: 'passe-de-teste', expiraEm: Date.now() + 30 * 60000 } } : {}
            req.reply({ texto: 'Resposta de teste.', links: [], grupo: null, origem: 'ia', modelo: 'gemma', ...passe })
        }).as('ask')

        cy.get('[data-cy="ask-open"]').click()
        cy.get('[data-cy="ask-input"]').type('como conectar o smart ao xdrip{enter}')
        cy.wait('@ask')
        cy.get('.ask-answer').should('contain', 'Resposta de teste')
        cy.get('[data-cy="ask-input"]').type('quero usando o juggluco{enter}')
        cy.wait('@ask').then(() => {
            expect(bodies[0]).to.not.have.property('anteriores')
            expect(bodies[0].token).to.equal('token-de-teste')
            expect(bodies[1].anteriores).to.deep.equal(['como conectar o smart ao xdrip'])
            expect(bodies[1].passe).to.equal('passe-de-teste')
            expect(bodies[1]).to.not.have.property('token')
        })
        cy.window().its('__turnstileChecks').should('equal', 1)

        cy.get('[data-cy="ask-close"]').should('be.visible').click()
        cy.get('#ask-dialog').should('not.be.visible')
    })

    it('pergunta enviada antes do "não sou um robô" espera o toque, com o cartão no meio e o formulário travado', function () {
        visitWithFakeTurnstile('/', { manual: true })
        skipIfOff(this)
        const bodies = []
        cy.intercept('POST', '**/api/assistente', req => {
            bodies.push(req.body)
            req.reply({ texto: 'Resposta de teste.', links: [], grupo: null, origem: 'ia', modelo: 'gemma' })
        }).as('ask')

        cy.get('[data-cy="ask-open"]').click()
        cy.get('[data-cy="ask-verify"]').should('not.be.visible')
        cy.get('[data-cy="ask-input"]').type('Olá, como calibrar o sensor?{enter}')
        cy.get('.ask-answer').should('contain', 'Procurando no site')

        // A Cloudflare pede o toque: o cartão aparece e o formulário trava
        cy.window().then(win => win.__turnstileOptions['before-interactive-callback']())
        cy.get('[data-cy="ask-verify"]').should('be.visible').and('contain', 'Confirme que você é uma pessoa')
        cy.get('[data-cy="ask-input"]').should('be.disabled')
        cy.get('[data-cy="ask-send"]').should('be.disabled')
        cy.get('.ask-answer').should('contain', 'Confirme que você é uma pessoa')
        cy.wait(16000) // mais do que a espera antiga (15 s): a pergunta não pode ter sido mandada sem a confirmação
        cy.wrap(bodies).should('have.length', 0)

        // A pessoa toca: a pergunta segue sozinha com o token
        cy.window().then(win => {
            win.__turnstileOptions['after-interactive-callback']()
            win.__turnstileOptions.callback('token-tocado')
        })
        cy.wait('@ask').its('request.body.token').should('equal', 'token-tocado')
        cy.get('[data-cy="ask-verify"]').should('not.be.visible')
        cy.get('.ask-answer').should('contain', 'Resposta de teste')
        cy.get('[data-cy="ask-input"]').should('not.be.disabled')
    })

    it('"Tentar de novo" manda a mesma pergunta sem digitar de novo', function () {
        visitWithFakeTurnstile()
        skipIfOff(this)
        let calls = 0
        cy.intercept('POST', '**/api/assistente', req => {
            calls += 1
            if (calls === 1) req.reply({ statusCode: 403, body: { error: 'verificacao', motivo: 'reprovado' } })
            else req.reply({ texto: 'Resposta de teste.', links: [], grupo: null, origem: 'ia', modelo: 'gemma' })
        }).as('ask')
        cy.get('[data-cy="ask-open"]').click()
        cy.get('[data-cy="ask-input"]').type('como calibrar o sensor{enter}')
        cy.get('[data-cy="ask-retry"]').should('be.visible').click()
        cy.get('.ask-answer').should('contain', 'Resposta de teste')
        cy.get('.ask-question').should('have.length', 1).and('contain', 'como calibrar o sensor')
        cy.get('.ask-answer--error').should('not.exist')
    })

    it('passe recusado: volta ao "não sou um robô" uma vez e responde', function () {
        visitWithFakeTurnstile('/', { pass: { valor: 'passe-velho', expiraEm: Date.now() + 20 * 60000 } })
        skipIfOff(this)
        const bodies = []
        cy.intercept('POST', '**/api/assistente', req => {
            bodies.push(req.body)
            if (req.body.passe) req.reply({ statusCode: 403, body: { error: 'verificacao', motivo: 'sem_token' } })
            else req.reply({ texto: 'Resposta de teste.', links: [], grupo: null, origem: 'ia', modelo: 'gemma' })
        }).as('ask')
        cy.get('[data-cy="ask-open"]').click()
        cy.get('[data-cy="ask-input"]').type('como calibrar o sensor{enter}')
        cy.get('.ask-answer').should('contain', 'Resposta de teste')
        cy.wrap(bodies).should('have.length', 2).then(() => {
            expect(bodies[0].passe).to.equal('passe-velho')
            expect(bodies[1].token).to.equal('token-de-teste')
        })
        cy.window().then(win => expect(win.sessionStorage.getItem('tnd-assistente-passe')).to.equal(null))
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
