const layout = require('../support/elements/layout.json')
const downloadsFormatter = require('../../src/formatters/downloadsFormatter')
const tutorialsFormatter = require('../../src/formatters/tutorialsFormatter')
const faqFormatter = require('../../src/formatters/faqFormatter')
const { enrichDownloads } = require('../../src/services/catalog')
const { applySheetCategories } = require('../../src/services/sheetCategories')

require('cypress-delete-downloads-folder').addCustomCommand();

Cypress.Commands.add('highlight', { prevSubject: 'element' }, $el => {
    $el[0].scrollIntoView()
    $el.css('border', '2px solid yellow')
    return $el
})

Cypress.Commands.add('highlightBlue', { prevSubject: 'element' }, $el => {
    $el[0].scrollIntoView()
    $el.css('border', '2px solid blue')
    return $el
})

Cypress.Commands.add('validateLayout', (returnBtn = true, searchBar = true) => {
    cy.get(layout.notification_icon_img).should('be.visible').highlight()
    cy.get(layout.search_open_btn).should('be.visible').highlight()
    cy.get(layout.menu_btn).should('be.visible').highlight()
    if (returnBtn) cy.get(layout.breadcrumb_nav).first().should('be.visible').highlight()
    if (searchBar) cy.get(layout.search_bar_ipt).should('be.visible').highlight()
    cy.get(layout.view_counter_div).scrollIntoView().should('be.visible').highlight()
    cy.get(layout.share_section_div).should('be.visible').highlight()
    cy.get(layout.footer_p).should('be.visible').highlight()
})

// Mesmo caminho do build (src/main.js): aplica a aba Categorias e lê a coluna F (categorias)
Cypress.Commands.add('getDownloadsDataSheet', () => {
    cy.task('getSheetData', 'Categorias!A:G').then(categoryRows => {
        applySheetCategories(categoryRows)
        cy.task('getSheetData', 'Downloads!A:F').then(result => {
            return enrichDownloads(downloadsFormatter(result))
        })
    })
})

Cypress.Commands.add('getTutorialsDataSheet', () => {
    cy.task('getSheetData', 'Tutoriais!A:E').then(result => {
        return tutorialsFormatter(result)
    })
})

Cypress.Commands.add('getFaqDataSheet', () => {
    cy.task('getSheetData', 'FAQ!A:L').then(result => {
        return faqFormatter(result)
    })
})

Cypress.Commands.add('readDirectory', (folderPath, extension = null) => {
    cy.task('readDirectory', { folderPath: folderPath, extension: extension} )
})