const linkify = require('../../src/utils/linkify');
const { formatBrazilNumber } = require('../../src/utils/linkify');

describe('linkify', () => {
    test('endereço vira link que abre em outra aba', () => {
        expect(linkify('Veja https://b.com/x.')).toBe('Veja <a href="https://b.com/x" target="_blank" rel="noopener">https://b.com/x</a>.');
    });

    test('não mexe em links que já existem', () => {
        const html = 'Veja <a href="https://a.com">0800 703 0128</a>';
        expect(linkify(html)).toBe(html);
    });

    test('link do WhatsApp mostra o número', () => {
        expect(linkify('WhatsApp https://wa.me/553123916280'))
            .toBe('WhatsApp <a href="https://wa.me/553123916280" target="_blank" rel="noopener">(31) 2391-6280</a>');
        expect(linkify('https://wa.me/558000226600')).toContain('>0800 022 6600</a>');
        expect(linkify('https://wa.me/5511987654321?text=oi')).toContain('>(11) 98765-4321</a>');
    });

    test('e-mail vira link de e-mail', () => {
        expect(linkify('por e-mail: sac@yuwellbrasil.com.')).toBe('por e-mail: <a href="mailto:sac@yuwellbrasil.com">sac@yuwellbrasil.com</a>.');
    });

    test('0800 e telefone com DDD viram link de ligação', () => {
        expect(linkify('ligue 0800 703 0128,')).toBe('ligue <a href="tel:08007030128">0800 703 0128</a>,');
        expect(linkify('0800 77 20 126')).toBe('<a href="tel:08007720126">0800 77 20 126</a>');
        expect(linkify('(31) 2391-6280')).toBe('<a href="tel:+553123916280">(31) 2391-6280</a>');
        expect(linkify('(11) 98765-4321')).toBe('<a href="tel:+5511987654321">(11) 98765-4321</a>');
    });

    test('outros números do texto não viram link', () => {
        const text = 'Faixa de 70 a 180 mg/dL, lote 2391-6280, código 0800-12, 3.2.1';
        expect(linkify(text)).toBe(text);
    });

    test('e-mail dentro de um endereço continua parte do link', () => {
        expect(linkify('https://a.com/?e=x@y.com')).toBe('<a href="https://a.com/?e=x@y.com" target="_blank" rel="noopener">https://a.com/?e=x@y.com</a>');
    });
});

describe('formatBrazilNumber', () => {
    test('formata celular, fixo e 0800', () => {
        expect(formatBrazilNumber('5511987654321')).toBe('(11) 98765-4321');
        expect(formatBrazilNumber('553123916280')).toBe('(31) 2391-6280');
        expect(formatBrazilNumber('558005900107')).toBe('0800 590 0107');
        expect(formatBrazilNumber('14155550100')).toBeNull();
    });
});
