/* Tecnologias no Diabetes — script principal (todas as páginas).
   Cabeçalho, barra inferior, tema, avisos, busca geral, filtros, folhas de
   detalhes, copiar/compartilhar e contador de acessos. Sem dependências. */
(function () {
    'use strict';

    var env = window.env || {};
    // Usa o mesmo endereço (com versão) dos ícones já desenhados na página
    var SPRITE = (function () {
        var use = document.querySelector('use[href*="sprite.svg"]');
        return use ? use.getAttribute('href').split('#')[0] : 'img/sprite.svg';
    }());

    function $(sel, root) { return (root || document).querySelector(sel); }
    function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

    function icon(name, cls) {
        return '<svg class="ico' + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false"><use href="' + SPRITE + '#' + name + '"></use></svg>';
    }

    function escapeHtml(text) {
        return String(text == null ? '' : text).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    // Mesma regra do servidor (src/utils/normalizeText.js): sem acentos e minúsculas.
    function normalize(text) {
        return String(text || '')
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9.+]+/g, ' ')
            .trim();
    }

    function storage(key, value) {
        try {
            if (value === undefined) return localStorage.getItem(key);
            localStorage.setItem(key, value);
        } catch (e) { return null; }
        return null;
    }

    /* ---------------- Tema claro/escuro ---------------- */
    function isNight() { return document.documentElement.classList.contains('night'); }

    function paintThemeControls() {
        var night = isNight();
        $$('[data-theme-icon]').forEach(function (el) { el.innerHTML = icon(night ? 'sun' : 'moon'); });
        $$('[data-theme-label]').forEach(function (el) {
            el.textContent = night ? 'Ligado. Toque para desligar.' : 'Desligado. Toque para ligar.';
        });
        $$('[data-theme-toggle]').forEach(function (el) {
            if (el.classList.contains('icon-btn')) el.setAttribute('aria-label', night ? 'Ativar tema claro' : 'Ativar tema escuro');
            el.setAttribute('aria-pressed', night ? 'true' : 'false');
        });
    }

    function toggleTheme() {
        var night = !isNight();
        document.documentElement.classList.toggle('night', night);
        storage('theme', night ? 'night' : 'light');
        paintThemeControls();
    }

    /* ---------------- Navegação ativa (páginas antigas) ---------------- */
    function markActiveNav() {
        if ($('.bn__item.is-active')) return;
        var page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
        var key = 'mais';
        if (page === '' || page === 'index.html') key = 'inicio';
        else if (page.indexOf('downloads') === 0) key = 'downloads';
        else if (page.indexOf('tutoriais') === 0 || page.indexOf('item-tutorial') === 0) key = 'tutoriais';
        else if (page.indexOf('faq') === 0 || page.indexOf('duvida-') === 0) key = 'duvidas';
        $$('[data-nav="' + key + '"]').forEach(function (el) {
            el.classList.add('is-active');
            if (el.tagName === 'A') el.setAttribute('aria-current', 'page');
        });
    }

    /* ---------------- Avisos não lidos ---------------- */
    function setupUnread() {
        var latest = env.MOST_RECENT_NOTIFICATION_ID;
        var unread = Boolean(latest) && storage('lastViewedNotification') !== latest;
        $$('[data-unread]').forEach(function (el) { el.hidden = !unread; });
        $$('[data-mark-read]').forEach(function (el) {
            el.addEventListener('click', function () { if (latest) storage('lastViewedNotification', latest); });
        });
        // O Netlify também serve as páginas sem ".html" (/notificacoes)
        if (/\/notificacoes(\.html)?\/?$|\/detalhes-aviso-/.test(location.pathname) && latest) {
            storage('lastViewedNotification', latest);
            $$('[data-unread]').forEach(function (el) { el.hidden = true; });
        }
    }

    /* ---------------- Diálogos (folhas e busca) ---------------- */
    var pendingNav = null;
    var pendingOpen = null; // folha para abrir depois que a anterior fechar

    function openDialog(dialog) {
        if (!dialog || dialog.open) return;
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
        document.documentElement.style.overflow = 'hidden';
        try { history.pushState({ tndDialog: dialog.id }, ''); } catch (e) { /* sem histórico */ }
    }

    function closeDialog(dialog) {
        if (!dialog || !dialog.open) return;
        if (typeof dialog.close === 'function') dialog.close();
        else { dialog.removeAttribute('open'); dialog.dispatchEvent(new Event('close')); }
    }

    function setupDialogs() {
        $$('dialog').forEach(function (dialog) {
            dialog.addEventListener('close', function () {
                if (!$('dialog[open]')) document.documentElement.style.overflow = '';
                if (history.state && history.state.tndDialog === dialog.id) history.back();
            });
            // Toque fora do conteúdo (no fundo escuro) fecha a folha
            dialog.addEventListener('click', function (e) {
                if (e.target === dialog && dialog.classList.contains('sheet')) closeDialog(dialog);
            });
        });

        // Botão "voltar" do celular fecha a folha em vez de sair da página
        window.addEventListener('popstate', function () {
            if (pendingOpen) {
                var next = pendingOpen;
                pendingOpen = null;
                if (typeof next === 'function') next();
                else openDialog(next);
                return;
            }
            if (pendingNav) {
                var url = pendingNav;
                pendingNav = null;
                location.href = url;
                return;
            }
            var open = $('dialog[open]');
            if (open) closeDialog(open);
        });

        document.addEventListener('click', function (e) {
            // Link dentro de uma folha aberta: fecha a folha (desfazendo o histórico) e depois navega
            var inner = e.target.closest('dialog[open] a[href]');
            if (inner && inner.target !== '_blank' && !e.defaultPrevented) {
                var dlg = inner.closest('dialog');
                e.preventDefault();
                if (history.state && history.state.tndDialog === dlg.id) {
                    pendingNav = inner.href;
                    closeDialog(dlg);
                } else {
                    closeDialog(dlg);
                    location.href = inner.href;
                }
                return;
            }

            var closeBtn = e.target.closest('[data-close]');
            if (closeBtn) { closeDialog(closeBtn.closest('dialog')); return; }

            if (e.target.closest('[data-open-more]')) { openDialog($('#more-sheet')); return; }

            var themeBtn = e.target.closest('[data-theme-toggle]');
            if (themeBtn) { toggleTheme(); return; }

            var searchBtn = e.target.closest('[data-open-search]');
            if (searchBtn) {
                e.preventDefault();
                var filterInput = $('[data-filter-input]');
                openSearch(filterInput ? filterInput.value : '');
                return;
            }

            var itemBtn = e.target.closest('[data-open-item]');
            if (itemBtn) { openItemSheet(itemBtn.closest('[data-title]')); return; }

            var copyLinkBtn = e.target.closest('[data-copy-link]');
            if (copyLinkBtn) {
                var absolute = new URL(copyLinkBtn.dataset.copyLink, location.href).href;
                copyText(absolute).then(function () { flash(copyLinkBtn, 'Copiado!', true); }, function () { flash(copyLinkBtn, 'Não copiou', false); });
                return;
            }

            var shareLinkBtn = e.target.closest('[data-share-link]');
            if (shareLinkBtn) {
                var target = new URL(shareLinkBtn.dataset.shareLink, location.href).href;
                var title = shareLinkBtn.dataset.shareTitle || document.title;
                share({ title: title, text: title, url: target });
                return;
            }

            if (e.target.closest('[data-share]')) {
                share({ title: document.title, text: document.title, url: location.href.split('#')[0] });
                return;
            }
        });
    }

    /* ---------------- Copiar e compartilhar ---------------- */
    function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise(function (resolve, reject) {
            var area = document.createElement('textarea');
            area.value = text;
            area.setAttribute('readonly', '');
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.appendChild(area);
            area.select();
            try { document.execCommand('copy') ? resolve() : reject(); } catch (err) { reject(err); }
            document.body.removeChild(area);
        });
    }

    function flash(button, text, ok) {
        var label = button.querySelector('span') || button;
        var original = button.dataset.originalLabel || label.textContent;
        button.dataset.originalLabel = original;
        label.textContent = text;
        if (ok) button.classList.add('is-done');
        setTimeout(function () {
            label.textContent = original;
            button.classList.remove('is-done');
        }, 2000);
    }

    function share(data) {
        if (navigator.share) {
            navigator.share(data).catch(function () { /* cancelado */ });
            return;
        }
        var text = (data.text ? data.text + '\n' : '') + data.url;
        window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
    }

    /* ---------------- Folha de detalhes (apps e tutoriais) ---------------- */
    var currentItem = null;

    function openItemSheet(card) {
        if (!card) return;
        var sheet = $('#item-sheet');
        if (!sheet) return;
        var d = card.dataset;
        currentItem = d;

        $('[data-f="title"]', sheet).textContent = d.title || '';
        var kind = $('[data-f="kind"]', sheet);
        kind.textContent = d.kind || '';
        kind.hidden = !d.kind;

        var descWrap = $('[data-f="desc-wrap"]', sheet);
        $('[data-f="desc"]', sheet).textContent = d.desc || '';
        descWrap.hidden = !d.desc;

        $('[data-f="link"]', sheet).textContent = d.link || d.url || '';
        var open = $('[data-f="open"]', sheet);
        open.href = d.url || '#';
        var isTutorial = card.classList.contains('tut');
        var openIcon = d.icon || (isTutorial ? 'circle-play' : 'download');
        open.innerHTML = icon(openIcon, 'ico-sm') + '<span>' + escapeHtml(d.action || 'Abrir') + '</span>';

        openDialog(sheet);
    }

    function setupItemSheet() {
        var sheet = $('#item-sheet');
        if (!sheet) return;
        $('[data-copy]', sheet).addEventListener('click', function () {
            var btn = this;
            if (!currentItem) return;
            copyText(currentItem.link || currentItem.url).then(function () {
                flash(btn, 'Copiado!', true);
            }, function () {
                flash(btn, 'Não copiou', false);
            });
        });
        $('[data-share-item]', sheet).addEventListener('click', function () {
            if (!currentItem) return;
            share({ title: currentItem.title, text: currentItem.title, url: currentItem.link || currentItem.url });
        });
    }

    /* ---------------- Filtro da página (downloads, tutoriais e dúvidas) ---------------- */
    // Os chips podem formar grupos independentes (data-filter-group), ex.: aparelho e assunto no FAQ.
    function setupPageFilter() {
        var input = $('[data-filter-input]');
        var lists = $$('[data-filter-list]');
        if (!lists.length) return;
        var chips = $$('[data-filter]');
        var empty = $('#no-results');
        var extras = $$('[data-hide-when-filtering]');
        var active = {};
        var groupOf = function (chip) { return chip.dataset.filterGroup || 'default'; };
        chips.forEach(function (chip) { if (!active[groupOf(chip)]) active[groupOf(chip)] = 'all'; });

        function apply() {
            var tokens = normalize(input ? input.value : '').split(' ').filter(Boolean);
            var groups = Object.keys(active);
            var filtering = tokens.length > 0 || groups.some(function (g) { return active[g] !== 'all'; });
            var visible = 0;
            lists.forEach(function (list) {
                var listVisible = 0;
                $$('[data-search]', list).forEach(function (item) {
                    var filters = (item.dataset.filters || '').split(' ');
                    var okFilter = groups.every(function (g) { return active[g] === 'all' || filters.indexOf(active[g]) !== -1; });
                    var hay = item.dataset.search || '';
                    var okText = tokens.every(function (t) { return hay.indexOf(t) !== -1; });
                    var show = okFilter && okText;
                    item.hidden = !show;
                    if (show) listVisible++;
                });
                var section = list.closest('[data-filter-section]');
                if (section) section.hidden = listVisible === 0;
                visible += listVisible;
            });
            extras.forEach(function (el) { el.hidden = filtering; });
            if (empty) empty.hidden = visible !== 0;
        }

        chips.forEach(function (chip) {
            chip.addEventListener('click', function () {
                var group = groupOf(chip);
                active[group] = chip.dataset.filter;
                chips.forEach(function (c) {
                    if (groupOf(c) === group) c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
                });
                apply();
            });
        });

        if (input) {
            input.addEventListener('input', apply);
            var form = input.closest('form');
            if (form) form.addEventListener('submit', function (e) { e.preventDefault(); input.blur(); });
        }
    }

    /* ---------------- Busca geral ---------------- */
    var index = null;
    var indexPromise = null;
    var GROUPS = [
        { k: 'app', title: 'Apps para baixar', icon: 'download' },
        { k: 'tut', title: 'Tutoriais', icon: 'circle-play' },
        { k: 'faq', title: 'Dúvidas', icon: 'circle-help' },
        { k: 'tool', title: 'Ferramentas', icon: 'wrench' },
        { k: 'group', title: 'Grupos do WhatsApp', icon: 'message-circle' },
        { k: 'pdf', title: 'Materiais', icon: 'file-text' },
        { k: 'page', title: 'Páginas', icon: 'layout-grid' }
    ];
    var SUGGESTIONS = ['xDrip', 'Libre', 'Sibionics', 'Smart', 'calibrar', 'alarme', 'Nightscout', 'relógio', 'QR Code', 'iPhone'];

    function loadIndex() {
        if (!indexPromise) {
            indexPromise = fetch('search-index.json', { cache: 'no-cache' })
                .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
                .then(function (data) {
                    index = data.map(function (e) {
                        var title = normalize(e.t);
                        return Object.assign(e, { _t: title, _h: title + ' ' + (e.x || '') });
                    });
                    return index;
                })
                .catch(function (err) { indexPromise = null; throw err; });
        }
        return indexPromise;
    }

    function levenshtein(a, b) {
        if (Math.abs(a.length - b.length) > 2) return 3;
        var prev = [];
        for (var j = 0; j <= b.length; j++) prev[j] = j;
        for (var i = 1; i <= a.length; i++) {
            var cur = [i];
            for (var k = 1; k <= b.length; k++) {
                cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
            }
            prev = cur;
        }
        return prev[b.length];
    }

    // Radical simples para o português: "calibracao" também encontra "calibrando" e "calibrar".
    function stem(token) {
        return token.length >= 6 ? token.slice(0, Math.max(5, token.length - 3)) : token;
    }

    function scoreEntry(entry, tokens) {
        var score = 0;
        for (var i = 0; i < tokens.length; i++) {
            var t = tokens[i];
            if (entry._h.indexOf(t) === -1) {
                var r = stem(t);
                if (r === t || (' ' + entry._h).indexOf(' ' + r) === -1) return 0;
                score += (' ' + entry._t).indexOf(' ' + r) !== -1 ? 2 : 0.5;
                continue;
            }
            if (entry._t.indexOf(t) === 0) score += 6;
            else if ((' ' + entry._t).indexOf(' ' + t) !== -1) score += 4;
            else if (entry._t.indexOf(t) !== -1) score += 3;
            else score += 1;
        }
        return score;
    }

    function closeWord(t, words) {
        var max = t.length >= 7 ? 2 : 1;
        for (var w = 0; w < words.length; w++) {
            if (words[w].length >= 3 && levenshtein(t, words[w].slice(0, t.length + 1)) <= max) return true;
        }
        return false;
    }

    function fuzzyEntry(entry, tokens) {
        var words = entry._w || (entry._w = entry._h.split(' '));
        var titleWords = entry._tw || (entry._tw = entry._t.split(' '));
        var score = 0;
        for (var i = 0; i < tokens.length; i++) {
            var t = tokens[i];
            if (entry._t.indexOf(t) !== -1) { score += 3; continue; }
            if (entry._h.indexOf(t) !== -1) { score += 1; continue; }
            if (t.length < 4) return 0;
            if (closeWord(t, titleWords)) { score += 3; continue; }
            if (closeWord(t, words)) { score += 1; continue; }
            return 0;
        }
        return score;
    }

    function search(query) {
        var tokens = normalize(query).split(' ').filter(Boolean);
        if (!tokens.length || !index) return { tokens: tokens, results: [], fuzzy: false };
        var results = [];
        index.forEach(function (e) {
            var s = scoreEntry(e, tokens);
            if (s > 0) results.push({ e: e, s: s });
        });
        var fuzzy = false;
        // Nenhum item com todas as palavras: mostra os que têm parte delas ("nightscout caiu")
        if (!results.length && tokens.length > 1) {
            fuzzy = true;
            index.forEach(function (e) {
                var total = 0;
                tokens.forEach(function (t) { total += scoreEntry(e, [t]); });
                if (total > 0) results.push({ e: e, s: total });
            });
        }
        if (!results.length) {
            fuzzy = true;
            index.forEach(function (e) {
                var s = fuzzyEntry(e, tokens);
                if (s > 0) results.push({ e: e, s: s });
            });
        }
        results.sort(function (a, b) { return b.s - a.s; });
        return { tokens: tokens, results: results, fuzzy: fuzzy };
    }

    function resultRow(e, group) {
        var media;
        if (e.th) media = '<span class="thumb">' + icon(group.icon) + '<img src="' + escapeHtml(e.th) + '" alt="" loading="lazy" onerror="this.remove()"></span>';
        else if (e.i) media = '<span class="row__icon" style="background:#F3F6FA"><img src="' + escapeHtml(e.i) + '" alt="" style="object-fit:contain;padding:4px"></span>';
        else media = '<span class="row__icon">' + icon(e.ic || group.icon) + '</span>';
        return '<li><a class="row" href="' + escapeHtml(e.u) + '">' + media +
            '<span class="row__text"><span class="row__title">' + escapeHtml(e.t) + '</span>' +
            (e.s ? '<span class="row__desc">' + escapeHtml(e.s) + '</span>' : '') +
            '</span>' + icon('chevron-right', 'row__end') + '</a></li>';
    }

    function renderSuggestions(box) {
        box.innerHTML = '<p class="sec__desc" style="margin:0.5rem 0 0">Digite o nome de um app, sensor ou o que você quer fazer. Exemplos:</p>' +
            '<div class="search-hints">' + SUGGESTIONS.map(function (s) {
                return '<button type="button" class="chip" data-suggest="' + escapeHtml(s) + '">' + escapeHtml(s) + '</button>';
            }).join('') + '</div>';
    }

    function renderResults(query) {
        var box = $('#search-results');
        if (!box) return;
        if (!normalize(query)) { renderSuggestions(box); return; }
        if (!index) {
            box.innerHTML = '<p class="empty">Carregando a busca…</p>';
            loadIndex().then(function () { renderResults($('#global-search').value); }, function () {
                box.innerHTML = '<div class="empty"><strong>Não foi possível carregar a busca</strong>Verifique a internet e tente de novo.</div>';
            });
            return;
        }
        var found = search(query);
        if (!found.results.length) {
            box.innerHTML = '<div class="empty"><strong>Nada encontrado para “' + escapeHtml(query) + '”</strong>' +
                'Tente uma palavra mais curta, como o nome do app ou do sensor. Se não achar, pergunte no grupo da comunidade.</div>';
            return;
        }
        var html = found.fuzzy ? '<p class="sec__desc" style="margin:0.5rem 0 0">Não achamos exatamente “' + escapeHtml(query) + '”. Talvez você procure:</p>' : '';
        // Grupos ordenados pelo melhor resultado de cada um
        var best = {};
        found.results.forEach(function (r) { best[r.e.k] = Math.max(best[r.e.k] || 0, r.s); });
        GROUPS.slice().sort(function (a, b) { return (best[b.k] || 0) - (best[a.k] || 0); }).forEach(function (group) {
            var items = found.results.filter(function (r) { return r.e.k === group.k; }).slice(0, 8);
            if (!items.length) return;
            html += '<section class="result-group"><h2 class="result-group__title">' + group.title + '</h2><ul class="rows">' +
                items.map(function (r) { return resultRow(r.e, group); }).join('') + '</ul></section>';
        });
        box.innerHTML = html;
    }

    function openSearch(initial) {
        var dialog = $('#search-dialog');
        if (!dialog) return;
        var input = $('#global-search');
        input.value = initial || '';
        openDialog(dialog);
        renderResults(input.value);
        loadIndex().catch(function () { /* mensagem aparece ao digitar */ });
        setTimeout(function () { input.focus(); }, 30);
    }

    // Abre a busca a partir de outra folha (ex.: o assistente), fechando a folha antes sem perder o histórico
    function openSearchFrom(dialog, initial) {
        if (dialog && dialog.open) {
            var viaHistory = history.state && history.state.tndDialog === dialog.id;
            if (viaHistory) {
                pendingOpen = function () { openSearch(initial); };
                closeDialog(dialog);
                return;
            }
            closeDialog(dialog);
        }
        openSearch(initial);
    }

    function setupSearch() {
        var input = $('#global-search');
        if (!input) return;
        var timer;
        input.addEventListener('input', function () {
            clearTimeout(timer);
            timer = setTimeout(function () { renderResults(input.value); }, 120);
        });
        var form = input.closest('form');
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            input.blur();
        });
        $('#search-results').addEventListener('click', function (e) {
            var s = e.target.closest('[data-suggest]');
            if (s) { input.value = s.dataset.suggest; renderResults(input.value); }
        });

        // Campos de busca do topo das páginas abrem a busca geral
        $$('[data-open-search-input]').forEach(function (launcher) {
            var go = function (e) {
                if (e) e.preventDefault();
                var value = launcher.value;
                launcher.blur();
                openSearch(value);
            };
            launcher.addEventListener('focus', go);
            launcher.addEventListener('click', go);
            var f = launcher.closest('form');
            if (f) f.addEventListener('submit', go);
        });
    }

    /* ---------------- Item vindo de link (ex.: downloads.html#xdrip) ---------------- */
    function highlightTarget() {
        // Dúvida aberta por link (faq.html?id=...)
        var faqId = new URLSearchParams(location.search).get('id');
        var faq = faqId && document.querySelector('details[data-id="' + faqId.replace(/"/g, '') + '"]');
        if (faq) {
            faq.open = true;
            faq.classList.add('is-target');
            setTimeout(function () { faq.scrollIntoView({ block: 'start' }); }, 60);
            return;
        }

        var id = decodeURIComponent(location.hash.slice(1));
        if (!id) return;
        var el = document.getElementById(id);
        if (!el || !el.matches('[data-title]')) return;
        el.classList.add('is-target');
        setTimeout(function () { el.scrollIntoView({ block: 'center' }); }, 60);
    }

    window.addEventListener('hashchange', highlightTarget);

    /* ---------------- Contador de acessos ---------------- */
    function formatNumber(n) {
        var num = Number(n);
        return isNaN(num) ? '—' : num.toLocaleString('pt-BR');
    }

    function setupViews() {
        var base = env.API_BASE_URL;
        var key = String(env.API_KEY || '').replace(/&quot;/g, '');
        var local = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
        var fields = { dailyviews: '#daily-views', monthlyviews: '#monthly-views', totalviews: '#total-views' };

        function fill() {
            Object.keys(fields).forEach(function (path) {
                var el = $(fields[path]);
                if (!el) return;
                fetch(base + '/api/' + path)
                    .then(function (r) { return r.ok ? r.json() : null; })
                    .then(function (data) { el.textContent = data ? formatNumber(data.counter) : '—'; })
                    .catch(function () { el.textContent = '—'; });
            });
        }

        if (!base || local) {
            Object.keys(fields).forEach(function (p) { var el = $(fields[p]); if (el) el.textContent = '—'; });
            return;
        }

        fetch(base + '/api/incrementViews', {
            method: 'POST',
            headers: { 'x-api-key': key, 'Content-Type': 'application/json' }
        }).catch(function () { /* sem conexão */ }).then(fill);
    }

    /* ---------------- FAQ: "Isso ajudou?" ---------------- */
    var VOTE_KEY = 'tnd-faq-votos';

    function readVotes() {
        try { return JSON.parse(localStorage.getItem(VOTE_KEY) || '{}') || {}; } catch (e) { return {}; }
    }

    function saveVote(id, vote) {
        try {
            var votes = readVotes();
            votes[id] = vote;
            localStorage.setItem(VOTE_KEY, JSON.stringify(votes));
        } catch (e) { /* navegador sem armazenamento: o voto vale só nesta visita */ }
    }

    function showVote(box, vote) {
        $$('[data-vote]', box).forEach(function (btn) {
            btn.disabled = true;
            btn.setAttribute('aria-pressed', btn.getAttribute('data-vote') === vote ? 'true' : 'false');
        });
        var thanks = $('[data-vote-thanks]', box);
        if (!thanks) return;
        var hasGroup = box.parentNode && box.parentNode.querySelector('[data-cy="faq-group"]');
        thanks.textContent = vote === 'yes'
            ? 'Obrigado pelo retorno!'
            : 'Obrigado pelo retorno. Se a dúvida continuar, pergunte ' + (hasGroup ? 'no grupo, logo abaixo.' : 'nos grupos do WhatsApp.');
        thanks.hidden = false;
    }

    function setupFaqVote() {
        var boxes = $$('[data-faq-vote]');
        if (!boxes.length) return;
        var votes = readVotes();
        boxes.forEach(function (box) {
            var id = box.getAttribute('data-faq-vote');
            if (votes[id]) showVote(box, votes[id]);
        });

        var base = env.API_BASE_URL;
        var key = String(env.API_KEY || '').replace(/&quot;/g, '');
        var local = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

        document.addEventListener('click', function (event) {
            var btn = event.target.closest && event.target.closest('[data-vote]');
            if (!btn || btn.disabled) return;
            var box = btn.closest('[data-faq-vote]');
            if (!box) return;
            var id = box.getAttribute('data-faq-vote');
            var vote = btn.getAttribute('data-vote');
            if (readVotes()[id]) return;
            saveVote(id, vote);
            // a mesma dúvida pode aparecer duas vezes na página (ex.: Mais procuradas)
            $$('[data-faq-vote]').forEach(function (other) {
                if (other.getAttribute('data-faq-vote') === id) showVote(other, vote);
            });
            if (!base || local) return;
            fetch(base + '/api/faq/feedback', {
                method: 'POST',
                keepalive: true,
                headers: { 'x-api-key': key, 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: id, helpful: vote === 'yes' })
            }).catch(function () { /* sem conexão: o agradecimento já apareceu */ });
        });
    }

    /* ---------------- Ilustração da home: valor da glicose mudando ---------------- */
    function setupGlucoseDemo() {
        var svg = $('[data-glucose-demo]');
        if (!svg) return;
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        // [valor, inclinação da seta]: -45 sobe, 0 estável, 45 desce (sempre dentro da faixa-alvo)
        var steps = [[112, 0], [118, -45], [126, -45], [124, 0], [117, 45], [112, 0]];
        var i = 0;
        setInterval(function () {
            if (document.hidden) return;
            i = (i + 1) % steps.length;
            svg.classList.add('is-updating');
            setTimeout(function () {
                $$('[data-g-value]', svg).forEach(function (el) { el.textContent = steps[i][0]; });
                $$('[data-g-trend]', svg).forEach(function (el) { el.style.transform = 'rotate(' + steps[i][1] + 'deg)'; });
                svg.classList.remove('is-updating');
            }, 250);
        }, 3200);
    }

    /* ---------------- Aviso rápido (toast) ---------------- */
    function toast(message, tone) {
        var box = $('#toast-box');
        if (!box) {
            box = document.createElement('div');
            box.id = 'toast-box';
            box.className = 'toast-box';
            box.setAttribute('role', 'status');
            box.setAttribute('aria-live', 'polite');
            document.body.appendChild(box);
        }
        var t = document.createElement('div');
        t.className = 'toast tone-' + (tone || 'brand');
        var name = { range: 'circle-check', low: 'circle-x', high: 'circle-alert' }[tone] || 'info';
        t.innerHTML = icon(name, 'ico-sm') + '<span>' + escapeHtml(message) + '</span>';
        box.appendChild(t);
        setTimeout(function () { t.classList.add('is-out'); }, 3600);
        setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 4000);
    }

    // Ajudantes usados pelos scripts das ferramentas (QR Code, Nightscout, Quiz)
    window.TND = {
        $: $,
        $$: $$,
        icon: icon,
        escapeHtml: escapeHtml,
        storage: storage,
        copyText: copyText,
        share: share,
        flash: flash,
        toast: toast,
        openDialog: openDialog,
        closeDialog: closeDialog,
        openSearchFrom: openSearchFrom,
        formatNumber: formatNumber,
        env: env
    };

    /* ---------------- App instalável e modo offline ---------------- */
    var installPrompt = null;

    function setupInstall() {
        var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
        if (standalone) $$('[data-install-row]').forEach(function (el) { el.hidden = true; });

        var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        $$('[data-install-ios]').forEach(function (el) { el.hidden = !ios; });
        $$('[data-install-android]').forEach(function (el) { el.hidden = ios; });

        window.addEventListener('beforeinstallprompt', function (e) {
            e.preventDefault();
            installPrompt = e;
            $$('[data-install-now]').forEach(function (el) { el.hidden = false; });
        });

        window.addEventListener('appinstalled', function () {
            installPrompt = null;
            $$('[data-install-row]').forEach(function (el) { el.hidden = true; });
            closeDialog($('#install-sheet'));
            toast('Pronto! O app está na tela inicial.', 'range');
        });

        document.addEventListener('click', function (e) {
            if (e.target.closest('[data-open-install]')) {
                var more = $('#more-sheet');
                var sheet = $('#install-sheet');
                if (more && more.open) {
                    var viaHistory = history.state && history.state.tndDialog === more.id;
                    if (viaHistory) pendingOpen = sheet;
                    closeDialog(more);
                    if (!viaHistory) openDialog(sheet);
                } else {
                    openDialog(sheet);
                }
            }
            if (e.target.closest('[data-install-now]') && installPrompt) {
                installPrompt.prompt();
                installPrompt.userChoice.then(function () { installPrompt = null; }).catch(function () {});
            }
        });
    }

    function setupServiceWorker() {
        if (!('serviceWorker' in navigator)) return;
        if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('sw.js').catch(function () { /* sem modo offline */ });
        });
    }

    /* ---------------- Início ---------------- */
    function init() {
        paintThemeControls();
        markActiveNav();
        setupUnread();
        setupDialogs();
        setupItemSheet();
        setupPageFilter();
        setupSearch();
        highlightTarget();
        setupViews();
        setupFaqVote();
        setupGlucoseDemo();
        setupInstall();
        setupServiceWorker();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
