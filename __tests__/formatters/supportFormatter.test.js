jest.mock('../../src/utils/buildWarnings', () => ({ addWarning: jest.fn() }));
const { addWarning } = require('../../src/utils/buildWarnings');
const formatSupport = require('../../src/formatters/supportFormatter');

describe('aba Atendimento', () => {
    beforeEach(() => addWarning.mockClear());

    test('lê os canais e escolhe o principal', () => {
        const [sib, smart, anytime] = formatSupport([
            ['Sibionics', 'Sibionics (CEPALAB)', '(31) 2391-6280', '0800 590 0107', '', 'Seg a sex', '', 'WhatsApp'],
            ['Smart', 'MedLevensohn', '0800 022 6600', '0800 022 6600', 'smart@medlevensohn.com.br', '', '', 'Telefone'],
            ['Anytime (Yuwell)', 'Yuwell', '', '', 'sac@yuwellbrasil.com', '', '', '']
        ]);
        expect(sib).toMatchObject({ sensor: 'Sibionics', primary: 'whatsapp', whatsapp: { label: '(31) 2391-6280', number: '553123916280' }, phone: { href: 'tel:08005900107' }, hours: 'Seg a sex' });
        expect(smart.primary).toBe('phone');
        expect(smart.email).toBe('smart@medlevensohn.com.br');
        expect(anytime).toMatchObject({ primary: 'email', whatsapp: null, phone: null });
        expect(addWarning).not.toHaveBeenCalled();
    });

    test('canal principal sem contato cai no primeiro disponível', () => {
        const [libre] = formatSupport([['Libre', 'Abbott', '', '0800 703 0128', '', '', 'https://www.freestyle.abbott/x', 'WhatsApp']]);
        expect(libre.primary).toBe('phone');
        expect(libre.form).toBe('https://www.freestyle.abbott/x');
    });

    test('contatos inválidos viram aviso e a linha sem nenhum canal sai do site', () => {
        const list = formatSupport([
            ['Libre', 'Abbott', '2391-6280', '0800 703 0128', 'email-errado', '', 'site sem http', ''],
            ['Medtrum', '', '', '', '', '', '', '']
        ]);
        expect(list.map(s => s.sensor)).toEqual(['Libre']);
        expect(list[0]).toMatchObject({ whatsapp: null, email: '', form: '' });
        const warnings = addWarning.mock.calls.map(c => c[0]).join('\n');
        expect(warnings).toContain('Atendimento, linha 2 (Libre): o WhatsApp "2391-6280"');
        expect(warnings).toContain('o e-mail "email-errado"');
        expect(warnings).toContain('Atendimento, linha 3 (Medtrum): falta WhatsApp, telefone ou e-mail');
    });

    test('sem a aba, usa os contatos do código', () => {
        const list = formatSupport([]);
        expect(list.map(s => s.sensor)).toEqual(['Libre', 'Sibionics', 'Smart', 'Accu-Chek SmartGuide', 'Anytime (Yuwell)']);
        expect(list.find(s => s.sensor === 'Accu-Chek SmartGuide')).toMatchObject({ primary: 'phone', whatsapp: null });
    });
});
