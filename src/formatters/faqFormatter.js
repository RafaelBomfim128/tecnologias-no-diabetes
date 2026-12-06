// Aba FAQ
// A Pergunta | B Resposta | C ID (automático) | D Para quem quer entender mais | E Categorias
// F Assunto | G Ver também | H Palavras para busca | I Destaque | J Situação | K Atualizado em
// L Link da dúvida (automático)
//
// O site antigo lê só A:C, por isso as colunas novas ficam no fim.
const formatPath = require('../utils/formatPath');
const normalizeText = require('../utils/normalizeText');
const { renderRichText, imageLinks, plainText } = require('../utils/richText');

const FAQ_SUBJECTS = [
    { id: 'primeiros-passos', label: 'Primeiros passos', icon: 'sparkles' },
    { id: 'instalacao', label: 'Instalação e configuração', icon: 'wrench' },
    { id: 'erros', label: 'Mensagens de erro', icon: 'triangle-alert' },
    { id: 'sinal', label: 'Conexão e sinal', icon: 'wifi-off' },
    { id: 'alarmes', label: 'Alarmes', icon: 'bell' },
    { id: 'compartilhar', label: 'Compartilhar e acompanhar', icon: 'share-2' },
    { id: 'compativeis', label: 'Celulares e relógios compatíveis', icon: 'smartphone' },
    { id: 'leituras', label: 'Calibração e leituras', icon: 'activity' },
    { id: 'sobre-o-site', label: 'Sobre o site', icon: 'info' }
];

const LINK_PREFIX = 'duvida-';
const SLUG_MAX = 55;

function cell(row, i) {
    return String((row && row[i]) || '').trim();
}

function list(value) {
    return String(value || '').split(/[,;\n]/).map(v => v.trim()).filter(Boolean);
}

function subjectFor(value) {
    const key = normalizeText(value);
    if (!key) return null;
    return FAQ_SUBJECTS.find(s => normalizeText(s.label) === key || s.id === formatPath(key) || normalizeText(s.label).startsWith(key)) || null;
}

function isTrue(value) {
    return /^(true|sim|verdadeiro|x|1)$/i.test(String(value || '').trim());
}

function isDraft(value) {
    return normalizeText(value) === 'rascunho';
}

function dateOnly(value) {
    const m = String(value || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}`;
    const iso = String(value || '').match(/(\d{4})-(\d{2})-(\d{2})/);
    return iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : '';
}

// "https://tecnologiasnodiabetes.com.br/duvida-sinal-perdido" -> "sinal-perdido"
function slugFromLink(value) {
    const m = String(value || '').match(/duvida-([a-z0-9-]+)/);
    return m ? m[1] : '';
}

// Palavras que não ajudam no endereço ("o-que-significa-o-..." vira "significa-...")
const STOPWORDS = new Set(['o', 'a', 'os', 'as', 'de', 'do', 'da', 'dos', 'das', 'no', 'na', 'nos', 'nas', 'em', 'e', 'que',
    'um', 'uma', 'com', 'para', 'pra', 'por', 'meu', 'minha', 'ao', 'aos', 'se', 'eu', 'lista', 'quando', 'como', 'qual']);

function suggestSlug(question, taken) {
    const words = formatPath(question).split('-').filter(Boolean);
    const kept = words.filter(w => !STOPWORDS.has(w));
    let base = (kept.length >= 2 ? kept : words).join('-');
    if (base.length > SLUG_MAX) base = base.slice(0, SLUG_MAX).replace(/-[^-]*$/, '') || base.slice(0, SLUG_MAX);
    if (!base) base = 'pergunta';
    let candidate = base;
    let n = 2;
    while (taken.has(candidate)) candidate = `${base}-${n++}`;
    taken.add(candidate);
    return candidate;
}

// Lê as linhas sem montar o HTML (as imagens precisam ser baixadas antes).
function parseFaqRows(rows) {
    const items = [];
    const taken = new Set();
    (rows || []).forEach(row => { const s = slugFromLink(cell(row, 11)); if (s) taken.add(s); });

    (rows || []).forEach((row, index) => {
        const question = cell(row, 0);
        const answerText = cell(row, 1);
        const id = cell(row, 2);
        if (!question || !answerText || !id || isDraft(cell(row, 9))) return;

        const slug = slugFromLink(cell(row, 11)) || suggestSlug(question, taken);
        items.push({
            row: index,
            id,
            question,
            answerText,
            detailsText: cell(row, 3),
            categories: list(cell(row, 4)),
            subject: subjectFor(cell(row, 5)),
            related: list(cell(row, 6)),
            keywords: cell(row, 7),
            featured: isTrue(cell(row, 8)),
            updatedAt: dateOnly(cell(row, 10)),
            slug,
            url: `${LINK_PREFIX}${slug}.html`
        });
    });
    return items;
}

function faqImageLinks(items) {
    return [...new Set(items.flatMap(item => [...imageLinks(item.answerText), ...imageLinks(item.detailsText)]))];
}

// imageMap: { link: 'img/faq/xxxx.webp' }
function renderFaq(items, imageMap = {}) {
    const imageFor = link => imageMap[link] || null;
    return items.map(item => {
        const answer = renderRichText(item.answerText, { imageFor });
        const details = item.detailsText ? renderRichText(item.detailsText, { imageFor }) : '';
        const summary = plainText(answer);
        return {
            ...item,
            answer,
            details,
            summary: summary.length > 155 ? `${summary.slice(0, 152).replace(/\s+\S*$/, '')}…` : summary
        };
    });
}

// Valores da coluna L (link da dúvida) na mesma ordem das linhas da planilha.
// Linhas que não aparecem no site (rascunho ou incompletas) mantêm o que já tinham.
function faqLinkColumn(rows, items, domainSite) {
    const byRow = new Map(items.map(item => [item.row, item]));
    return (rows || []).map((row, index) => {
        const item = byRow.get(index);
        return item ? `${domainSite}${LINK_PREFIX}${item.slug}` : cell(row, 11);
    });
}

function formatFaqData(rows, imageMap = {}) {
    return renderFaq(parseFaqRows(rows), imageMap);
}

module.exports = formatFaqData;
module.exports.parseFaqRows = parseFaqRows;
module.exports.renderFaq = renderFaq;
module.exports.faqImageLinks = faqImageLinks;
module.exports.faqLinkColumn = faqLinkColumn;
module.exports.FAQ_SUBJECTS = FAQ_SUBJECTS;
