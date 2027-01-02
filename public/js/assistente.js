/* Assistente com IA ("Pergunte ao TnD"): balão em todas as páginas quando está ligado.
   A pergunta vai para o backend (POST /api/assistente), que procura nas páginas do site e
   responde com texto fixo, com IA ou só com links. No aparelho fica só o passe da verificação
   ("não sou um robô"), até fechar a aba; as perguntas não ficam guardadas.
   Usado no navegador (window.TNDAssistant + balão) e nos testes (require). */
(function (root, factory) {
    var api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else {
        root.TNDAssistant = api;
        api.start();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var SITE = 'https://tecnologiasnodiabetes.com.br/';
    var MIN = 1; // "1" pode ser a resposta a uma pergunta de volta (antes eram 3 letras)
    var MAX = 300;
    var TIMEOUT_MS = 45000;
    var TURNSTILE_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=tndTurnstileReady';
    var URL_RE = /https?:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?]/g;

    function escapeHtml(text) {
        return String(text == null ? '' : text).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    // Endereço do site vira caminho relativo: funciona igual no site, nas prévias e na máquina
    function siteHref(url) {
        var u = String(url || '');
        return u.indexOf(SITE) === 0 ? (u.slice(SITE.length) || 'index.html') : u;
    }

    function isSite(url) {
        return String(url || '').indexOf(SITE) === 0;
    }

    function linkHtml(url, titles) {
        var label = titles[url] || (isSite(url) ? 'esta página do site' : url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]);
        var external = !isSite(url);
        return '<a href="' + escapeHtml(siteHref(url)) + '"' + (external ? ' target="_blank" rel="noopener"' : '') + '>' + escapeHtml(label) + '</a>';
    }

    // Negrito (**texto**) e links, sobre o texto já escapado
    function inline(line, titles) {
        var parts = [];
        var last = 0;
        String(line).replace(URL_RE, function (url, offset) {
            parts.push(escapeHtml(line.slice(last, offset)));
            parts.push(linkHtml(url, titles));
            last = offset + url.length;
            return url;
        });
        parts.push(escapeHtml(line.slice(last)));
        return parts.join('').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    }

    // Texto da resposta (com quebras de linha, listas e links) em HTML seguro.
    // A linha "Veja: <link>" sai quando o link já aparece como botão; a do grupo, quando o grupo aparece no cartão.
    function formatAnswer(text, links, group) {
        var titles = {};
        var buttons = {};
        (links || []).forEach(function (l) { titles[l.url] = l.titulo; buttons[l.url] = true; });
        if (group) titles[group.url] = group.titulo;

        var html = [];
        var list = null;
        var paragraph = [];
        function closeParagraph() {
            if (paragraph.length) html.push('<p>' + paragraph.join('<br>') + '</p>');
            paragraph = [];
        }
        function closeList() {
            if (list) html.push('<' + list.tag + (list.start > 1 ? ' start="' + list.start + '"' : '') + '>' + list.items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</' + list.tag + '>');
            list = null;
        }

        String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach(function (raw) {
            var line = raw.trim();
            var urls = line.match(URL_RE) || [];
            var onlyLink = /^(veja|fonte|link)s?\s*:?\s*$/i.test(line.replace(URL_RE, '').trim());
            if (urls.length && onlyLink && urls.every(function (u) { return buttons[u]; })) return;
            if (group && /^n[aã]o resolveu/i.test(line) && line.indexOf(group.url) !== -1) return;

            if (!line) { closeParagraph(); closeList(); return; }
            var bullet = line.match(/^[-*•]\s+(.*)$/);
            var step = line.match(/^(\d{1,2})[.)]\s+(.*)$/);
            if (bullet || step) {
                closeParagraph();
                var tag = step ? 'ol' : 'ul';
                if (!list || list.tag !== tag) { closeList(); list = { tag: tag, items: [], start: step ? Number(step[1]) : 1 }; }
                list.items.push(inline(bullet ? bullet[1] : step[2], titles));
                return;
            }
            closeList();
            paragraph.push(inline(line, titles));
        });
        closeParagraph();
        closeList();
        return html.join('');
    }

    // Mensagem para cada erro da API (status HTTP; 0 = sem internet ou demorou demais)
    function errorMessage(status, body) {
        if (status === 400) return { text: 'Escreva a pergunta com até 300 letras.', search: false };
        if (status === 429) return { text: 'Muitas perguntas seguidas. Espere alguns minutos ou procure na busca do site.', search: true };
        if (status === 403 && body && body.error === 'verificacao') return { text: 'Não consegui confirmar que a pergunta veio de uma pessoa. Toque em "Tentar de novo": a pergunta já está guardada.', search: false, retry: true };
        if (status === 503) return { text: 'O assistente está fora do ar agora. Procure na busca do site.', search: true };
        if (status === 0) return { text: 'Não consegui falar com o assistente. Confira a internet e tente de novo, ou procure na busca do site.', search: true, retry: true };
        return { text: 'Algo deu errado. Tente de novo daqui a pouco ou procure na busca do site.', search: true };
    }

    function validQuestion(text) {
        var t = String(text || '').replace(/\s+/g, ' ').trim();
        return t.length >= MIN && t.length <= MAX ? t : null;
    }

    // Perguntas anteriores da conversa que vão junto com a próxima (só as perguntas, só as 5 últimas),
    // para o assistente entender continuações como "e com o Juggluco?". Ficam só na memória da página.
    var MAX_PREVIOUS = 5;

    // Número aleatório da conversa: liga as perguntas dela no registro do backend, para ver a conversa inteira.
    // Fica só na memória da página (não vai para o aparelho): outra visita é outra conversa.
    function newConversationId(cryptoImpl) {
        var c = cryptoImpl || (typeof crypto !== 'undefined' ? crypto : null);
        if (!c) return null;
        if (typeof c.randomUUID === 'function') return c.randomUUID();
        if (typeof c.getRandomValues !== 'function') return null;
        var b = c.getRandomValues(new Uint8Array(16));
        b[6] = (b[6] & 0x0f) | 0x40;
        b[8] = (b[8] & 0x3f) | 0x80;
        var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
        return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
    }
    function rememberQuestion(previous, question) {
        return previous.concat([question]).slice(-MAX_PREVIOUS);
    }

    // auth: { passe } (já verificado antes) ou { token } (do Turnstile)
    // general: a pessoa tocou em "Ver uma resposta geral" (a IA responde sem o site)
    // last: a última resposta mostrada ({ texto, pedeContexto }), para o assistente saber o que perguntou
    // e entender um "1" ou "a segunda". Não vai na resposta geral (é a mesma pergunta de novo).
    // conversation: número aleatório da conversa (newConversationId)
    function askBody(question, auth, previous, general, last, conversation) {
        var body = { pergunta: question };
        if (auth && auth.passe) body.passe = auth.passe;
        else body.token = (auth && auth.token) || '';
        if (previous && previous.length) body.anteriores = previous.slice(-MAX_PREVIOUS);
        if (general) body.geral = true;
        else if (last && typeof last.texto === 'string' && last.texto) {
            body.ultimaResposta = { texto: last.texto.slice(0, 1500), pedeContexto: !!last.pedeContexto };
        }
        if (conversation) body.conversa = conversation;
        return body;
    }

    // Pergunta de volta com opções em lista ("- Nightscout", "1. App oficial"): as opções viram botões
    // de tocar e saem do texto. Sem lista, fica só o texto (a pessoa escreve a resposta).
    // Só vira botão o que é resposta: se a lista tem perguntas ("- Qual é o sensor?") ou não há a pergunta
    // antes dela, fica tudo como texto (tocar em "Qual é o sensor?" seria a pessoa perguntando à IA).
    function splitOptions(text) {
        var intro = [];
        var options = [];
        String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach(function (line) {
            var m = line.match(/^\s*(?:[-*•]|\d{1,2}[.)])\s+(.+?)\s*$/);
            var option = m && m[1].replace(/\*\*/g, '').trim();
            if (option) options.push(option);
            else intro.push(line);
        });
        var introText = intro.join('\n').replace(/\n{3,}/g, '\n\n').trim();
        var questions = options.some(function (o) { return /\?$/.test(o); });
        if (options.length < 2 || questions || !introText) return { intro: String(text || ''), options: [] };
        return { intro: introText, options: options.slice(0, 6) };
    }

    // "Isso ajudou?": o número do registro (aleatório, vem do backend) liga o voto à pergunta guardada
    function voteBody(helpful, record) {
        var body = { ajudou: helpful };
        if (typeof record === 'string' && /^[0-9a-f-]{36}$/i.test(record)) body.registro = record;
        return body;
    }

    // O que acompanha o texto da resposta. Quando o assistente devolve uma pergunta (pedeContexto: falta saber
    // o aparelho, o app ou onde o erro aparece), vai só o texto: botões, grupo e "Isso ajudou?" ficam para a resposta.
    // podeGeral: o site não tem a resposta, então aparece "Ver uma resposta geral". geral: é essa resposta,
    // que vem com o aviso de que não está no site e não foi revisada.
    function answerExtras(data) {
        var asking = !!(data && data.pedeContexto);
        var general = !!(data && data.geral);
        return {
            asking: asking,
            links: !asking && !!(data && data.links && data.links.length),
            group: !asking && !!(data && data.grupo),
            search: !asking && !!(data && data.origem === 'guiado'),
            vote: !asking,
            offerGeneral: !asking && !general && !!(data && data.podeGeral),
            generalNotice: general
        };
    }

    // O passe só é usado se ainda faltar mais de 1 minuto para vencer
    var PASS_KEY = 'tnd-assistente-passe';
    var PASS_MARGIN_MS = 60000;
    function usablePass(pass, now) {
        return pass && typeof pass.valor === 'string' && Number(pass.expiraEm) - PASS_MARGIN_MS > now ? pass.valor : null;
    }

    /* ---------------- Navegador ---------------- */
    function start() {
        if (typeof document === 'undefined') return;
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
        else setup();
    }

    function setup() {
        var TND = window.TND;
        var env = window.env || {};
        var fab = document.querySelector('[data-ask-open]');
        var dialog = document.getElementById('ask-dialog');
        if (!TND || !fab || !dialog || !env.API_BASE_URL) return;

        var base = env.API_BASE_URL;
        var key = String(env.API_KEY || '').replace(/&quot;/g, '');
        var siteKey = env.ASSISTENTE_SITEKEY || '';
        var log = document.getElementById('ask-log');
        var form = dialog.querySelector('[data-ask-form]');
        var input = document.getElementById('ask-input');
        var basePlaceholder = input.placeholder;
        var send = dialog.querySelector('.ask-send');
        var hint = dialog.querySelector('[data-ask-hint]');
        var intro = dialog.querySelector('[data-ask-intro]');
        var verify = dialog.querySelector('[data-ask-verify]');
        var busy = false;
        var previous = [];
        var lastAnswer = null; // última resposta mostrada: vai junto na próxima pergunta
        var conversationId = newConversationId(); // uma por página aberta
        var pass = loadPass();
        var waitingBox = null;
        // round: conta as confirmações pedidas, para o fechamento atrasado do cartão não fechar uma confirmação nova
        var ts = { widget: null, token: null, failed: false, loading: null, verifying: false, round: 0 };

        // Formulário travado enquanto espera a resposta (só o botão) ou a confirmação do "não sou um robô" (tudo)
        function updateControls() {
            input.disabled = ts.verifying;
            send.disabled = busy || ts.verifying;
            dialog.querySelectorAll('[data-ask-example]').forEach(function (b) { b.disabled = ts.verifying; });
        }

        var WAIT_HTML = '<p class="ask-wait">' + TND.icon('loader-circle', 'ico-sm ask-spin') + 'Procurando no site…</p>';
        var VERIFY_HTML = '<p class="ask-wait">' + TND.icon('shield-check', 'ico-sm') + 'Confirmando que você é uma pessoa… Depois eu procuro a resposta.</p>';
        var WAIT_GENERAL_HTML = '<p class="ask-wait">' + TND.icon('loader-circle', 'ico-sm ask-spin') + 'Montando uma resposta geral…</p>';
        var waitingHtml = WAIT_HTML;

        // Cartão "Confirmando que você é uma pessoa" no meio do painel, com o formulário travado.
        // Abre junto com o painel (quando ainda não há passe) e fecha sozinho quando a Cloudflare confirma;
        // assim a caixinha, quando aparece, já está na frente antes de a pessoa começar a digitar.
        function showVerify(open) {
            ts.verifying = open;
            if (verify) {
                verify.classList.toggle('is-open', open);
                verify.setAttribute('aria-hidden', String(!open));
            }
            if (waitingBox) waitingBox.innerHTML = open ? VERIFY_HTML : waitingHtml;
            updateControls();
            if (!open && dialog.open && !busy) setTimeout(function () { input.focus(); }, 30);
        }

        function updateFab() { fab.hidden = navigator.onLine === false; }
        updateFab();
        window.addEventListener('online', updateFab);
        window.addEventListener('offline', updateFab);

        /* Turnstile: confere que é uma pessoa. Carrega só quando a pessoa vai abrir o assistente. */
        function loadTurnstile() {
            if (ts.loading) return ts.loading;
            ts.loading = new Promise(function (resolve, reject) {
                if (window.turnstile) { resolve(window.turnstile); return; }
                window.tndTurnstileReady = function () { resolve(window.turnstile); };
                var s = document.createElement('script');
                s.src = TURNSTILE_URL;
                s.async = true;
                s.onerror = function () { reject(new Error('turnstile')); };
                document.head.appendChild(s);
            });
            return ts.loading;
        }

        function verificationFailed() {
            ts.failed = true;
            showVerify(false);
        }

        function startTurnstile() {
            if (!siteKey) { verificationFailed(); return; }
            loadTurnstile().then(function (turnstile) {
                if (ts.widget !== null) return;
                ts.widget = turnstile.render('#ask-turnstile', {
                    sitekey: siteKey,
                    appearance: 'always',
                    language: 'pt-br',
                    'refresh-expired': 'auto',
                    'refresh-timeout': 'auto',
                    callback: function (token) {
                        ts.token = token;
                        ts.failed = false;
                        // Deixa o "Sucesso!" da Cloudflare aparecer um instante antes de fechar.
                        // Não olha o token: uma pergunta esperando já pode ter usado o token nesse meio-tempo
                        // (era o que deixava o cartão preso na tela). Só não fecha se outra confirmação começou.
                        var round = ts.round;
                        setTimeout(function () { if (ts.verifying && ts.round === round) showVerify(false); }, 400);
                    },
                    'expired-callback': function () { ts.token = null; },
                    'unsupported-callback': verificationFailed,
                    'error-callback': verificationFailed
                });
            }, function () { ts.loading = null; verificationFailed(); });
        }

        // Começa a confirmação já com o cartão na frente (painel aberto sem passe, ou precisa de um token novo)
        function verifyNow() {
            if (ts.token) return;
            ts.round += 1;
            ts.failed = false;
            showVerify(true);
            if (ts.widget !== null) resetTurnstile();
            else startTurnstile();
        }

        // Espera o token (até 5 minutos, o tempo de a pessoa tocar na caixinha).
        // Sem token, o backend recusa e aparece "Tentar de novo".
        function takeToken() {
            return new Promise(function (resolve) {
                var started = Date.now();
                (function check() {
                    if (ts.token) { var t = ts.token; ts.token = null; resolve(t); return; }
                    if (ts.failed || Date.now() - started > 300000) { showVerify(false); resolve(''); return; }
                    setTimeout(check, 200);
                }());
            });
        }

        function resetTurnstile() {
            ts.token = null;
            ts.failed = false;
            if (window.turnstile && ts.widget !== null) {
                try { window.turnstile.reset(ts.widget); } catch (e) { /* recomeça na próxima abertura */ }
            }
        }

        /* Conversa (só nesta página: some ao trocar de página ou recarregar) */
        function append(html, cls) {
            var el = document.createElement('div');
            el.className = cls;
            el.innerHTML = html;
            log.appendChild(el);
            el.scrollIntoView({ block: 'start', behavior: 'smooth' });
            return el;
        }

        function searchButton(question) {
            return '<button type="button" class="act act-soft ask-search" data-ask-search="' + TND.escapeHtml(question) + '">' +
                TND.icon('search', 'ico-sm') + '<span>Buscar no site</span></button>';
        }

        // As perguntas anteriores vão no botão "Ver uma resposta geral" (e no "Tentar de novo" dela)
        function contextAttr(context) {
            return ' data-ask-context="' + TND.escapeHtml(JSON.stringify(context || [])) + '"';
        }

        function readContext(el) {
            try {
                var c = JSON.parse(el.getAttribute('data-ask-context') || '[]');
                return Array.isArray(c) ? c.filter(function (x) { return typeof x === 'string'; }) : [];
            } catch (e) { return []; }
        }

        function generalButton(question, context) {
            return '<ul class="rows ask-links ask-general-offer"><li><button type="button" class="row" data-ask-general="' + TND.escapeHtml(question) + '"' +
                contextAttr(context) + ' data-cy="ask-general"><span class="row__icon">' + TND.icon('sparkles') + '</span>' +
                '<span class="row__text"><span class="row__title">Ver uma resposta geral</span>' +
                '<span class="row__desc">A IA responde com o que sabe, sem o site. Não é revisada pelos admins.</span></span>' +
                TND.icon('chevron-right', 'row__end') + '</button></li></ul>';
        }

        var GENERAL_NOTICE_HTML = '<div class="callout callout--warn ask-general-notice"><p><strong>Resposta geral, fora do site.</strong> ' +
            'Feita pela IA com o que ela sabe, sem revisão dos admins. Pode ter erros: confirme no grupo antes de mudar algo.</p></div>';

        function renderAnswer(box, data, question, context) {
            var extras = answerExtras(data);
            // Pergunta de volta com opções: as opções viram botões (tocar é mais fácil que digitar "1")
            var split = extras.asking ? splitOptions(data.texto) : { intro: data.texto, options: [] };
            var html = (extras.generalNotice ? GENERAL_NOTICE_HTML : '') +
                '<div class="ask-answer__text">' + formatAnswer(split.intro, data.links, data.grupo) + '</div>';
            if (split.options.length) {
                html += '<div class="ask-options" data-cy="ask-options">' + split.options.map(function (o) {
                    return '<button type="button" class="chip" data-ask-option="' + TND.escapeHtml(o) + '">' + TND.escapeHtml(o) + '</button>';
                }).join('') + '</div>';
            }
            // Pergunta de volta: o campo convida a responder ali mesmo
            input.placeholder = extras.asking ? 'Responda aqui…' : basePlaceholder;
            if (extras.links) {
                html += '<ul class="rows ask-links">' + data.links.map(function (l) {
                    return '<li><a class="row" href="' + TND.escapeHtml(siteHref(l.url)) + '"><span class="row__icon">' + TND.icon('file-text') + '</span>' +
                        '<span class="row__text"><span class="row__title">' + TND.escapeHtml(l.titulo) + '</span><span class="row__desc">Abrir no site</span></span>' +
                        TND.icon('chevron-right', 'row__end') + '</a></li>';
                }).join('') + '</ul>';
            }
            if (extras.offerGeneral) html += generalButton(question, context);
            if (extras.group) {
                html += '<a class="wa-card ask-group" href="' + TND.escapeHtml(siteHref(data.grupo.url)) + '" target="_blank" rel="noopener">' +
                    '<span class="wa-card__icon">' + TND.icon('message-circle') + '</span><span class="wa-card__text">' +
                    '<span class="wa-card__title">Não resolveu? Pergunte no grupo ' + TND.escapeHtml(data.grupo.titulo) + '</span>' +
                    '<span class="wa-card__desc">Outras famílias e os admins ajudam no WhatsApp.</span></span></a>';
            }
            if (extras.search) html += searchButton(question);
            if (extras.vote) {
                var record = typeof data.registro === 'string' ? ' data-ask-record="' + TND.escapeHtml(data.registro) + '"' : '';
                html += '<div class="ask-vote" data-ask-vote' + record + '><span>Isso ajudou?</span>' +
                    '<button type="button" class="act act-soft" data-ask-helpful="1">' + TND.icon('thumbs-up', 'ico-sm') + 'Sim</button>' +
                    '<button type="button" class="act act-soft" data-ask-helpful="0">' + TND.icon('thumbs-down', 'ico-sm') + 'Não</button></div>';
            }
            box.className = 'ask-answer' + (extras.generalNotice ? ' ask-answer--general' : '');
            box.innerHTML = html;
        }

        // generalContext: o erro foi no pedido da resposta geral; o "Tentar de novo" pede a resposta geral de novo
        function renderError(box, status, body, question, generalContext) {
            var e = errorMessage(status, body);
            var retryGeneral = generalContext ? ' data-ask-retry-general' + contextAttr(generalContext) : '';
            box.className = 'ask-answer ask-answer--error';
            box.innerHTML = '<p>' + TND.escapeHtml(e.text) + '</p>' +
                (e.retry ? '<button type="button" class="act act-primary ask-retry" data-ask-retry="' + TND.escapeHtml(question) + '"' + retryGeneral + ' data-cy="ask-retry">' +
                    TND.icon('rotate-ccw', 'ico-sm') + '<span>Tentar de novo</span></button>' : '') +
                (e.search ? searchButton(question) : '');
        }

        function ask(question) {
            if (busy) return;
            var q = validQuestion(question);
            if (!q) {
                hint.textContent = 'Escreva a pergunta com até 300 letras.';
                hint.hidden = false;
                return;
            }
            hint.hidden = true;
            busy = true;
            if (intro) intro.hidden = true;
            append('<p>' + TND.escapeHtml(q) + '</p>', 'ask-question');
            waitingHtml = WAIT_HTML;
            var box = append(ts.verifying ? VERIFY_HTML : WAIT_HTML, 'ask-answer');
            waitingBox = box;
            updateControls();
            input.value = '';

            var context = previous.slice();
            request(q, context, false, box, lastAnswer).then(function (ok) {
                if (ok) previous = rememberQuestion(previous, q);
            });
        }

        // "Ver uma resposta geral": a mesma pergunta, com as mesmas anteriores, pedindo a resposta sem o site.
        // Não entra de novo nas anteriores (já entrou quando foi perguntada). Devolve false se já havia um pedido.
        function askGeneral(q, context) {
            if (busy) return false;
            busy = true;
            waitingHtml = WAIT_GENERAL_HTML;
            var box = append(ts.verifying ? VERIFY_HTML : WAIT_GENERAL_HTML, 'ask-answer');
            waitingBox = box;
            updateControls();
            request(q, context, true, box);
            return true;
        }

        // Manda a pergunta, mostra a resposta (ou o erro) no "box" e devolve true quando veio resposta
        function request(q, context, general, box, last) {
            return credentials().then(function (auth) {
                return post(q, auth, context, general, last).then(function (res) {
                    // Passe recusado (serviço reiniciou, trocou de rede…): volta ao Turnstile uma vez
                    if (res.status === 403 && auth.passe) {
                        savePass(null);
                        return verifiedToken().then(function (token) { return post(q, { token: token }, context, general, last); });
                    }
                    return res;
                });
            }).then(function (res) {
                waitingBox = null;
                var body = res.body;
                if (body && body.passe) savePass(body.passe);
                var ok = !!(res.status === 200 && body && body.texto);
                if (ok) {
                    renderAnswer(box, body, q, context);
                    lastAnswer = { texto: body.texto, pedeContexto: !!body.pedeContexto };
                }
                else renderError(box, res.status, body, q, general ? context : null);
                busy = false;
                updateControls();
                box.scrollIntoView({ block: 'start', behavior: 'smooth' });
                return ok;
            });
        }

        // Devolve { status, body }; status 0 quando não houve resposta (sem internet, demora)
        function post(q, auth, context, general, last) {
            var controller = typeof AbortController === 'function' ? new AbortController() : null;
            var timer = setTimeout(function () { if (controller) controller.abort(); }, TIMEOUT_MS);
            return fetch(base + '/api/assistente', {
                method: 'POST',
                headers: { 'x-api-key': key, 'Content-Type': 'application/json' },
                body: JSON.stringify(askBody(q, auth, context, general, last, conversationId)),
                signal: controller ? controller.signal : undefined
            }).then(function (r) {
                clearTimeout(timer);
                return r.json().catch(function () { return null; }).then(function (body) {
                    return { status: r.status, body: body };
                });
            }, function () {
                clearTimeout(timer);
                return { status: 0, body: null };
            });
        }

        /* Passe: depois da primeira verificação, o backend entrega um passe de 30 minutos.
           Fica na aba (sessionStorage) para valer também nas outras páginas do site. */
        function loadPass() {
            try { return JSON.parse(window.sessionStorage.getItem(PASS_KEY) || 'null'); } catch (e) { return null; }
        }

        function savePass(value) {
            pass = value;
            try {
                if (value) window.sessionStorage.setItem(PASS_KEY, JSON.stringify(value));
                else window.sessionStorage.removeItem(PASS_KEY);
            } catch (e) { /* navegador sem sessionStorage: o passe fica só na memória */ }
        }

        // Com passe válido, usa o passe; sem ele, o "não sou um robô" do Turnstile
        function credentials() {
            var value = usablePass(pass, Date.now());
            if (value) return Promise.resolve({ passe: value });
            return verifiedToken().then(function (token) { return { token: token }; });
        }

        // Um token novo do Turnstile (cada token vale uma vez só)
        function verifiedToken() {
            verifyNow();
            return takeToken();
        }

        function open(question) {
            TND.openDialog(dialog);
            if (question) input.value = question;
            // Sem passe: a confirmação começa já, com o cartão na frente (o foco vai para o campo quando ela termina)
            if (!usablePass(pass, Date.now())) verifyNow();
            if (!ts.verifying) setTimeout(function () { input.focus(); }, 60);
        }

        // Adianta o carregamento do Turnstile no toque do balão (antes de o painel abrir)
        fab.addEventListener('pointerdown', function () {
            if (siteKey && !usablePass(pass, Date.now())) loadTurnstile().catch(function () { /* tenta de novo ao abrir */ ts.loading = null; });
        });
        fab.addEventListener('click', function () { open(''); });
        document.addEventListener('click', function (e) {
            var opener = e.target.closest('[data-ask-open-with]');
            if (opener) { e.preventDefault(); open(opener.getAttribute('data-ask-open-with')); }
        });

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            ask(input.value);
        });
        // Enter envia; Shift+Enter quebra a linha
        input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input.value); }
        });

        dialog.addEventListener('click', function (e) {
            var example = e.target.closest('[data-ask-example]');
            if (example) { ask(example.textContent); return; }

            // Opção de uma pergunta de volta: manda o texto dela como resposta (os botões somem)
            var option = e.target.closest('[data-ask-option]');
            if (option) {
                if (busy) return;
                var options = option.closest('.ask-options');
                ask(option.getAttribute('data-ask-option'));
                if (options) options.remove();
                return;
            }

            var general = e.target.closest('[data-ask-general]');
            if (general) {
                // Some o botão (a resposta geral aparece logo abaixo) e pede a resposta sem o site
                if (askGeneral(general.getAttribute('data-ask-general'), readContext(general))) {
                    var offer = general.closest('.ask-general-offer');
                    if (offer) offer.remove();
                }
                return;
            }

            var retry = e.target.closest('[data-ask-retry]');
            if (retry) {
                if (busy) return;
                // Tira a tentativa que falhou e manda a mesma pergunta de novo, sem precisar digitar
                var failed = retry.closest('.ask-answer');
                if (retry.hasAttribute('data-ask-retry-general')) {
                    if (failed) failed.remove();
                    askGeneral(retry.getAttribute('data-ask-retry'), readContext(retry));
                    return;
                }
                var asked = failed && failed.previousElementSibling;
                if (asked && asked.classList.contains('ask-question')) asked.remove();
                if (failed) failed.remove();
                ask(retry.getAttribute('data-ask-retry'));
                return;
            }

            var search = e.target.closest('[data-ask-search]');
            if (search) { TND.openSearchFrom(dialog, search.getAttribute('data-ask-search')); return; }

            var vote = e.target.closest('[data-ask-helpful]');
            if (vote) {
                var box = vote.closest('[data-ask-vote]');
                var helpful = vote.getAttribute('data-ask-helpful') === '1';
                var voteData = voteBody(helpful, box.getAttribute('data-ask-record'));
                box.innerHTML = '<span>' + (helpful ? 'Obrigado pelo retorno!' : 'Obrigado pelo retorno. Se a dúvida continuar, pergunte no grupo do WhatsApp.') + '</span>';
                fetch(base + '/api/assistente/feedback', {
                    method: 'POST',
                    keepalive: true,
                    headers: { 'x-api-key': key, 'Content-Type': 'application/json' },
                    body: JSON.stringify(voteData)
                }).catch(function () { /* sem conexão: o agradecimento já apareceu */ });
            }
        });
    }

    return {
        start: start,
        formatAnswer: formatAnswer,
        errorMessage: errorMessage,
        siteHref: siteHref,
        validQuestion: validQuestion,
        rememberQuestion: rememberQuestion,
        askBody: askBody,
        voteBody: voteBody,
        splitOptions: splitOptions,
        newConversationId: newConversationId,
        answerExtras: answerExtras,
        usablePass: usablePass
    };
}));
