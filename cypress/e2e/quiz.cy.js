const home = require('../support/elements/home.json')
const quiz = require('../support/elements/quiz.json')

// Mesma ordem do site: maior pontuação primeiro; empate, quem jogou por último
function sortRanking(list) {
    return list.slice().sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
}

function checkRanking(listSelector, expected) {
    cy.get(listSelector).should('be.visible').find(quiz.ranking_row_li).should('have.length', expected.length)
    cy.get(listSelector).find(quiz.ranking_row_li).each(($row, i) => {
        cy.wrap($row).highlightBlue()
        expect($row.find(quiz.ranking_name_span).text()).to.contain(expected[i].name)
        expect($row.hasClass('rank__row--top')).to.eq(i < 3)
    })
}

describe('Quiz section', () => {
    it('validate layout of Quiz', () => {
        cy.visit('/')
        cy.get(home.quiz_open_a).click()
        cy.location('pathname').should('include', '/quiz.html')
        cy.validateLayout(true, false)
        cy.get(quiz.hero_div).should('be.visible').highlight()
        cy.get(quiz.title_h1).should('have.text', 'Quiz do diabetes').highlight()
        cy.get(quiz.desc_p).should('be.visible').highlight()

        cy.get(quiz.start_card_section).should('be.visible').highlight()
        cy.get(quiz.start_title_h2).should('be.visible').and('have.text', 'Escolha o quiz')
        cy.get(quiz.category_diabetes_btn).should('be.visible').and('have.attr', 'aria-checked', 'true')
        cy.get(quiz.category_tech_btn).should('be.visible').and('have.attr', 'aria-checked', 'false')
        cy.get(quiz.category_tech_btn).click().should('have.attr', 'aria-checked', 'true')
        cy.get(quiz.category_diabetes_btn).should('have.attr', 'aria-checked', 'false')
        cy.get(quiz.category_diabetes_btn).click()
        cy.get(quiz.start_button_btn).should('be.visible').and('contain.text', 'Começar o quiz').highlight()
        cy.get(quiz.question_card_section).should('not.be.visible')
        cy.get(quiz.results_section).should('not.be.visible')
        cy.get(quiz.error_section).should('not.be.visible')

        cy.get(quiz.ranking_section).should('be.visible').highlight()
        cy.get(quiz.ranking_daily_btn).should('be.visible').and('have.attr', 'aria-selected', 'true')
        cy.get(quiz.ranking_monthly_btn).should('be.visible').and('have.attr', 'aria-selected', 'false')
    })

    it('validate Quiz ranking by category', () => {
        cy.fixture('mocks/quiz/ranking-categorias').then(mocked => {
            cy.intercept('**/api/quiz/ranking*', { statusCode: 200, body: mocked }).as('quizRanking')

            cy.visit('/quiz.html')
            cy.wait('@quizRanking')

            cy.get(quiz.ranking_cats_div).should('be.visible')
            cy.get(quiz.ranking_cat_diabetes_btn).should('have.attr', 'aria-selected', 'true')
            checkRanking(quiz.ranking_daily_ol, sortRanking(mocked.categorias.diabetes.daily))

            // Escolher o quiz de tecnologias também mostra o ranking dele
            cy.get(quiz.category_tech_btn).click()
            cy.get(quiz.ranking_cat_tech_btn).should('have.attr', 'aria-selected', 'true')
            checkRanking(quiz.ranking_daily_ol, sortRanking(mocked.categorias.tecnologias.daily))

            cy.get(quiz.ranking_monthly_btn).click()
            checkRanking(quiz.ranking_monthly_ol, sortRanking(mocked.categorias.tecnologias.monthly))

            cy.get(quiz.ranking_cat_diabetes_btn).click().should('have.attr', 'aria-selected', 'true')
            checkRanking(quiz.ranking_monthly_ol, sortRanking(mocked.categorias.diabetes.monthly))
            cy.get(quiz.category_diabetes_btn).click()
        })
    })

    it('validate Quiz ranking from the old backend (single ranking)', () => {
        cy.fixture('mocks/quiz/ranking').then(mockedRanking => {
            cy.intercept('**/api/quiz/ranking*', {
                statusCode: 200,
                body: mockedRanking
            }).as('quizRanking')

            cy.visit('/')
            cy.get(home.quiz_open_a).click()
            cy.wait('@quizRanking')

            cy.get(quiz.ranking_cats_div).should('not.be.visible')
            checkRanking(quiz.ranking_daily_ol, sortRanking(mockedRanking.daily))
            cy.get(quiz.ranking_monthly_ol).should('not.be.visible')

            cy.get(quiz.ranking_monthly_btn).highlight().click()
            cy.get(quiz.ranking_monthly_btn).should('have.attr', 'aria-selected', 'true')
            cy.get(quiz.ranking_daily_ol).should('not.be.visible')
            checkRanking(quiz.ranking_monthly_ol, sortRanking(mockedRanking.monthly))
        })
    })

    it('shows a message when the ranking cannot be loaded', () => {
        cy.intercept('**/api/quiz/ranking*', { statusCode: 500, body: {} }).as('quizRanking')
        cy.visit('/quiz.html')
        cy.wait('@quizRanking')
        cy.get(quiz.ranking_daily_ol).should('contain.text', 'Não foi possível carregar o ranking agora.')
    })

    it('validate E2E Quiz journey', () => {
        cy.visit('/')
        cy.get(home.quiz_open_a).click()

        cy.intercept('**/api/quiz/start-quiz').as('startQuiz')
        cy.get(quiz.category_diabetes_btn).click()
        cy.get(quiz.start_button_btn).click()
        cy.wait('@startQuiz').its('request.body.category').should('eq', 'diabetes')
        cy.get(quiz.question_card_section).should('be.visible')
        cy.get(quiz.question_category_p).should('have.text', 'Quiz de diabetes')
        cy.get(quiz.total_questions_span).should('have.text', '10')

        for (let i = 0; i < 10; i++) {
            cy.get(quiz.current_question_b).should('have.text', String(i + 1))
            cy.get(quiz.submit_answer_btn).should('be.disabled')
            cy.get(quiz.option_btn).first().click().should('have.attr', 'aria-pressed', 'true')
            cy.get(quiz.submit_answer_btn).should('be.enabled').click()
            cy.get(quiz.feedback_div).should('be.visible')
            cy.get(quiz.option_btn).first().should('be.disabled')
            cy.get(quiz.next_question_btn).should('be.visible').click()
        }

        cy.get(quiz.results_section).should('be.visible').highlight()
        cy.get(quiz.final_score_b).should('be.visible')
        cy.get(quiz.result_category_p).should('have.text', 'Quiz de diabetes')

        cy.get(quiz.send_ranking_btn).click()
        cy.get(quiz.ranking_modal_dialog).should('be.visible')
        cy.get(quiz.ranking_cancel_btn).click()
        cy.get(quiz.ranking_modal_dialog).should('not.be.visible')

        cy.get(quiz.send_ranking_btn).click()
        cy.get(quiz.player_name_ipt).type('ab')
        cy.get(quiz.name_error_p).should('not.be.visible')
        cy.get(quiz.ranking_submit_btn).click()
        cy.get(quiz.name_error_p).should('be.visible')
        cy.get(quiz.player_name_ipt).type('{selectall}{backspace}123456789012345678901').should('have.value', '12345678901234567890')
        cy.get(quiz.name_error_p).should('not.be.visible')

        const playerName = `${new Date().toLocaleDateString('pt-BR')} ${new Date().toLocaleTimeString('pt-BR')}`
        cy.get(quiz.player_name_ipt).type(`{selectall}{backspace}${playerName}`)
        cy.intercept('**/api/quiz/submit').as('quizSubmit')
        cy.intercept('**/api/quiz/ranking*').as('quizRanking')
        cy.get(quiz.ranking_submit_btn).click()
        cy.wait('@quizSubmit')
        cy.wait('@quizRanking')
        cy.get(quiz.ranking_modal_dialog).should('not.be.visible')
        cy.get(quiz.send_ranking_btn).should('contain.text', 'Você está no ranking')
    })

    it('starts the technology quiz with questions from that quiz only', () => {
        cy.visit('/quiz.html')
        cy.intercept('**/api/quiz/start-quiz').as('startQuiz')
        cy.get(quiz.category_tech_btn).click()
        cy.get(quiz.start_button_btn).click()
        cy.wait('@startQuiz').its('request.body.category').should('eq', 'tecnologias')
        cy.get(quiz.question_card_section).should('be.visible')
        cy.get(quiz.question_category_p).should('have.text', 'Quiz de tecnologias no diabetes')
        cy.get(quiz.total_questions_span).should('have.text', '10')
        // Volta a escolha para o padrão, para os outros testes
        cy.window().then(win => win.localStorage.removeItem('quizCategory'))
    })
})
