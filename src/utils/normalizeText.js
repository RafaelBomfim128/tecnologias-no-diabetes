// Deixa o texto sem acentos e em minúsculas, para buscas e comparações
// ("Calibração" e "calibracao" passam a ser iguais).
function normalizeText(text) {
    return String(text || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9.+]+/g, ' ')
        .trim();
}

module.exports = normalizeText;
