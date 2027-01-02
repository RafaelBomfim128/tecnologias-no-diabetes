// Formatação simples para textos escritos na planilha por quem não sabe HTML.
//
//   1. Abra o app            -> passo numerado (lista de passos). Uma lista, um aviso ou um print no meio
//                               não recomeça a contagem: o passo seguinte mantém o número escrito
//   - Opção                  -> lista com marcadores
//   Atenção: texto           -> caixa amarela (também "Importante:" e "Cuidado:")
//   Dica: texto              -> caixa verde
//   Imagem: <link> legenda   -> print (o link é trocado pela imagem baixada no build)
//   **Configurações**        -> negrito
//   linha em branco          -> novo parágrafo
//
// HTML escrito à mão (respostas antigas) continua funcionando: ele passa sem mudança.
const linkify = require('./linkify');

const RE = {
    step: /^\s*(\d{1,2})[.)]\s+(.+)$/,
    bullet: /^\s*[-•*]\s+(.+)$/,
    warn: /^\s*(atenção|atencao|importante|cuidado)\s*:\s*(.*)$/i,
    tip: /^\s*dica\s*:\s*(.*)$/i,
    image: /^\s*imagem\s*:\s*(\S+)(?:\s+(.*))?$/i
};

function inline(text) {
    return String(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function capitalize(text) {
    const t = String(text || '').trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
}

function escapeAttr(text) {
    return String(text || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Links "Imagem: ..." de um texto (para baixar as imagens antes de montar o HTML)
function imageLinks(text) {
    return String(text || '').split(/\r?\n/)
        .map(line => (line.match(RE.image) || [])[1])
        .filter(Boolean);
}

// Passos que continuam depois de uma interrupção (5., 6.…): "start" vale para os leitores de tela e para
// o texto que a IA do assistente lê (generateAssistantCorpus.js);
// o contador é o que desenha o número na bolinha (main.css, ol.steps)
function startAttrs(start) {
    return start > 1 ? ` start="${start}" style="counter-reset:step ${start - 1}"` : '';
}

// imageFor(link) devolve o caminho da imagem baixada (ou null: a linha é omitida)
function renderRichText(text, { imageFor = () => null } = {}) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    const html = [];
    let block = null; // { type: 'p'|'ol'|'ul'|'warn'|'tip', items: [] }

    const close = () => {
        if (!block) return;
        if (block.type === 'p') html.push(`<p>${block.items.join('<br>')}</p>`);
        if (block.type === 'ol') html.push(`<ol class="steps"${startAttrs(block.start)}>${block.items.map(i => `<li>${i}</li>`).join('')}</ol>`);
        if (block.type === 'ul') html.push(`<ul class="bullets">${block.items.map(i => `<li>${i}</li>`).join('')}</ul>`);
        if (block.type === 'warn') html.push(`<div class="callout callout--warn"><strong class="callout__label">Atenção</strong><p>${block.items.join('<br>')}</p></div>`);
        if (block.type === 'tip') html.push(`<div class="callout callout--tip"><strong class="callout__label">Dica</strong><p>${block.items.join('<br>')}</p></div>`);
        block = null;
    };
    const open = type => {
        if (!block || block.type !== type) { close(); block = { type, items: [] }; }
        return block;
    };

    for (const raw of lines) {
        const line = raw.trimEnd();
        let m;
        if (!line.trim()) { close(); continue; }
        if ((m = line.match(RE.image))) {
            close();
            const src = imageFor(m[1]);
            if (src) {
                const caption = (m[2] || '').trim();
                html.push(`<figure class="shot"><img src="${escapeAttr(src)}" alt="${escapeAttr(caption || 'Imagem da tela do celular')}" loading="lazy" decoding="async">${caption ? `<figcaption>${inline(caption)}</figcaption>` : ''}</figure>`);
            }
            continue;
        }
        if ((m = line.match(RE.warn))) { close(); open('warn').items.push(inline(capitalize(m[2]))); continue; }
        if ((m = line.match(RE.tip))) { close(); open('tip').items.push(inline(capitalize(m[1]))); continue; }
        if ((m = line.match(RE.step))) {
            const steps = open('ol');
            if (!steps.items.length) steps.start = Number(m[1]);
            steps.items.push(inline(m[2]));
            continue;
        }
        if ((m = line.match(RE.bullet))) { open('ul').items.push(inline(m[1])); continue; }
        // Linha comum: continua uma caixa de aviso/dica ou um parágrafo
        if (block && (block.type === 'warn' || block.type === 'tip' || block.type === 'p')) { block.items.push(inline(line.trim())); continue; }
        open('p').items.push(inline(line.trim()));
    }
    close();
    return linkify(html.join(''));
}

// Texto puro (para busca e descrição da página)
function plainText(html) {
    return String(html || '')
        .replace(/<(br|\/p|\/li|\/div|\/figure)[^>]*>/gi, ' ')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/\s+/g, ' ')
        .trim();
}

module.exports = { renderRichText, imageLinks, plainText };
