const home = require('../support/elements/home.json')
const usefulContents = require('../support/elements/usefulContents.json')
const labels = require('../../src/config/labels.json')
const materials = require('../../src/config/materials.json')
const formatPath = require('../../src/utils/formatPath')

// Nome do arquivo sem pasta e sem extensão (o href pode vir com %20 etc.)
function baseName(path) {
    return decodeURIComponent(path.split('/').pop()).replace(/\.[^/.]+$/, '')
}

const categories = labels.usefulContents.filter(item => item.category !== 'Ver tudo')

// Título exibido: o do crédito (src/config/materials.json) ou o nome do arquivo
function expectedTitle(category, file) {
    const credit = materials.credits[`${category}/${file}`]
    return credit && credit.title ? credit.title : baseName(file)
}

// Materiais que só têm link para o site oficial (sem arquivo aqui)
const linksOf = category => materials.links.filter(link => link.category === category)

// Categorias = pastas de public/pdfs + categorias que só têm links
const withLinkCategories = folders => [...new Set(folders.concat(materials.links.map(link => link.category)))]

describe('Useful Contents section', () => {
    it('validate layout of Useful Contents', () => {
        cy.visit('/')
        cy.get(home.useful_contents_open_a).click()
        cy.location('pathname').should('include', '/conteudos-uteis-categorias.html')
        cy.validateLayout(true, false)
        cy.get(usefulContents.hero_div).should('be.visible').highlight()
        cy.get(usefulContents.title_h1).should('have.text', 'Materiais educativos').highlight()
        cy.get(usefulContents.desc_p).should('be.visible').highlight()

        cy.readDirectory('public/pdfs').then(found => {
            const folders = withLinkCategories(found)
            cy.get(usefulContents.category_tile_a).should('have.length', folders.length)
            categories.filter(item => folders.includes(item.category)).forEach(item => {
                cy.contains(usefulContents.category_tile_name_span, item.category)
                    .parents(usefulContents.category_tile_a)
                    .should('be.visible')
                    .and('have.attr', 'href', `${formatPath(item.category)}.html`)
                    .highlight()
                    .find('img')
                    .should('have.attr', 'src', item.image)
            })
        })

        cy.get(usefulContents.open_all_a).should('be.visible').and('have.attr', 'href', 'conteudos-uteis-total.html')
        cy.get(usefulContents.disclaimer_text_p).should('be.visible').highlight()
    })

    it('validate contents of Useful Contents', () => {
        let totalFiles = 0

        cy.readDirectory('public/pdfs').then(folders => {
            folders.forEach((category, index) => {
                cy.readDirectory(`public/pdfs/${category}`).then(files => {
                    totalFiles += files.length
                    if (index > 0) return // só a primeira categoria é aberta; o total confere as outras
                    const links = linksOf(category)
                    const expected = files.map(file => expectedTitle(category, file)).concat(links.map(link => link.title)).sort()

                    cy.visit('/conteudos-uteis-categorias.html')
                    cy.contains(usefulContents.category_tile_name_span, category).click()
                    cy.get(usefulContents.item_title_h1).should('have.text', category).highlight()
                    cy.get(usefulContents.all_items_div).should('have.length', files.length + links.length)

                    cy.get(usefulContents.item_title_h3).then($titles => {
                        expect([...$titles].map(el => el.textContent.trim()).sort()).to.deep.eq(expected)
                    })
                    // Baixar só existe para os arquivos hospedados aqui
                    cy.get(usefulContents.download_button_a).then($links => {
                        expect([...$links].map(el => baseName(el.getAttribute('href'))).sort()).to.deep.eq(files.map(baseName).sort())
                        expect([...$links].every(el => el.hasAttribute('download'))).to.eq(true)
                    })
                    cy.get(usefulContents.all_items_div).each($card => {
                        const href = $card.find(usefulContents.open_button_a).attr('href')
                        expect($card.find(usefulContents.item_thumb_a).attr('href')).to.eq(href)
                        expect($card.find(`${usefulContents.item_thumb_a} img`).attr('src')).to.not.be.empty
                        const download = $card.find(usefulContents.download_button_a)
                        if (download.length) expect(download.attr('href')).to.eq(href)
                        else expect(links.map(link => link.url)).to.include(href)
                    })
                })
            })
        }).then(() => {
            cy.visit('/conteudos-uteis-categorias.html')
            cy.get(usefulContents.open_all_a).click()
            cy.location('pathname').should('include', '/conteudos-uteis-total.html')
            cy.get(usefulContents.all_items_div).should(items => expect(items).to.have.length(totalFiles + materials.links.length))
        })
    })

    it('shows source and license on credited materials', () => {
        const [file, credit] = Object.entries(materials.credits).find(([path, c]) => c.licenseUrl && path.startsWith('Educação em Diabetes/'))
        cy.readDirectory('public/pdfs/Educação em Diabetes').then(files => {
            if (!files.includes(file.split('/').pop())) return // crédito ainda esperando o PDF
            cy.visit(`/${formatPath('Educação em Diabetes')}.html`)
            cy.contains(usefulContents.item_title_h3, expectedTitle('Educação em Diabetes', file.split('/').pop()))
                .parents(usefulContents.all_items_div)
                .find(usefulContents.credit_p)
                .should('contain.text', credit.source)
                .and('contain.text', credit.license)
                .highlight()
        })
    })
})
