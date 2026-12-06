const home = require('../support/elements/home.json')
const tutorials = require('../support/elements/tutorials.json')
const formatPath = require('../../src/utils/formatPath')

describe('Tutorials section', () => {
    it('validate layout of Tutorials', () => {
        cy.visit('/')
        cy.get(home.tutorials_open_a).click()
        cy.validateLayout(true, false)
        cy.get(tutorials.hero_div).should('be.visible').highlight()
        cy.get(tutorials.title_h1).should('be.visible').highlight()
        cy.get(tutorials.desc_p).should('be.visible').highlight()
        cy.get(tutorials.start_point_a).should('be.visible').highlight()
        cy.get(tutorials.all_tutorials_a).should('be.visible').highlight()
        cy.get(tutorials.category_tiles_a).should('have.length.greaterThan', 1).then($tiles => {
            const broken = [...$tiles].filter(el =>
                !el.querySelector('img')?.getAttribute('src') || !/^item-tutorial-.+\.html$/.test(el.getAttribute('href')))
            expect(broken.length, 'categorias sem imagem ou link').to.eq(0)
        })
    })

    // Sem visitar categoria por categoria: confere a página com todos os tutoriais e uma categoria de amostra
    it('validate tutorials against the sheet', () => {
        cy.getTutorialsDataSheet().then(data => {
            const all = Object.values(data).flat()
            const uniqueLinks = new Set(all.map(item => item.shortPath))
            cy.visit('/item-tutorial-total.html')
            cy.get(tutorials.all_cards_div).should('have.length', uniqueLinks.size).then($cards => {
                const missing = [...$cards].filter(el =>
                    !el.getAttribute('data-link') || !el.querySelector(tutorials.button_access_btn)?.getAttribute('href'))
                expect(missing.length, 'tutoriais sem link').to.eq(0)
            })

            const [category, items] = Object.entries(data)[0]
            cy.visit(`/item-tutorial-${formatPath(category)}.html`)
            cy.get(tutorials.all_cards_div).should('have.length', items.length).first().then($el => {
                expect($el.find(tutorials.card_title_h3).text().trim()).to.eq(items[0].title.trim())
                expect($el.find(tutorials.button_access_btn).attr('href')).to.eq(items[0].fullUrl)
                expect($el.attr('data-link')).to.eq(items[0].newLink)
            })
        })
    })

    it('old hub pages still work', () => {
        cy.visit('/tutoriais-sensores.html')
        cy.get(tutorials.category_tiles_a).should('have.length.greaterThan', 1)
        cy.visit('/tutoriais-juggluco.html')
        cy.get(tutorials.category_tiles_a).should('have.length', 2)
        cy.visit('/item-tutorial-anytime.html')
        cy.get(tutorials.all_cards_div).should('have.length.greaterThan', 0)
    })
})
