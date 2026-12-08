// Aba "Categorias" da planilha: deixa os administradores ajustarem cada sensor/app
// (título, grupo, descrição, cor, imagem e palavras de busca) sem mexer no código.
//
// A Nome (o mesmo usado nas abas Tutoriais e Downloads) | B Título na página (opcional)
// C Grupo | D Descrição | E Cor da capa (nome da lista ou código #RRGGBB)
// F Imagem (opcional: link da imagem) | G Palavras para busca (opcional, separadas por vírgula)
//
// O que estiver vazio na planilha continua vindo de src/config/categories.json.
// A ordem das linhas da planilha é a ordem em que as categorias aparecem no site.
const config = require('../config/categories.json');
const normalizeText = require('../utils/normalizeText');

const ORIGINAL = JSON.parse(JSON.stringify(config.categories));
const DEFAULT_IMAGE = 'img/cat/tutorial-default.webp';

// Cores com nome (lista da coluna E). Também aceita código #RRGGBB.
const COLOR_NAMES = {
    'azul': '#1463D6',
    'azul escuro': '#0E163B',
    'azul marinho': '#23264D',
    'azul claro': '#A8C6F4',
    'verde': '#0D946E',
    'verde agua': '#06BF9D',
    'verde limao': '#8ACD2B',
    'amarelo': '#FFD100',
    'laranja': '#E8750A',
    'vermelho': '#A4262C',
    'roxo': '#5B3FD6',
    'rosa': '#D6336C',
    'cinza': '#475569',
    'cinza claro': '#E9EDF2'
};

const GROUP_ALIASES = {
    'comece': 'comece', 'comece por aqui': 'comece',
    'sensores': 'sensores', 'sensor': 'sensores',
    'apps': 'apps', 'aplicativos': 'apps', 'aplicativo': 'apps',
    'distancia': 'distancia', 'acompanhar a distancia': 'distancia',
    'outros': 'outros', 'bombas e outros assuntos': 'outros', 'bombas': 'outros'
};

function key(text) {
    return normalizeText(text).replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseColor(value) {
    const raw = String(value || '').trim();
    if (!raw) return null;
    const hex = raw.replace(/^#/, '');
    if (/^[0-9a-f]{6}$/i.test(hex)) return `#${hex.toUpperCase()}`;
    if (/^[0-9a-f]{3}$/i.test(hex)) return `#${hex.split('').map(c => c + c).join('').toUpperCase()}`;
    return COLOR_NAMES[key(raw)] || null;
}

function luminance(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Texto claro ou escuro sobre a cor, o que tiver mais contraste
function themeFor(hex) {
    const l = luminance(hex);
    const contrastWhite = 1.05 / (l + 0.05);
    const contrastInk = (l + 0.05) / (luminance('#10213A') + 0.05);
    return contrastInk > contrastWhite ? 'dark' : 'light';
}

function groupId(value) {
    const k = key(value);
    if (!k) return null;
    if (GROUP_ALIASES[k]) return GROUP_ALIASES[k];
    const found = config.groups.find(g => g.id === k || key(g.title) === k);
    return found ? found.id : 'outros';
}

// Link de compartilhamento do Google Drive -> link direto da imagem
function directImageUrl(url) {
    const id = (url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/) || url.match(/drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([^&#]+)/) || [])[1];
    return id ? `https://drive.google.com/uc?export=download&id=${id}` : url;
}

function words(value) {
    return String(value || '').split(',').map(w => w.trim().toLowerCase()).filter(Boolean);
}

// Aplica a aba sobre a configuração (config.categories é alterado no lugar).
// Retorna as categorias que têm imagem por link, para baixar no build.
function applySheetCategories(rows) {
    const list = (rows || []).filter(row => row && String(row[0] || '').trim());
    if (!list.length) return [];

    const original = new Map(ORIGINAL.map(c => [c.name, c]));
    const seen = new Set();
    const result = [];

    list.forEach(([name, title, group, description, color, image, matchWords]) => {
        name = String(name).trim();
        if (seen.has(name)) return;
        seen.add(name);
        const base = original.get(name);
        const cat = base ? JSON.parse(JSON.stringify(base)) : { name, title: name, group: 'outros', description: '', image: DEFAULT_IMAGE, color: '#475569', theme: 'light', match: [name.toLowerCase()] };

        if (String(title || '').trim()) cat.title = String(title).trim();
        const g = groupId(group);
        if (g) cat.group = g;
        if (String(description || '').trim()) cat.description = String(description).trim();

        const hex = parseColor(color);
        if (hex && (!base || hex !== String(base.color).toUpperCase())) {
            cat.color = hex;
            cat.theme = themeFor(hex);
        }

        const img = String(image || '').trim();
        if (/^https?:\/\//i.test(img)) cat.imageUrl = directImageUrl(img);
        else if (/^img\//.test(img)) cat.image = img;

        const w = words(matchWords);
        if (w.length) cat.match = w;

        result.push(cat);
    });

    // Categorias que só existem no código continuam no fim da lista
    ORIGINAL.forEach(c => { if (!seen.has(c.name)) result.push(JSON.parse(JSON.stringify(c))); });

    config.categories.splice(0, config.categories.length, ...result);
    return result.filter(c => c.imageUrl);
}

// Volta à configuração original (usado nos testes)
function resetCategories() {
    config.categories.splice(0, config.categories.length, ...JSON.parse(JSON.stringify(ORIGINAL)));
}

module.exports = { applySheetCategories, resetCategories, parseColor, themeFor, groupId, directImageUrl, COLOR_NAMES };
