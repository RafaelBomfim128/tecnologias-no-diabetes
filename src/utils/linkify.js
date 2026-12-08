// Transforma em links clicáveis o que foi escrito como texto, sem mexer nos links que já existem no HTML:
//   https://...                     -> abre a página (wa.me mostra o número e abre o WhatsApp)
//   nome@site.com.br                -> abre o e-mail
//   0800 703 0128, 0800 77 20 126 ou (31) 2391-6280 -> liga para o número
// Só esses dois formatos de telefone viram link, para não pegar outros números do texto
// (glicemias, lotes, versões).
const URL = /\bhttps?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)]/;
const EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/;
const PHONE = /(?<![\d/])(?:0800(?:[ .-]?\d){7}|\(\d{2}\) ?9?\d{4}-\d{4})(?![ .-]?\d)/;
const TOKEN = new RegExp(`(${URL.source})|(${EMAIL.source})|(${PHONE.source})`, 'g');
const WHATSAPP = /^https?:\/\/(?:wa\.me|api\.whatsapp\.com\/send\/?\?phone=)\/?(\d{10,13})/i;

// Número brasileiro em dígitos (com o 55 na frente) no formato que as pessoas reconhecem
function formatBrazilNumber(digits) {
    const d = String(digits || '').replace(/\D/g, '');
    if (!d.startsWith('55')) return null;
    const rest = d.slice(2);
    if (/^800\d{7}$/.test(rest)) return `0800 ${rest.slice(3, 6)} ${rest.slice(6)}`;
    const ddd = rest.slice(0, 2);
    const num = rest.slice(2);
    if (num.length === 9) return `(${ddd}) ${num.slice(0, 5)}-${num.slice(5)}`;
    if (num.length === 8) return `(${ddd}) ${num.slice(0, 4)}-${num.slice(4)}`;
    return null;
}

function telHref(phone) {
    const digits = phone.replace(/\D/g, '');
    return digits.startsWith('0800') ? `tel:${digits}` : `tel:+55${digits}`;
}

function linkToken(match, url, email, phone) {
    if (url) {
        const wa = url.match(WHATSAPP);
        const label = wa ? (formatBrazilNumber(wa[1]) || 'Abrir no WhatsApp') : url;
        return `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
    }
    if (email) return `<a href="mailto:${email}">${email}</a>`;
    return `<a href="${telHref(phone)}">${phone}</a>`;
}

function linkify(html) {
    const parts = String(html || '').split(/(<a\b[\s\S]*?<\/a>|<[^>]+>)/i);
    return parts.map(part => (part.startsWith('<') ? part : part.replace(TOKEN, linkToken))).join('');
}

module.exports = linkify;
module.exports.formatBrazilNumber = formatBrazilNumber;
