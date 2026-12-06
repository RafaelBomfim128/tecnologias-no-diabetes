const home = require('../support/elements/home.json')
const layout = require('../support/elements/layout.json')

describe('Home tests', () => {
    it('Check items on the home page', () => {
        cy.visit('/')
        cy.validateLayout(false, false)
        cy.get(home.hero_section_div).should('be.visible').highlight()
        cy.get(home.main_title_h1).should('be.visible').highlight()
        cy.get(home.main_description_p).should('be.visible').highlight()
        cy.get(home.home_search_ipt).should('be.visible').highlight()
        ;[
            ['downloads', 'downloads.html'],
            ['tutorials', 'tutoriais.html'],
            ['faq', 'faq.html'],
            ['useful_tools', 'ferramentas.html'],
            ['useful_contents', 'conteudos-uteis-categorias.html'],
            ['quiz', 'quiz.html']
        ].forEach(([key, href]) => {
            cy.get(home[`${key}_open_a`]).should('be.visible').highlight().and('have.attr', 'href', href)
            cy.get(home[`${key}_title_h5`]).should('be.visible')
            cy.get(home[`${key}_description_p`]).should('be.visible')
        })
        cy.get(home.sensor_cards_a).should('have.length.greaterThan', 1)
        cy.get(home.tool_qr_code_generator_a).should('be.visible').highlight()
        cy.get(home.tool_qr_code_generator_smart2_a).should('be.visible').highlight()
        cy.get(home.tool_nightscout_tester_a).should('be.visible').highlight()
        cy.get(home.tool_nightscout_viewer_a).should('be.visible').highlight()
        cy.get(home.tool_tndscout_a).should('be.visible').highlight()
    })

    it('Global search opens from the home and finds items without accents', () => {
        cy.visit('/')
        cy.get(home.home_search_ipt).click()
        cy.get(layout.search_dialog_div).should('be.visible')
        cy.get(layout.search_dialog_ipt).type('calibracao')
        cy.get(layout.search_results_div).find('a.row').should('have.length.greaterThan', 0)
        cy.get(layout.search_results_div).should('contain.text', 'Calibra')
        cy.get(layout.search_dialog_ipt).clear().type('xdrip')
        cy.get(layout.search_results_div).find('a.row').first().click()
        cy.url().should('include', '.html')
        cy.get(layout.search_dialog_div).should('not.be.visible')
    })
})
