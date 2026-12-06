const home = require('../support/elements/home.json')
const tools = require('../support/elements/usefulTools.json')
const toolsConfig = require('../../src/config/tools.json')

// Data local no formato do <input type="date">
function isoDate(date) {
    const pad = n => String(n).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function daysAgo(n) {
    const d = new Date()
    d.setDate(d.getDate() - n)
    return isoDate(d)
}

describe('Useful Tools section', () => {
    it('validate layout of Useful Tools', () => {
        cy.visit('/')
        cy.get(home.useful_tools_open_a).click()
        cy.location('pathname').should('include', '/ferramentas.html')
        cy.validateLayout(true, false)
        cy.get(tools.hero_div).should('be.visible').highlight()
        cy.get(tools.title_h1).should('have.text', 'Ferramentas').highlight()
        cy.get(tools.desc_p).should('be.visible').highlight()
        cy.get(tools.count_p).should('contain.text', `${toolsConfig.length} ferramentas`)
        cy.get(tools.tool_row_a).should('have.length', toolsConfig.length)

        toolsConfig.forEach(tool => {
            cy.get(`#tool-${tool.id}`)
                .should('be.visible')
                .and('have.attr', 'href', tool.url)
                .highlight()
                .within(() => {
                    cy.get(tools.tool_title_span).should('have.text', tool.title)
                    cy.get(tools.tool_desc_span).invoke('text').then(desc => expect(desc.trim()).to.eq(tool.description))
                })
            cy.get(`#tool-${tool.id}`).parents(tools.group_section).should('have.id', `grupo-${tool.group || 'outros'}`)
            if (tool.external) cy.get(`#tool-${tool.id}`).should('have.attr', 'target', '_blank')
        })
    })

    it('generates the Sibionics QR Code for Juggluco', () => {
        cy.visit('/ferramentas.html')
        cy.get('#tool-qr-sibionics').click()
        cy.location('pathname').should('include', '/gerador-qr-code-juggluco-sibionics.html')
        cy.get(tools.title_h1).should('have.text', 'QR Code do Sibionics')
        cy.get(tools.qr_svg).should('not.exist')
        cy.get(tools.qr_actions_div).should('not.be.visible')

        cy.get('#qrInput1').type('12')
        cy.get('#qrInput1-count').should('have.text', 'Completo')
        cy.get(tools.qr_missing_p).should('be.visible').and('have.text', 'Faltam 18 caracteres')
        cy.get('#qrInput2').should('be.focused').type('123456789012345678')
        cy.get('#qrInput2-count').should('have.text', 'Completo')

        cy.get(tools.qr_svg).should('be.visible').highlight()
        cy.get(tools.qr_missing_p).should('not.be.visible')
        cy.get(tools.qr_text_p).should('contain.text', '(12) 1234 5678 9012 3456 78')
        cy.get(tools.qr_actions_div).should('be.visible')
        cy.window().its('TNDQrPayload').then(payload => {
            expect(payload.build('sibionics', ['12', '123456789012345678']))
                .to.eq('00106972831641803112412201130122010LT8J381085F012123456789012345678')
        })
    })

    it('splits the whole Sibionics number pasted in the first field', () => {
        cy.visit('/gerador-qr-code-juggluco-sibionics.html')
        cy.get('#qrInput1').invoke('val', '(12) 1234 5678 9012 3456 78').trigger('input')
        cy.get('#qrInput1').should('have.value', '12')
        cy.get('#qrInput2').should('have.value', '123456789012345678')
        cy.get(tools.qr_svg).should('be.visible')
    })

    it('generates the Smart 2.0 QR Code for Juggluco', () => {
        cy.visit('/ferramentas.html')
        cy.get('#tool-qr-smart2').click()
        cy.location('pathname').should('include', '/gerador-qr-code-juggluco-smart2.html')
        cy.get(tools.title_h1).should('have.text', 'QR Code do Smart 2.0')
        cy.get(tools.qr_svg).should('not.exist')

        cy.get('#qrInput').type('ab12-cd34 ef')
        cy.get('#qrInput').should('have.value', 'AB12CD34EF')
        cy.get('#qrInput-count').should('have.text', 'Completo')
        cy.get(tools.qr_svg).should('be.visible').highlight()
        cy.get(tools.qr_text_p).should('contain.text', 'AB12 CD34 EF')
        cy.window().its('TNDQrPayload').then(payload => {
            expect(payload.build('smart2', ['AB12CD34EF']))
                .to.eq('00106958590310112112511171727031610QF25K065' + String.fromCharCode(29) + '21AB12CD34EF')
        })
    })

    it('validates required fields in the Nightscout tester without making a request', () => {
        cy.intercept('**/api/v1/**').as('nightscoutApi')
        cy.visit('/ferramentas.html')
        cy.get('#tool-testador-nightscout').click()
        cy.location('pathname').should('include', '/testador-nightscout.html')

        cy.get(tools.ns_secret_ipt).should('have.attr', 'type', 'password')
        cy.get(tools.ns_toggle_secret_btn).click()
        cy.get(tools.ns_secret_ipt).should('have.attr', 'type', 'text')
        cy.get(tools.ns_toggle_secret_btn).click()
        cy.get(tools.ns_secret_ipt).should('have.attr', 'type', 'password')

        cy.get(tools.ns_submit_btn).click()
        cy.get(tools.ns_url_error_p).should('be.visible').highlight()
        cy.get(tools.ns_url_ipt).should('be.focused').type('meunightscout.fly.dev')
        cy.get(tools.ns_url_error_p).should('not.be.visible')

        cy.get(tools.ns_submit_btn).click()
        cy.get(tools.ns_secret_error_p).should('be.visible').highlight()
        cy.get(tools.ns_result_section).should('not.be.visible')
        cy.get(tools.ns_privacy_details).should('exist')
        cy.get('@nightscoutApi.all').should('have.length', 0)
    })

    it('validates required fields in the Nightscout viewer without making a request', () => {
        cy.intercept('**/api/v1/**').as('nightscoutApi')
        cy.visit('/ferramentas.html')
        cy.get('#tool-glicemias-tabela').click()
        cy.location('pathname').should('include', '/visualizador-glicemias-nightscout.html')

        cy.get(tools.ns_range_chip_btn).should('have.length', 3)
        cy.get('[data-range=1]').click()
        cy.get(tools.ns_date_start_ipt).should('have.value', daysAgo(1))
        cy.get(tools.ns_date_end_ipt).should('have.value', daysAgo(1))
        cy.get('[data-range=3]').click()
        cy.get(tools.ns_date_start_ipt).should('have.value', daysAgo(2))
        cy.get(tools.ns_date_end_ipt).should('have.value', daysAgo(0))

        cy.get(tools.ns_secret_ipt).should('have.attr', 'type', 'password')
        cy.get(tools.ns_submit_btn).click()
        cy.get(tools.ns_url_error_p).should('be.visible').highlight()
        cy.get(tools.ns_result_section).should('not.be.visible')
        cy.get('@nightscoutApi.all').should('have.length', 0)
    })

    it('builds the warranty message and opens the Sibionics WhatsApp', () => {
        cy.visit('/ferramentas.html')
        cy.get('#tool-garantia').click()
        cy.location('pathname').should('include', '/assistente-garantia.html')
        cy.get(tools.title_h1).should('have.text', 'Pedir troca em garantia')
        cy.window().then(win => win.localStorage.removeItem('garantiaRascunho'))

        cy.get(tools.gar_submit_btn).click()
        cy.get(tools.gar_sensor_error_p).should('be.visible').highlight()
        cy.get(tools.gar_result_section).should('not.be.visible')

        cy.get('input[name=sensor][value="Sibionics"]').check({ force: true })
        cy.get(tools.gar_sensor_error_p).should('not.be.visible')
        cy.get(tools.gar_error_row_div).should('not.be.visible')
        cy.get('input[name=problem][value=erro]').check({ force: true })
        cy.get(tools.gar_error_row_div).should('be.visible')
        cy.get('#errorText').type('Erro do dispositivo')
        cy.get('#lot').type('L2405A')
        cy.get('#expiry').type('2027-05-31')
        cy.get('input[name=evidence][value=caixa]').check({ force: true })
        cy.get(tools.gar_submit_btn).click()

        cy.get(tools.gar_result_section).should('be.visible').highlight()
        cy.get(tools.gar_message_txt).invoke('val').then(text => {
            expect(text).to.contain('troca em garantia de um sensor Sibionics.')
            expect(text).to.contain('Mensagem que apareceu: "Erro do dispositivo"')
            expect(text).to.contain('- Lote: L2405A')
            expect(text).to.contain('- Validade: 31/05/2027')
            expect(text).to.contain('Posso enviar: foto da caixa, com lote e validade.')
        })
        cy.get(tools.gar_actions_div).find('a').first()
            .should('have.attr', 'href').and('match', /^https:\/\/wa\.me\/553123916280\?text=Ol%C3%A1!/)
        cy.get(tools.gar_actions_div).find('a[href="tel:08005900107"]').should('exist')
        cy.get(tools.gar_hours_p).should('contain.text', 'feriados')

        cy.get(tools.gar_message_txt).clear().type('Texto editado')
        cy.get(tools.gar_actions_div).find('a').first().should('have.attr', 'href', 'https://wa.me/553123916280?text=Texto%20editado')

        cy.reload()
        cy.get('#lot').should('have.value', 'L2405A')
        cy.get('input[name=sensor][value="Sibionics"]').should('be.checked')
        cy.get(tools.gar_error_row_div).should('be.visible')
    })

    it('uses phone or e-mail when the manufacturer has no WhatsApp and clears the draft', () => {
        cy.visit('/assistente-garantia.html?sensor=Libre')
        cy.get('input[name=sensor][value="Libre"]').should('be.checked')
        cy.get(tools.gar_submit_btn).click()
        cy.get(tools.gar_actions_div).find('a').first().should('have.attr', 'href', 'tel:08007030128')
        cy.get(tools.gar_actions_div).find('a[href^="https://wa.me"]').should('not.exist')

        cy.get('input[name=sensor][value="Anytime (Yuwell)"]').check({ force: true })
        cy.get(tools.gar_submit_btn).click()
        cy.get(tools.gar_actions_div).find('a').first()
            .should('have.attr', 'href').and('match', /^mailto:sac@yuwellbrasil\.com\?subject=Troca%20em%20garantia/)
        cy.get(tools.gar_hours_p).should('not.be.visible')

        cy.get(tools.gar_clear_btn).click()
        cy.get(tools.gar_result_section).should('not.be.visible')
        cy.get('input[name=sensor]:checked').should('not.exist')
        cy.window().then(win => expect(win.localStorage.getItem('garantiaRascunho')).to.eq(null))
    })
})
