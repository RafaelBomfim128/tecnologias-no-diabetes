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

// Abre o painel e espera a confirmação automática (sem passe, o cartão aparece e fecha sozinho)
function openAssistant() {
    cy.get('[data-cy="ask-open"]').should('be.visible').click()
    cy.get('#ask-dialog').should('be.visible')
    cy.get('[data-cy="ask-verify"]').should('not.be.visible')
    cy.get('[data-cy="ask-input"]').should('not.be.disabled')
}

describe('Assistente com IA', function () {
    it('responde com o texto, o botão da página e o grupo', function () {
        visitWithFakeTurnstile()
        skipIfOff(this)
        cy.intercept('POST', '**/api/assistente', req => {
            const { conversa, ...resto } = req.body
            expect(resto).to.deep.equal({ pergunta: 'O sensor perdeu o sinal', token: 'token-de-teste' })
            expect(conversa).to.match(/^[0-9a-f-]{36}$/)
            req.reply({
                texto: `1. Ligue o Bluetooth.\n2. Deixe o celular perto.\n\nVeja: ${SITE}faq.html`,
                links: [{ titulo: 'Perguntas frequentes', url: `${SITE}faq.html` }],
                grupo: { titulo: 'Libre (1 e 2)', url: `${SITE}grupo-libre` },
                origem: 'ia',
                modelo: 'gemma',
                registro: '0b6c1e2a-1111-4222-8333-944455556666'
            })
        }).as('ask')
        cy.intercept('POST', '**/api/assistente/feedback', { ok: true }).as('vote')

        openAssistant()
        cy.get('[data-ask-example]').contains('O sensor perdeu o sinal').click()
        cy.wait('@ask')
        cy.get('.ask-question').should('contain', 'O sensor perdeu o sinal')
        cy.get('.ask-answer ol li').should('have.length', 2)
        cy.get('.ask-answer').should('not.contain', 'Veja:')
        cy.get('.ask-links a').should('have.attr', 'href', 'faq.html').and('contain', 'Perguntas frequentes')
        cy.get('.ask-group').should('have.attr', 'href', 'grupo-libre').and('contain', 'Libre (1 e 2)')
        cy.get('[data-ask-helpful="1"]').click()
        cy.wait('@vote').its('request.body').should('deep.equal', { ajudou: true, registro: '0b6c1e2a-1111-4222-8333-944455556666' })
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

        openAssistant()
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

    it('sem passe, a confirmação aparece já ao abrir, no meio, com o formulário travado até confirmar', function () {
        visitWithFakeTurnstile('/', { manual: true })
        skipIfOff(this)
        cy.intercept('POST', '**/api/assistente', { texto: 'Resposta de teste.', links: [], grupo: null, origem: 'ia', modelo: 'gemma' }).as('ask')

        cy.get('[data-cy="ask-open"]').click()
        cy.get('[data-cy="ask-verify"]').should('be.visible').and('contain', 'Confirmando que você é uma pessoa')
        cy.get('[data-cy="ask-input"]').should('be.disabled')
        cy.get('[data-cy="ask-send"]').should('be.disabled')
        cy.get('[data-ask-example]').first().should('be.disabled')
        cy.wait(2000) // a Cloudflare pediu o toque: o cartão continua na frente esperando
        cy.get('[data-cy="ask-verify"]').should('be.visible')

        // A pessoa toca: o cartão fecha e o campo fica pronto para digitar
        cy.window().then(win => win.__turnstileOptions.callback('token-tocado'))
        cy.get('[data-cy="ask-verify"]').should('not.be.visible')
        cy.get('[data-cy="ask-input"]').should('not.be.disabled').and('have.focus')
        cy.get('[data-cy="ask-input"]').type('como calibrar o sensor{enter}')
        cy.wait('@ask').its('request.body.token').should('equal', 'token-tocado')
        cy.get('.ask-answer').should('contain', 'Resposta de teste')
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
        openAssistant()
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
        cy.get('[data-cy="ask-verify"]').should('not.be.visible')
        cy.window().its('__turnstileChecks').should('equal', 0)
        cy.get('[data-cy="ask-input"]').type('como calibrar o sensor{enter}')
        cy.get('.ask-answer').should('contain', 'Resposta de teste')
        cy.wrap(bodies).should('have.length', 2).then(() => {
            expect(bodies[0].passe).to.equal('passe-velho')
            expect(bodies[1].token).to.equal('token-de-teste')
        })
        cy.window().then(win => expect(win.sessionStorage.getItem('tnd-assistente-passe')).to.equal(null))
        // Depois da confirmação, o cartão some e dá para continuar a conversa
        cy.get('[data-cy="ask-verify"]').should('not.be.visible')
        cy.get('[data-cy="ask-input"]').should('not.be.disabled')
    })

    it('passe vence no meio da conversa: confirma de novo, o cartão some e a resposta chega', function () {
        // O passe vale mais 3 s além da margem de 1 minuto que o site deixa de folga
        visitWithFakeTurnstile('/', { manual: true, pass: { valor: 'passe-curto', expiraEm: Date.now() + 63000 } })
        skipIfOff(this)
        const bodies = []
        cy.intercept('POST', '**/api/assistente', req => {
            bodies.push(req.body)
            req.reply({ texto: `Resposta ${bodies.length}.`, links: [], grupo: null, origem: 'ia', modelo: 'gemma' })
        }).as('ask')
        cy.get('[data-cy="ask-open"]').click()
        cy.get('[data-cy="ask-input"]').should('not.be.disabled').type('como calibrar o sensor{enter}')
        cy.get('.ask-answer').last().should('contain', 'Resposta 1.')
        cy.wait(3500) // o passe venceu

        cy.get('[data-cy="ask-input"]').type('e no juggluco?{enter}')
        cy.get('[data-cy="ask-verify"]').should('be.visible')
        // A pessoa toca na caixinha: a pergunta que esperava usa o token na hora, e o cartão precisa fechar assim mesmo
        cy.window().then(win => win.__turnstileOptions.callback('token-novo'))
        cy.get('.ask-answer').last().should('contain', 'Resposta 2.')
        cy.get('[data-cy="ask-verify"]').should('not.be.visible')
        cy.get('[data-cy="ask-input"]').should('not.be.disabled')
        cy.wrap(bodies).should('have.length', 2).then(() => {
            expect(bodies[0].passe).to.equal('passe-curto')
            expect(bodies[1].token).to.equal('token-novo')
        })
    })

    it('sem o assistente no ar, oferece a busca do site com a pergunta', function () {
        visitWithFakeTurnstile()
        skipIfOff(this)
        cy.intercept('POST', '**/api/assistente', { statusCode: 503, body: { error: 'indisponivel' } }).as('ask')
        openAssistant()
        cy.get('[data-cy="ask-input"]').type('como calibrar o sensor{enter}')
        cy.wait('@ask')
        cy.get('.ask-answer--error').should('contain', 'fora do ar')
        cy.get('[data-ask-search]').click()
        cy.get('#search-dialog').should('be.visible')
        cy.get('#global-search').should('have.value', 'como calibrar o sensor')
    })

    it('pergunta de volta: só o texto; a resposta vai com a pergunta anterior', function () {
        visitWithFakeTurnstile()
        skipIfOff(this)
        const bodies = []
        cy.intercept('POST', '**/api/assistente', req => {
            bodies.push(req.body)
            if (bodies.length === 1) {
                req.reply({ texto: 'Onde aparece esse erro 502? Por exemplo: no Nightscout ou no app do sensor.', links: [], grupo: null, origem: 'fixa', categoria: 'pedir_contexto', pedeContexto: true, registro: '0b6c1e2a-1111-4222-8333-944455556666' })
            } else {
                req.reply({ texto: 'Resposta de teste.', links: [], grupo: { titulo: 'Libre (1 e 2)', url: `${SITE}grupo-libre` }, origem: 'ia', modelo: 'gemma' })
            }
        }).as('ask')
        openAssistant()
        cy.get('[data-cy="ask-input"]').type('Esse erro 502 refere a que?{enter}')
        cy.wait('@ask')
        cy.get('.ask-answer').last().should('contain', 'Onde aparece esse erro 502?')
            .and('not.contain', 'Isso ajudou?')
            .find('.ask-group, .ask-links').should('not.exist')
        cy.get('[data-cy="ask-input"]').should('have.attr', 'placeholder', 'Responda aqui…')
        cy.get('[data-cy="ask-input"]').type('no nightscout{enter}')
        cy.wait('@ask').then(() => expect(bodies[1].anteriores).to.deep.equal(['Esse erro 502 refere a que?']))
        cy.get('.ask-answer').last().should('contain', 'Isso ajudou?').find('.ask-group').should('exist')
        cy.get('[data-cy="ask-input"]').should('not.have.attr', 'placeholder', 'Responda aqui…')
    })

    it('opções da pergunta de volta viram botões; tocar ou escrever "1" responde, com a última resposta junto', function () {
        visitWithFakeTurnstile()
        skipIfOff(this)
        const PERGUNTA = 'Esse erro aparece no:\n1. App oficial\n2. xDrip\n3. Juggluco'
        const bodies = []
        cy.intercept('POST', '**/api/assistente', req => {
            bodies.push(req.body)
            // O backend de verdade manda o passe junto com a primeira resposta
            const passe = bodies.length === 1 ? { passe: { valor: 'passe-de-teste', expiraEm: Date.now() + 30 * 60000 } } : {}
            if (bodies.length === 1 || bodies.length === 3) {
                req.reply({ texto: PERGUNTA, links: [], grupo: null, origem: 'ia', modelo: 'gemma', categoria: 'pedir_contexto', pedeContexto: true, ...passe })
            } else {
                req.reply({ texto: 'Resposta de teste.', links: [], grupo: null, origem: 'ia', modelo: 'gemma' })
            }
        }).as('ask')
        openAssistant()
        cy.get('[data-cy="ask-input"]').type('deu erro no smart{enter}')
        cy.wait('@ask')
        cy.get('[data-cy="ask-options"] [data-ask-option]').should('have.length', 3).first().should('have.text', 'App oficial')
        cy.get('.ask-answer').last().find('ol').should('not.exist')
        cy.get('[data-ask-option]').contains('xDrip').click()
        cy.wait('@ask').then(() => {
            expect(bodies[1].pergunta).to.equal('xDrip')
            expect(bodies[1].anteriores).to.deep.equal(['deu erro no smart'])
            expect(bodies[1].ultimaResposta).to.deep.equal({ texto: PERGUNTA, pedeContexto: true })
        })
        cy.get('[data-cy="ask-options"]').should('not.exist')
        cy.get('.ask-question').last().should('contain', 'xDrip')

        // Escrever só "1" também vale (antes o campo pedia 3 letras)
        cy.get('[data-cy="ask-input"]').type('deu erro de novo{enter}')
        cy.wait('@ask')
        cy.get('[data-cy="ask-input"]').type('1{enter}')
        cy.wait('@ask').then(() => {
            expect(bodies[3].pergunta).to.equal('1')
            expect(bodies[3].anteriores).to.deep.equal(['deu erro no smart', 'xDrip', 'deu erro de novo'])
            expect(bodies[3].ultimaResposta.pedeContexto).to.equal(true)
            // A mesma conversa: o mesmo número em todas as perguntas
            expect(bodies[0].conversa).to.match(/^[0-9a-f-]{36}$/)
            expect(new Set(bodies.map(b => b.conversa)).size).to.equal(1)
        })
        cy.get('.ask-answer').last().should('contain', 'Resposta de teste')
    })

    it('site sem a resposta: "Ver uma resposta geral" pede a mesma pergunta sem o site e mostra o aviso', function () {
        visitWithFakeTurnstile()
        skipIfOff(this)
        const bodies = []
        cy.intercept('POST', '**/api/assistente', req => {
            bodies.push(req.body)
            if (bodies.length === 1) {
                req.reply({ texto: 'Não encontrei isso no site.', links: [], grupo: { titulo: 'Tecnologias no Diabetes 2', url: `${SITE}grupo-geral` }, origem: 'ia', modelo: 'gemma', podeGeral: true })
            } else {
                req.reply({ texto: 'O erro 500 costuma ser um problema no servidor do Nightscout.', links: [], grupo: { titulo: 'Tecnologias no Diabetes 2', url: `${SITE}grupo-geral` }, origem: 'ia', modelo: 'gemma', categoria: 'conhecimento_geral', geral: true, registro: '0b6c1e2a-1111-4222-8333-944455556666' })
            }
        }).as('ask')
        openAssistant()
        cy.get('[data-cy="ask-input"]').type('o que pode ser erro 500 no nightscout{enter}')
        cy.wait('@ask')
        cy.get('[data-cy="ask-general"]').should('be.visible').and('contain', 'Ver uma resposta geral').click()
        cy.wait('@ask').then(() => {
            expect(bodies[1].pergunta).to.equal('o que pode ser erro 500 no nightscout')
            expect(bodies[1].geral).to.equal(true)
            expect(bodies[1]).to.not.have.property('anteriores')
        })
        cy.get('[data-cy="ask-general"]').should('not.exist')
        cy.get('.ask-question').should('have.length', 1)
        cy.get('.ask-answer--general').should('contain', 'Resposta geral, fora do site')
            .and('contain', 'servidor do Nightscout')
            .and('contain', 'Isso ajudou?')
            .find('.ask-group').should('exist')
        cy.get('.ask-answer--general [data-cy="ask-general"]').should('not.exist')
    })

    it('sem internet, mostra o aviso e não trava a página', function () {
        visitWithFakeTurnstile()
        skipIfOff(this)
        cy.intercept('POST', '**/api/assistente', { forceNetworkError: true }).as('ask')
        openAssistant()
        cy.get('[data-cy="ask-input"]').type('onde baixo o xdrip{enter}')
        cy.get('.ask-answer--error').should('contain', 'internet')
        cy.get('[data-cy="ask-send"]').should('not.be.disabled')
    })
})
