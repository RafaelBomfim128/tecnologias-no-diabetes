const { addWarning, getWarnings, clearWarnings, checkIncompleteRows, warningsBlock, MAX_LINES } = require('../../src/utils/buildWarnings');

beforeEach(() => {
    clearWarnings();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('buildWarnings', () => {
    test('não repete o mesmo aviso', () => {
        addWarning('a'); addWarning('a'); addWarning('b');
        expect(getWarnings()).toEqual(['a', 'b']);
    });

    test('avisa linhas pela metade com o número da linha na planilha', () => {
        const rows = [
            ['Vídeo ok', 'ok', 'https://youtu.be/x', 'Libre'],
            [],
            ['Vídeo sem link', 'sem-link', '', ''],
            ['', '', '', '', '', 'https://site/antigo'] // só a coluna preenchida pelo site
        ];
        checkIncompleteRows(rows, {
            tab: 'Tutoriais', consider: [0, 1, 2, 3, 4], effect: 'O vídeo não aparece no site.',
            required: { 0: 'o título', 2: 'o link completo', 3: 'a categoria' }
        });
        expect(getWarnings()).toEqual(['Tutoriais, linha 4: falta o link completo e a categoria. O vídeo não aparece no site.']);
    });

    test('monta o bloco da aba Publicar, limpando avisos antigos', () => {
        const now = new Date('2026-11-28T15:00:00Z');
        const empty = warningsBlock([], now);
        expect(empty[0]).toBe('Avisos da última publicação (28/11/2026, 12:00)');
        expect(empty[1]).toBe('Nenhum aviso. Está tudo certo.');
        expect(empty).toHaveLength(MAX_LINES + 1);

        const many = warningsBlock(Array.from({ length: 40 }, (_, i) => `aviso ${i}`), now);
        expect(many).toHaveLength(MAX_LINES + 1);
        expect(many[MAX_LINES - 1]).toBe('E mais 12 avisos. Chame o Rafael.');
    });
});
