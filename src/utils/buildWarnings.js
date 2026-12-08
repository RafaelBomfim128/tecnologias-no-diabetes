// Avisos do build em linguagem simples, para os administradores verem na aba Publicar
// (o mesmo texto continua aparecendo no log do GitHub).
const warnings = [];

function addWarning(message) {
    if (warnings.includes(message)) return;
    warnings.push(message);
    console.warn(message);
}

const getWarnings = () => [...warnings];
const clearWarnings = () => { warnings.length = 0; };

// Linhas preenchidas pela metade não aparecem no site; avisa qual coluna falta.
// required: { índice da coluna: 'nome da coluna' }
// consider: colunas que o administrador preenche (as preenchidas pelo site ficam de fora)
function checkIncompleteRows(rows, { tab, required, effect, consider }) {
    rows.forEach((row, i) => {
        const cells = consider ? consider.map(c => (row || [])[c]) : (row || []);
        const filled = cells.some(cell => String(cell || '').trim());
        if (!filled) return;
        const missing = Object.entries(required)
            .filter(([col]) => !String((row[col]) || '').trim())
            .map(([, name]) => name);
        if (missing.length) addWarning(`${tab}, linha ${i + 2}: falta ${missing.join(' e ')}. ${effect}`);
    });
}

// Bloco que o build grava na aba Publicar (coluna A, a partir da linha 11)
const MAX_LINES = 30;
function warningsBlock(list, now = new Date()) {
    const when = now.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
    const lines = [`Avisos da última publicação (${when})`];
    if (!list.length) lines.push('Nenhum aviso. Está tudo certo.');
    else if (list.length <= MAX_LINES - 1) lines.push(...list);
    else lines.push(...list.slice(0, MAX_LINES - 2), `E mais ${list.length - (MAX_LINES - 2)} avisos. Chame o Rafael.`);
    while (lines.length < MAX_LINES + 1) lines.push(''); // apaga avisos antigos
    return lines;
}

module.exports = { addWarning, getWarnings, clearWarnings, checkIncompleteRows, warningsBlock, MAX_LINES };
