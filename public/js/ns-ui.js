/* Partes comuns do testador e do visualizador do Nightscout:
   formulário (endereço, API Secret, lembrar), lista de verificações e contador de usos.
   A comunicação com o Nightscout continua em nightscout-common.js. */
(function () {
    'use strict';

    var T = window.TND;
    var KEYS = { url: 'nightscout_url', secret: 'nightscout_secret' };

    function apiBase() { return (T.env && T.env.API_BASE_URL) || ''; }
    function apiKey() { return String((T.env && T.env.API_KEY) || '').replace(/&quot;/g, ''); }

    function get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
    function set(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* sem espaço */ } }
    function remove(key) { try { localStorage.removeItem(key); } catch (e) { /* ignora */ } }

    // Mensagens do nightscout-common.js começam com emoji (❌ ⚠️ ✅); aqui o ícone já mostra o estado
    function plain(message) {
        return String(message || '').replace(/^\s*(❌|⚠️|✅|⚠)\s*/u, '');
    }

    // Avisos do nightscout-common.js (tipo "warning" ou "error")
    function notify(message, type) {
        T.toast(plain(message), type === 'warning' ? 'high' : type === 'success' ? 'range' : 'low');
    }

    function delay(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

    /* ---------- Formulário ---------- */
    function setupForm(form, options) {
        options = options || {};
        var url = T.$('#urlInput', form);
        var secret = T.$('#apiSecretInput', form);
        var remember = T.$('#rememberData', form);
        var submit = T.$('[data-ns-submit]', form);
        var toggle = T.$('[data-toggle-secret]', form);
        var submitLabel = submit.innerHTML;

        var savedUrl = get(KEYS.url);
        var savedSecret = get(KEYS.secret);
        if (savedUrl) url.value = savedUrl;
        if (savedSecret) secret.value = savedSecret;
        if (savedUrl || savedSecret) remember.checked = true;

        toggle.addEventListener('click', function () {
            var show = secret.type === 'password';
            secret.type = show ? 'text' : 'password';
            toggle.setAttribute('aria-pressed', String(show));
            toggle.setAttribute('aria-label', show ? 'Esconder a API Secret' : 'Mostrar a API Secret');
            toggle.innerHTML = T.icon(show ? 'eye-off' : 'eye');
        });

        // Link do xDrip: https://API_SECRET@meunightscout.fly.dev/api/v1/
        function splitXdripLink() {
            var value = url.value.trim();
            if (value.indexOf('@') === -1 || !/\/api/i.test(value)) return;
            var noProtocol = value.replace(/^https?:\/\//i, '');
            var host = noProtocol.split('@')[1].split(/\/api/i)[0];
            var extracted = noProtocol.split('@')[0];
            if (!host || !extracted) return;
            url.value = 'https://' + host + '/';
            secret.value = extracted;
            clearError(secret, 'apiSecretError');
            T.toast('Separamos a API Secret do link do xDrip.', 'range');
        }

        url.addEventListener('change', splitXdripLink);
        url.addEventListener('paste', function () { setTimeout(splitXdripLink, 0); });
        url.addEventListener('input', function () { clearError(url, 'urlError'); });
        secret.addEventListener('input', function () { clearError(secret, 'apiSecretError'); });

        function showError(input, id, text) {
            var el = document.getElementById(id);
            if (text) T.$('span', el).textContent = text;
            el.hidden = false;
            input.setAttribute('aria-invalid', 'true');
            input.closest('.input-wrap').classList.add('is-invalid');
        }

        function clearError(input, id) {
            document.getElementById(id).hidden = true;
            input.removeAttribute('aria-invalid');
            input.closest('.input-wrap').classList.remove('is-invalid');
        }

        return {
            // Lê e valida os campos; retorna null se faltar algo
            read: function () {
                url.value = url.value.trim();
                secret.value = secret.value.trim();
                if (!url.value) {
                    showError(url, 'urlError');
                    url.focus();
                    return null;
                }
                if (!secret.value) {
                    showError(secret, 'apiSecretError');
                    secret.focus();
                    return null;
                }
                if (!/^https?:\/\//i.test(url.value)) url.value = 'https://' + url.value;
                return { url: url.value, secret: secret.value };
            },
            setUrl: function (value) { url.value = value; },
            remember: function () { return remember.checked; },
            persist: function (extra) {
                if (remember.checked) {
                    set(KEYS.url, url.value);
                    set(KEYS.secret, secret.value);
                    Object.keys(extra || {}).forEach(function (k) { set(k, extra[k]); });
                } else {
                    remove(KEYS.url);
                    remove(KEYS.secret);
                    Object.keys(extra || {}).forEach(function (k) { remove(k); });
                }
            },
            busy: function (on, label) {
                submit.disabled = on;
                submit.classList.toggle('is-busy', on);
                submit.innerHTML = on ? T.icon('loader-circle', 'ico-sm ico-spin') + '<span>' + (label || 'Verificando…') + '</span>' : submitLabel;
            },
            fieldError: showError
        };
    }

    /* ---------- Lista de verificações ---------- */
    var STATUS = {
        idle: { icon: 'circle-dashed', label: 'aguardando' },
        run: { icon: 'loader-circle', label: 'verificando' },
        ok: { icon: 'circle-check', label: 'certo' },
        warn: { icon: 'circle-alert', label: 'atenção' },
        fail: { icon: 'circle-x', label: 'problema' },
        skip: { icon: 'circle-dashed', label: 'não verificado' }
    };

    function checklist(list) {
        var items = T.$$('[data-check]', list);

        function item(key) { return T.$('[data-check="' + key + '"]', list); }

        function setStatus(key, status, html) {
            var li = item(key);
            if (!li) return;
            var s = STATUS[status] || STATUS.idle;
            li.dataset.status = status;
            T.$('.check__icon', li).innerHTML = T.icon(s.icon, status === 'run' ? 'ico-spin' : '');
            T.$('.check__state', li).textContent = '(' + s.label + ')';
            var msg = T.$('.check__msg', li);
            if (html) {
                msg.innerHTML = plain(html);
                msg.hidden = false;
            } else if (status !== 'skip') {
                msg.hidden = true;
                msg.innerHTML = '';
            }
        }

        return {
            reset: function () { items.forEach(function (li) { setStatus(li.dataset.check, 'idle'); }); },
            set: setStatus,
            // Marca como "não verificado" os passos depois de um que falhou
            skipAfter: function (key) {
                var after = false;
                items.forEach(function (li) {
                    if (after) setStatus(li.dataset.check, 'skip', 'Não verificado: resolva o item anterior primeiro.');
                    if (li.dataset.check === key) after = true;
                });
            },
            // Resumo em texto (para copiar ou enviar no WhatsApp)
            results: function () {
                return items.map(function (li) {
                    var msg = T.$('.check__msg', li);
                    return {
                        key: li.dataset.check,
                        status: li.dataset.status,
                        title: T.$('.check__title', li).textContent.trim(),
                        message: msg.hidden ? '' : msg.textContent.trim()
                    };
                });
            }
        };
    }

    /* ---------- Contador de usos ---------- */
    function usage(getPath, postPath, el) {
        var base = apiBase();
        function load() {
            if (!base || !el) return Promise.resolve();
            return fetch(base + '/api/' + getPath)
                .then(function (r) { return r.ok ? r.json() : null; })
                .then(function (data) {
                    if (data && data.count != null) el.textContent = 'Usado ' + T.formatNumber(data.count) + ' vezes';
                })
                .catch(function () { /* sem contador */ });
        }
        load();
        return {
            increment: function () {
                if (!base) return;
                fetch(base + '/api/' + postPath, {
                    method: 'POST',
                    headers: { 'x-api-key': apiKey(), 'Content-Type': 'application/json' }
                }).then(load).catch(function () { /* sem contador */ });
            }
        };
    }

    // Volta ao estado inicial quando a pessoa retorna à aba depois de muito tempo
    function resetWhenStale(minutes, getTime, reset) {
        document.addEventListener('visibilitychange', function () {
            var at = getTime();
            if (document.visibilityState === 'visible' && at && (Date.now() - at) / 60000 > minutes) reset();
        });
    }

    function ago(ms) {
        var min = Math.max(0, Math.round(ms / 60000));
        if (min < 60) return min === 1 ? '1 minuto' : min + ' minutos';
        var h = Math.round(min / 60);
        if (h < 48) return h === 1 ? '1 hora' : h + ' horas';
        var d = Math.round(h / 24);
        return d + ' dias';
    }

    window.TNDNs = {
        setupForm: setupForm,
        checklist: checklist,
        usage: usage,
        resetWhenStale: resetWhenStale,
        notify: notify,
        plain: plain,
        delay: delay,
        ago: ago,
        apiBase: apiBase,
        get: get,
        set: set,
        remove: remove
    };
}());
