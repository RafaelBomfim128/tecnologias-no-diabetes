// "Isso ajudou?" do FAQ: lê os totais de votos no backend e monta a coluna M da aba FAQ.

const ID_COLUMN = 2; // coluna C (ID da dúvida)

function cell(row, index) {
    return String((row && row[index]) || '').trim();
}

// "12 sim · 3 não (80% ajudou)", ou vazio quando ainda não há votos
function formatFeedback(entry) {
    if (!entry) return '';
    const yes = Math.max(0, Number(entry.yes) || 0);
    const no = Math.max(0, Number(entry.no) || 0);
    const total = yes + no;
    if (total === 0) return '';
    const percent = Math.round((yes * 100) / total);
    return `${yes} sim · ${no} não (${percent}% ajudou)`;
}

// Uma linha por linha da aba (sem o cabeçalho), na mesma ordem da planilha
function faqFeedbackColumn(rows, feedbackById) {
    return (rows || []).map(row => formatFeedback(feedbackById[cell(row, ID_COLUMN)]));
}

// Busca os totais no backend. Devolve null (sem quebrar a publicação) se faltar
// configuração ou se o backend não responder.
async function fetchFaqFeedback({ baseUrl, token, fetchImpl = globalThis.fetch, timeoutMs = 15000 } = {}) {
    if (!baseUrl || !token || typeof fetchImpl !== 'function') return null;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
        const response = await fetchImpl(`${String(baseUrl).replace(/\/$/, '')}/api/faq/feedback`, {
            headers: { Authorization: token },
            signal: controller ? controller.signal : undefined
        });
        if (!response.ok) {
            console.warn(`Votos do FAQ não lidos (HTTP ${response.status}).`);
            return null;
        }
        const data = await response.json();
        const byId = {};
        (data && Array.isArray(data.feedback) ? data.feedback : []).forEach(entry => {
            if (entry && entry.id) byId[String(entry.id)] = entry;
        });
        return byId;
    } catch (error) {
        console.warn(`Votos do FAQ não lidos: ${error.message}`);
        return null;
    } finally {
        if (timer) clearTimeout(timer);
    }
}

module.exports = { formatFeedback, faqFeedbackColumn, fetchFaqFeedback };
