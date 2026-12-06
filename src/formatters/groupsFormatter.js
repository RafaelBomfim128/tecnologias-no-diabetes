const formatPath = require('../utils/formatPath');
const { domainSite } = require('../config/constants');

// Aba "Grupos" da planilha:
// A Nome do grupo | B Categoria (pode ter mais de uma, separadas por vírgula; ou "Geral" / "Vale tudo")
// C Link de convite | D Situação (Aberto / Lotado) | E Descrição (opcional) | F Link curto (opcional)
//
// Grupos com o mesmo link curto formam uma "família" (ex.: Sibionics 1, Sibionics 2).
// O link curto (/grupo-sibionics) leva sempre ao PRIMEIRO grupo "Aberto" da família, de cima para baixo.
// Para mandar as pessoas de volta ao grupo 1 quando abrir vaga, basta marcá-lo como "Aberto" de novo.
function isOpen(status) {
    const s = String(status || '').trim().toLowerCase();
    return s === '' || s.startsWith('abert') || s === 'ativo' || s === 'sim';
}

function displayName(name) {
    return name.replace(/\s*-\s*Tecnologias\s+no\s+Diabetes\s*$/i, '').replace(/\s+/g, ' ').trim() || name;
}

function formatGroups(rows) {
    const groups = (rows || [])
        .filter(([name, category, link]) => name && category && link)
        .map(([name, category, link, status, description, shortName]) => {
            const categories = category.split(',').map(c => c.trim()).filter(Boolean);
            const key = formatPath(String(shortName || '').replace(/^\s*grupo-/i, '') || categories[0]);
            const shortPath = `grupo-${key}`;
            return {
                name: name.trim(),
                title: displayName(name.trim()),
                category: categories[0],
                categories,
                link: link.trim(),
                open: isOpen(status),
                description: (description || '').trim(),
                shortPath,
                newLink: `${domainSite}${shortPath}`
            };
        });

    const seen = new Set();
    groups.forEach(group => {
        group.isMain = group.open && !seen.has(group.shortPath);
        if (group.isMain) seen.add(group.shortPath);
    });

    return groups;
}

function formatGroupRedirects(groups) {
    return groups
        .filter(group => group.isMain)
        .map(group => `${group.shortPath}  ${group.link}  302`)
        .join('\n');
}

module.exports = { formatGroups, formatGroupRedirects, isOpen, displayName };
