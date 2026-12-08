const qr = require('../../public/js/qr-payload');

// Textos decodificados dos QR Codes gerados pela versão antiga (api.qrserver.com)
describe('qr-payload', () => {
    test('Sibionics: mesmo conteúdo do gerador antigo', () => {
        expect(qr.build('sibionics', ['ab', '12345678901234567x']))
            .toBe('00106972831641803112412201130122010LT8J381085F0AB12345678901234567X');
    });

    test('Smart 2.0: mesmo conteúdo do gerador antigo (com separador GS)', () => {
        expect(qr.build('smart2', ['1234abcd56']))
            .toBe('00106958590310112112511171727031610QF25K065\u001d211234ABCD56');
    });

    test('aceita espaços e traços digitados', () => {
        expect(qr.build('smart2', ['12 34-ab cd 56'])).toBe(qr.build('smart2', ['1234ABCD56']));
    });

    test('retorna null enquanto faltam caracteres', () => {
        expect(qr.build('sibionics', ['12', '123'])).toBeNull();
        expect(qr.build('smart2', [''])).toBeNull();
        expect(qr.build('outro', ['1'])).toBeNull();
    });

    test('informa o tamanho de cada campo', () => {
        expect(qr.lengths('sibionics')).toEqual([2, 18]);
        expect(qr.lengths('smart2')).toEqual([10]);
    });
});
