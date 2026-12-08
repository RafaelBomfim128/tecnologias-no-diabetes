const { formatFeedback, faqFeedbackColumn, fetchFaqFeedback } = require('../../src/services/faqFeedback');

describe('faqFeedback', () => {
    test('formata os votos com a porcentagem de "sim"', () => {
        expect(formatFeedback({ yes: 12, no: 3 })).toBe('12 sim · 3 não (80% ajudou)');
        expect(formatFeedback({ yes: 0, no: 2 })).toBe('0 sim · 2 não (0% ajudou)');
    });

    test('fica vazio sem votos', () => {
        expect(formatFeedback(undefined)).toBe('');
        expect(formatFeedback({ yes: 0, no: 0 })).toBe('');
    });

    test('monta a coluna na ordem das linhas, pelo ID da coluna C', () => {
        const rows = [['P1', 'R1', 'id-1'], ['P2', 'R2', ''], ['P3', 'R3', 'id-3']];
        const column = faqFeedbackColumn(rows, { 'id-1': { yes: 1, no: 0 }, 'id-3': { yes: 1, no: 1 } });
        expect(column).toEqual(['1 sim · 0 não (100% ajudou)', '', '1 sim · 1 não (50% ajudou)']);
    });

    test('lê os votos do backend com o token', async () => {
        const fetchImpl = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ feedback: [{ id: 'abc', yes: 2, no: 1 }] })
        });
        const result = await fetchFaqFeedback({ baseUrl: 'https://api.exemplo/', token: 't0k', fetchImpl });
        expect(fetchImpl).toHaveBeenCalledWith('https://api.exemplo/api/faq/feedback', expect.objectContaining({ headers: { Authorization: 't0k' } }));
        expect(result).toEqual({ abc: { id: 'abc', yes: 2, no: 1 } });
    });

    test('não quebra a publicação sem token ou com erro no backend', async () => {
        expect(await fetchFaqFeedback({ baseUrl: 'https://api.exemplo', token: '' })).toBeNull();
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        const fail = jest.fn().mockResolvedValue({ ok: false, status: 403 });
        expect(await fetchFaqFeedback({ baseUrl: 'https://api.exemplo', token: 'x', fetchImpl: fail })).toBeNull();
        const boom = jest.fn().mockRejectedValue(new Error('offline'));
        expect(await fetchFaqFeedback({ baseUrl: 'https://api.exemplo', token: 'x', fetchImpl: boom })).toBeNull();
        warn.mockRestore();
    });
});
