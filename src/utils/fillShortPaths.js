const formatPath = require('./formatPath');

// Cria o "Caminho curto" a partir do título quando a célula está vazia
// (ex.: "Calibração no xDrip" -> "calibracao-no-xdrip"), sem repetir caminhos já usados.
function suggestShortPath(title, taken) {
    let base = formatPath(String(title || '')).replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (base.length > 50) base = base.slice(0, 50).replace(/-[^-]*$/, '') || base.slice(0, 50);
    if (!base) base = 'tutorial';
    let candidate = base;
    let n = 2;
    while (taken.has(candidate)) candidate = `${base}-${n++}`;
    taken.add(candidate);
    return candidate;
}

// rows: linhas da planilha ([título, caminho curto, link, ...]). Altera as linhas e devolve quantas foram preenchidas.
function fillShortPaths(rows, alreadyTaken = []) {
    const taken = new Set(alreadyTaken.map(p => formatPath(String(p || ''))).filter(Boolean));
    rows.forEach(row => { if (row[1]) taken.add(formatPath(row[1])); });
    let filled = 0;
    rows.forEach(row => {
        const [title, shortPath, link] = row;
        if (title && link && !String(shortPath || '').trim()) {
            row[1] = suggestShortPath(title, taken);
            filled++;
        }
    });
    return filled;
}

module.exports = { fillShortPaths, suggestShortPath };
