const { whatsappNumber, telHref } = require('../../public/js/warranty-message');
const { addWarning } = require('../utils/buildWarnings');

// Aba "Atendimento" da planilha (contatos do SAC de cada sensor):
// A Sensor (mesmo nome da aba Categorias) | B Empresa | C WhatsApp (com DDD) | D Telefone | E E-mail
// F Horário | G Formulário (link, opcional) | H Canal principal (WhatsApp, Telefone ou E-mail)
// Sem a aba (ou sem linhas válidas), o site usa os contatos abaixo, conferidos em 11/2026.
const DEFAULT_ROWS = [
    ['Libre', 'Abbott', '', '0800 703 0128', '', 'Segunda a sexta, das 8h às 17h', 'https://www.freestyle.abbott/pt-br/support/guided-questions.html', 'Telefone'],
    ['Sibionics', 'Sibionics (CEPALAB)', '(31) 2391-6280', '0800 590 0107', '', 'Segunda a sexta, das 8h às 20h; sábado, das 8h às 14h', '', 'WhatsApp'],
    ['Smart', 'MedLevensohn', '0800 022 6600', '0800 022 6600', 'smart@medlevensohn.com.br', 'Segunda a sexta, das 8h30 às 17h30; sábado, das 8h às 14h', '', 'WhatsApp'],
    ['Accu-Chek SmartGuide', 'Roche', '', '0800 77 20 126', '', 'Segunda a sexta, das 8h às 19h; sábado, das 9h às 15h', '', 'Telefone'],
    ['Anytime (Yuwell)', 'Yuwell', '', '', 'sac@yuwellbrasil.com', '', '', 'E-mail']
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function channelKey(value) {
    const v = String(value || '').toLowerCase();
    if (v.includes('whats')) return 'whatsapp';
    if (v.includes('mail')) return 'email';
    if (v.includes('telefone') || v.includes('liga') || v.includes('fone')) return 'phone';
    return '';
}

function cell(row, i) {
    return String((row && row[i]) || '').trim();
}

function formatSupportRows(rows) {
    return (rows || []).map((row, i) => {
        const sensor = cell(row, 0);
        if (!sensor) return null;
        const line = i + 2;

        const whatsappLabel = cell(row, 2);
        const whatsapp = whatsappNumber(whatsappLabel);
        if (whatsappLabel && !whatsapp) addWarning(`Atendimento, linha ${line} (${sensor}): o WhatsApp "${whatsappLabel}" não parece um número com DDD. Ele não aparece no site.`);

        const phoneLabel = cell(row, 3);
        const phoneDigits = phoneLabel.replace(/\D/g, '');
        const phone = phoneDigits.length >= 10 ? telHref(phoneLabel) : '';
        if (phoneLabel && !phone) addWarning(`Atendimento, linha ${line} (${sensor}): o telefone "${phoneLabel}" não parece completo. Ele não aparece no site.`);

        const emailLabel = cell(row, 4);
        const email = EMAIL.test(emailLabel) ? emailLabel : '';
        if (emailLabel && !email) addWarning(`Atendimento, linha ${line} (${sensor}): o e-mail "${emailLabel}" não parece válido. Ele não aparece no site.`);

        const form = /^https?:\/\//i.test(cell(row, 6)) ? cell(row, 6) : '';

        const available = [whatsapp && 'whatsapp', phone && 'phone', email && 'email'].filter(Boolean);
        if (!available.length) {
            addWarning(`Atendimento, linha ${line} (${sensor}): falta WhatsApp, telefone ou e-mail. O sensor não aparece no assistente de garantia.`);
            return null;
        }
        const wanted = channelKey(cell(row, 7));
        const primary = available.includes(wanted) ? wanted : available[0];

        return {
            sensor,
            company: cell(row, 1),
            whatsapp: whatsapp ? { label: whatsappLabel, number: whatsapp } : null,
            phone: phone ? { label: phoneLabel, href: phone } : null,
            email: email || '',
            hours: cell(row, 5),
            form,
            primary
        };
    }).filter(Boolean);
}

function formatSupport(rows) {
    const fromSheet = formatSupportRows(rows);
    return fromSheet.length ? fromSheet : formatSupportRows(DEFAULT_ROWS);
}

module.exports = formatSupport;
module.exports.DEFAULT_ROWS = DEFAULT_ROWS;
module.exports.channelKey = channelKey;
