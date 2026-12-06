const { pageTitleFor } = require('../../src/config/pages');

describe('pageTitleFor', () => {
    test('mantém o nome do site em perguntas curtas', () => {
        expect(pageTitleFor('O que é o xDrip?')).toBe('O que é o xDrip? | Tecnologias no Diabetes');
    });

    test('tira o nome do site quando a pergunta já é longa', () => {
        const q = 'Por que o xDrip e o JugglucoNG não estão na Play Store? Onde baixar?';
        expect(pageTitleFor(q)).toBe(q);
    });
});
