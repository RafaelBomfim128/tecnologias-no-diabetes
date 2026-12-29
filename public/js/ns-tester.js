/* Testador de Nightscout: verifica, em ordem, endereço, API Secret, glicemias
   recentes, espaço do banco de dados e bateria dos aparelhos. */
(function () {
    'use strict';

    var T = window.TND;
    var Ns = window.TNDNs;
    var NC = window.NightscoutCommon;
    var root = document.querySelector('[data-ns-tester]');
    if (!root || !Ns || !NC) return;

    var form = Ns.setupForm(T.$('[data-ns-form]', root));
    var results = T.$('[data-results]', root);
    var checks = Ns.checklist(T.$('[data-checks]', root));
    var counter = Ns.usage('nightscoutTesterUses', 'incrementNightscoutTesterUses', document.querySelector('[data-usage]'));
    var verdict = T.$('[data-verdict]', root);
    var DB_HELP = 'https://tecnologiasnodiabetes.com.br/apagando-banco-de-dados-nightscout';
    var testedAt = null;
    var running = false;

    function getJson(url, requestState) {
        return NC.fetchWithTimeout(url, requestState, Ns.apiBase(), { method: 'GET' })
            .then(function (response) {
                if (!response || !response.ok || response.status !== 200) {
                    var err = new Error('HTTP ' + (response && response.status));
                    err.http = true;
                    throw err;
                }
                return response.json().catch(function () {
                    var err = new Error('JSON');
                    err.json = true;
                    throw err;
                });
            });
    }

    async function run(values) {
        var requestState = NC.createRequestState();
        var base = Ns.apiBase();

        // 1. O Nightscout abre
        checks.set('url', 'run');
        await Ns.delay(300);
        var site;
        try {
            site = await NC.validateUrl(values.url, { apiBaseUrl: base, requestState: requestState, notify: Ns.notify });
        } catch (e) {
            site = { ok: false, message: 'Ocorreu um erro inesperado ao abrir o endereço do Nightscout.' };
        }
        if (!site.ok) {
            checks.set('url', 'fail', site.message);
            checks.skipAfter('url');
            return;
        }
        form.setUrl(site.normalizedUrl);
        checks.set('url', 'ok', 'Endereço: ' + T.escapeHtml(site.normalizedUrl));
        var url = site.normalizedUrl;

        // 2. A API Secret está certa
        checks.set('secret', 'run');
        await Ns.delay(300);
        var auth;
        try {
            auth = await NC.verifyApiSecret({ baseUrl: url, apiSecret: values.secret, apiBaseUrl: base, requestState: requestState, notify: Ns.notify });
        } catch (e) {
            auth = { ok: false, message: 'Ocorreu um erro inesperado ao conferir a API Secret.' };
        }
        if (!auth.ok) {
            checks.set('secret', 'fail', auth.message);
            checks.skipAfter('secret');
            return;
        }
        checks.set('secret', 'ok');
        var hash = auth.apiSecretHash;

        // 3. Glicemias recentes
        checks.set('recent', 'run');
        await Ns.delay(300);
        try {
            var entries = await getJson(new URL('/api/v1/entries.json?count=1&secret=' + hash, url).href, requestState);
            var last = entries && entries[0] && entries[0].date;
            if (!last) {
                checks.set('recent', 'warn', 'Não encontramos nenhuma glicemia salva no seu Nightscout.');
            } else {
                var diff = Date.now() - last;
                if (diff / 60000 < 15) checks.set('recent', 'ok', 'A última chegou há ' + Ns.ago(diff) + '.');
                else checks.set('recent', 'fail', 'A última glicemia chegou há ' + Ns.ago(diff) + '. Confira o app que envia os dados (xDrip, Juggluco, AAPS…) e a internet do celular.');
            }
        } catch (e) {
            checks.set('recent', 'fail', e.json ? 'Não foi possível ler a resposta com as glicemias.' : 'Ocorreu um erro ao buscar as glicemias recentes.');
            checks.skipAfter('recent');
            return;
        }

        // 4. Espaço no banco de dados
        checks.set('db', 'run');
        await Ns.delay(300);
        try {
            var dbUrl = new URL('/api/v2/properties/dbsize?secret=' + hash, url).href;
            var data = await getJson(dbUrl, requestState);
            if (!data || !data.dbsize) {
                // Às vezes a primeira resposta vem vazia
                await Ns.delay(1000);
                data = await getJson(dbUrl, requestState).catch(function () { return data; });
            }
            var used = data && data.dbsize && data.dbsize.dataPercentage;
            if (used === undefined || used === null) {
                checks.set('db', 'warn', 'Não foi possível descobrir quanto do banco de dados está ocupado.');
            } else {
                used = parseInt(used, 10);
                var help = ' <a href="' + DB_HELP + '" target="_blank" rel="noopener">Veja como liberar espaço</a>.';
                if (used >= 100) checks.set('db', 'fail', 'O banco de dados está cheio (' + used + '% usado). Assim, as glicemias novas não são salvas.' + help);
                else if (used >= 70) checks.set('db', 'warn', used + '% do banco de dados já está ocupado e logo vai encher.' + help);
                else checks.set('db', 'ok', used + '% usado.');
            }
        } catch (e) {
            checks.set('db', 'fail', e.json ? 'Não foi possível ler o espaço do banco de dados.' : 'Ocorreu um erro ao buscar o espaço do banco de dados.');
            checks.skipAfter('db');
            return;
        }

        // 5. Bateria dos aparelhos conectados
        checks.set('battery', 'run');
        await Ns.delay(300);
        try {
            var status = await getJson(new URL('/api/v1/devicestatus?secret=' + hash, url).href, requestState);
            var byDevice = {};
            (status || []).forEach(function (item) {
                if (item.uploader && item.uploader.battery && !byDevice[item.device]) byDevice[item.device] = item;
            });
            var devices = Object.keys(byDevice);
            if (!devices.length) {
                checks.set('battery', 'fail', 'Não encontramos dados de bateria dos aparelhos conectados ao Nightscout.');
                return;
            }
            var low = [];
            var lines = devices.slice(0, 4).map(function (name) {
                var item = byDevice[name];
                var minutes = Math.round((Date.now() - new Date(item.created_at)) / 60000);
                if (item.uploader.battery < 30) {
                    low.push('"' + T.escapeHtml(name) + '" está com ' + item.uploader.battery + '% de bateria' +
                        (minutes > 60 ? ' (informação de ' + Ns.ago(minutes * 60000) + ' atrás)' : '') + '.');
                }
                return T.escapeHtml(shortName(name)) + ': ' + item.uploader.battery + '%';
            });
            if (low.length) checks.set('battery', 'warn', low.join('<br>'));
            else checks.set('battery', 'ok', lines.join(' · '));
        } catch (e) {
            checks.set('battery', 'fail', e.json ? 'Não foi possível ler os dados de bateria.' : 'Ocorreu um erro ao buscar os dados de bateria dos aparelhos.');
        }
    }

    // "openaps://Pixel 7" -> "Pixel 7"
    function shortName(name) {
        return String(name || 'Aparelho').replace(/^[a-z]+:\/\//i, '');
    }

    function showVerdict() {
        var list = checks.results();
        var fails = list.filter(function (r) { return r.status === 'fail'; }).length;
        var warns = list.filter(function (r) { return r.status === 'warn'; }).length;
        var tone = fails ? 'low' : warns ? 'high' : 'range';
        var title = fails
            ? (fails === 1 ? 'Encontramos 1 problema' : 'Encontramos ' + fails + ' problemas')
            : warns ? (warns === 1 ? 'Funciona, mas tem um ponto de atenção' : 'Funciona, mas tem ' + warns + ' pontos de atenção') : 'Tudo certo com o seu Nightscout';
        var text = fails
            ? 'Veja o que aparece em vermelho acima. Se precisar, mande o resultado no grupo da comunidade.'
            : warns ? 'O Nightscout está funcionando. Veja ' + (warns === 1 ? 'o item' : 'os itens') + ' em amarelo acima.'
                : 'Se algo ainda parece errado, provavelmente é uma configuração dentro dos aplicativos.';
        verdict.className = 'verdict tone-' + tone;
        T.$('[data-verdict-icon]', verdict).innerHTML = T.icon(fails ? 'circle-x' : warns ? 'circle-alert' : 'circle-check', 'ico-lg');
        T.$('[data-verdict-title]', verdict).textContent = title;
        T.$('[data-verdict-text]', verdict).textContent = text;
        verdict.hidden = false;
        T.$$('[data-verdict-actions]', root).forEach(function (el) { el.hidden = false; });
    }

    function resultText() {
        var mark = { ok: '✅', warn: '⚠️', fail: '❌', skip: '➖', idle: '➖', run: '➖' };
        var when = new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        var lines = ['Teste do meu Nightscout (' + when + '):'];
        checks.results().forEach(function (r) {
            lines.push(mark[r.status] + ' ' + r.title + (r.message && r.status !== 'ok' ? ': ' + r.message : ''));
        });
        return lines.join('\n');
    }

    function reset() {
        testedAt = null;
        results.hidden = true;
        verdict.hidden = true;
        T.$$('[data-verdict-actions]', root).forEach(function (el) { el.hidden = true; });
        checks.reset();
    }

    T.$('[data-ns-form]', root).addEventListener('submit', async function (e) {
        e.preventDefault();
        if (running) return;
        var values = form.read();
        if (!values) return;
        form.persist();
        running = true;
        reset();
        results.hidden = false;
        form.busy(true, 'Testando…');
        setTimeout(function () { results.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
        counter.increment();
        try {
            await run(values);
        } finally {
            showVerdict();
            testedAt = Date.now();
            form.busy(false);
            running = false;
        }
    });

    T.$('[data-copy-result]', root).addEventListener('click', function (e) {
        var button = e.currentTarget;
        T.copyText(resultText()).then(function () { T.flash(button, 'Copiado!', true); }, function () { T.toast('Não foi possível copiar.', 'low'); });
    });

    T.$('[data-share-result]', root).addEventListener('click', function () {
        window.open('https://wa.me/?text=' + encodeURIComponent(resultText()), '_blank', 'noopener');
    });

    Ns.resetWhenStale(15, function () { return testedAt; }, reset);
    checks.reset();
}());
