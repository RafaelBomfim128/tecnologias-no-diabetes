const home = require('../support/elements/home.json')
const layout = require('../support/elements/layout.json')
const downloads = require('../support/elements/downloads.json')

describe('Downloads section', () => {
    it('validate layout of Downloads', () => {
        cy.visit('/')
        cy.get(home.downloads_open_a).click()
        cy.validateLayout()
        cy.get(downloads.hero_div).should('be.visible').highlight()
        cy.get(downloads.title_h1).should('be.visible').highlight()
        cy.get(downloads.desc_p).should('be.visible').highlight()
        cy.get(downloads.links_card_div).should('have.length.greaterThan', 0).then($cards => {
            const incomplete = [...$cards].filter(el =>
                !el.querySelector(downloads.button_download_btn) || !el.querySelector(downloads.button_copy_link_btn))
            expect(incomplete.length, 'cards sem botão').to.eq(0)
        })
        cy.get(downloads.links_card_div).first().within(() => {
            cy.get(downloads.button_download_btn).should('be.visible')
            cy.get(downloads.button_copy_link_btn).should('be.visible')
        })
    })

    it('validate Downloads against the sheet', () => {
        cy.visit('/downloads.html')
        cy.getDownloadsDataSheet().then(data => {
            cy.get(downloads.links_card_div).should('have.length', data.length).then($cards => {
                const missing = [...$cards].filter(el =>
                    !el.getAttribute('data-link') || !el.querySelector(downloads.button_download_btn)?.getAttribute('href'))
                expect(missing.length, 'apps sem link').to.eq(0)
                const $first = Cypress.$($cards[0])
                expect($first.find(downloads.card_title_h2).text().trim()).to.eq(data[0].title)
                expect($first.find(downloads.button_download_btn).attr('href')).to.eq(data[0].fullUrl)
                expect($first.attr('data-link')).to.eq(data[0].newLink)
            })
        })
    })

    it('opens the sheet with the short link and filters by platform', () => {
        cy.visit('/downloads.html')
        cy.get(downloads.links_card_div).first().then($card => {
            const shortLink = $card.attr('data-link')
            cy.wrap($card).find(downloads.button_copy_link_btn).click()
            cy.get(layout.item_sheet_div).should('be.visible')
            cy.get(layout.item_sheet_link_code).should('have.text', shortLink)
            cy.get(`${layout.item_sheet_div} [data-close]`).click()
            cy.get(layout.item_sheet_div).should('not.be.visible')
        })
        cy.get(`${downloads.filter_chip_btn}[data-filter=iphone]`).click()
        cy.get(`${downloads.links_card_div}:visible`).each($el => {
            expect($el.attr('data-filters')).to.contain('iphone')
        })
        cy.get(layout.search_bar_ipt).type('nenhum app com esse nome')
        cy.get(downloads.no_results_div).should('be.visible')
    })
})
