const W = require('../../public/js/warranty-message');

describe('mensagem do assistente de garantia', () => {
    test('monta a mensagem só com o que foi preenchido', () => {
        const { text, subject } = W.build({
            sensor: 'Sibionics',
            problem: 'erro',
            errorText: '  Erro do dispositivo ',
            lot: 'L123',
            serial: '',
            expiry: '2027-05-31',
            appliedOn: '2026-11-20',
            problemAt: '2026-11-24T14:30',
            store: 'Farmácia do bairro',
            evidence: ['print', 'nota']
        });
        expect(text).toContain('troca em garantia de um sensor Sibionics.');
        expect(text).toContain('O que aconteceu: O app mostrou uma mensagem de erro.');
        expect(text).toContain('Mensagem que apareceu: "Erro do dispositivo"');
        expect(text).toContain('- Lote: L123');
        expect(text).not.toContain('Número de série');
        expect(text).toContain('- Validade: 31/05/2027');
        expect(text).toContain('- Aplicado em: 20/11/2026');
        expect(text).toContain('- O problema começou em: 24/11/2026, às 14:30');
        expect(text).toContain('Posso enviar: print da mensagem de erro ou do gráfico e nota fiscal ou comprovante da compra.');
        expect(text).not.toContain('Nome de quem usa');
        expect(subject).toBe('Troca em garantia: sensor Sibionics (lote L123)');
    });

    test('mensagem de erro só entra quando o problema é erro', () => {
        const { text } = W.build({ sensor: 'Libre', problem: 'descolou', errorText: 'texto esquecido' });
        expect(text).not.toContain('texto esquecido');
        expect(text).not.toContain('Dados do sensor');
        expect(text.split('\n')[0]).toBe('Olá! Quero pedir a troca em garantia de um sensor Libre.');
    });

    test('número do WhatsApp no formato do wa.me', () => {
        expect(W.whatsappNumber('(31) 2391-6280')).toBe('553123916280');
        expect(W.whatsappNumber('0800 022 6600')).toBe('558000226600');
        expect(W.whatsappNumber('(11) 98765-4321')).toBe('5511987654321');
        expect(W.whatsappNumber('5531 2391-6280')).toBe('553123916280');
        expect(W.whatsappNumber('2391-6280')).toBe('');
        expect(W.whatsappUrl('(31) 2391-6280', 'Olá! Sensor')).toBe('https://wa.me/553123916280?text=Ol%C3%A1!%20Sensor');
    });

    test('ligação e e-mail', () => {
        expect(W.telHref('0800 77 20 126')).toBe('tel:08007720126');
        expect(W.telHref('(31) 2391-6280')).toBe('tel:+553123916280');
        expect(W.mailtoUrl('sac@yuwellbrasil.com', 'Troca', 'Linha 1\nLinha 2')).toBe('mailto:sac@yuwellbrasil.com?subject=Troca&body=Linha%201%0ALinha%202');
        expect(W.mailtoUrl('', 'a', 'b')).toBe('');
    });

    test('datas inválidas ficam de fora', () => {
        expect(W.formatDate('31/05/2027')).toBe('');
        expect(W.formatDateTime('2026-11-24')).toBe('24/11/2026');
    });
});
