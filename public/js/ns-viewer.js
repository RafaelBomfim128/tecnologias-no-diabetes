/* Visualizador de glicemias do Nightscout: até 3 dias, em resumo, gráfico por dia,
   tabela e PDF. */
(function () {
    'use strict';

    var T = window.TND;
    var Ns = window.TNDNs;
    var NC = window.NightscoutCommon;
    var root = document.querySelector('[data-ns-viewer]');
    if (!root || !Ns || !NC) return;

    var MAX_DAYS = 3;
    var LOW = 70;
    var HIGH = 180;
    var KEYS = { start: 'nightscout_viewer_start', end: 'nightscout_viewer_end' };
    var PDF_LIBS = [
        'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
        'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'
    ];

    var formEl = T.$('[data-ns-form]', root);
    var form = Ns.setupForm(formEl);
    var checksBox = T.$('[data-results]', root);
    var checks = Ns.checklist(T.$('[data-checks]', root));
    var out = T.$('[data-viewer-results]', root);
    var counter = Ns.usage('nightscoutViewerUses', 'incrementNightscoutViewerUses', document.querySelector('[data-usage]'));
    var startInput = T.$('#dateStart', root);
    var endInput = T.$('#dateEnd', root);
    var periodError = T.$('#periodError', root);
    var chips = T.$$('[data-range]', root);
    var last = null; // { url, entries, start, end }
    var shownAt = null;
    var running = false;

    /* ---------- Datas ---------- */
    function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
    function today() { return startOfDay(new Date()); }
    function addDays(d, n) { var r = new Date(d); r.setDate(r.getDate() + n); return startOfDay(r); }
    function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    function parse(value) {
        var p = String(value || '').split('-').map(Number);
        if (p.length !== 3 || p.some(isNaN)) return null;
        return new Date(p[0], p[1] - 1, p[2]);
    }
    function daysBetween(a, b) { return Math.round((startOfDay(b) - startOfDay(a)) / 86400000); }
    function br(d) { return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); }
    function brShort(d) { return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); }

    function setRange(start, end) {
        startInput.value = iso(start);
        endInput.value = iso(end);
        syncChips();
        hideError();
    }

    function syncChips() {
        var s = parse(startInput.value);
        var e = parse(endInput.value);
        var t = today();
        chips.forEach(function (chip) {
            var n = Number(chip.dataset.range);
            var match = s && e && (
                (n === 0 && +s === +t && +e === +t) ||
                (n === 1 && +s === +addDays(t, -1) && +e === +addDays(t, -1)) ||
                (n === 3 && +s === +addDays(t, -2) && +e === +t));
            chip.setAttribute('aria-pressed', match ? 'true' : 'false');
        });
    }

    function showError(text) {
        T.$('span', periodError).textContent = text;
        periodError.hidden = false;
    }
    function hideError() { periodError.hidden = true; }

    (function initDates() {
        var t = today();
        startInput.max = endInput.max = iso(t);
        var s = parse(Ns.get(KEYS.start));
        var e = parse(Ns.get(KEYS.end));
        if (s && e && s <= e && e <= t && daysBetween(s, e) < MAX_DAYS) setRange(s, e);
        else setRange(t, t);
    }());

    chips.forEach(function (chip) {
        chip.addEventListener('click', function () {
            var t = today();
            var n = Number(chip.dataset.range);
            if (n === 0) setRange(t, t);
            else if (n === 1) setRange(addDays(t, -1), addDays(t, -1));
            else setRange(addDays(t, -2), t);
        });
    });

    // Ajusta a outra data para o período ficar válido (até 3 dias, sem datas futuras)
    startInput.addEventListener('change', function () {
        var s = parse(startInput.value);
        var e = parse(endInput.value);
        if (!s) return syncChips();
        if (s > today()) s = today();
        if (!e || e < s) e = s;
        if (daysBetween(s, e) >= MAX_DAYS) e = addDays(s, MAX_DAYS - 1);
        if (e > today()) e = today();
        setRange(s, e);
    });

    endInput.addEventListener('change', function () {
        var s = parse(startInput.value);
        var e = parse(endInput.value);
        if (!e) return syncChips();
        if (e > today()) e = today();
        if (!s || s > e) s = e;
        if (daysBetween(s, e) >= MAX_DAYS) s = addDays(e, -(MAX_DAYS - 1));
        setRange(s, e);
    });

    function readRange() {
        var s = parse(startInput.value);
        var e = parse(endInput.value);
        var t = today();
        if (!s || !e) { showError('Escolha as duas datas do período.'); return null; }
        if (s > t || e > t) { showError('Não dá para escolher datas futuras.'); return null; }
        if (s > e) { showError('A primeira data precisa ser antes da segunda.'); return null; }
        if (daysBetween(s, e) >= MAX_DAYS) { showError('Escolha no máximo ' + MAX_DAYS + ' dias.'); return null; }
        hideError();
        return { start: s, end: e };
    }

    /* ---------- Busca ---------- */
    async function run(values, range) {
        var requestState = NC.createRequestState();
        var base = Ns.apiBase();

        checks.set('url', 'run');
        await Ns.delay(250);
        var site;
        try {
            site = await NC.validateUrl(values.url, { apiBaseUrl: base, requestState: requestState, notify: Ns.notify });
        } catch (e) {
            site = { ok: false, message: 'Ocorreu um erro inesperado ao abrir o endereço do Nightscout.' };
        }
        if (!site.ok) { checks.set('url', 'fail', site.message); checks.skipAfter('url'); return null; }
        form.setUrl(site.normalizedUrl);
        checks.set('url', 'ok');

        checks.set('secret', 'run');
        await Ns.delay(250);
        var auth;
        try {
            auth = await NC.verifyApiSecret({
                baseUrl: site.normalizedUrl, apiSecret: values.secret, apiBaseUrl: base,
                requestState: requestState, notify: Ns.notify, requiredScopes: ['canRead']
            });
        } catch (e) {
            auth = { ok: false, message: 'Ocorreu um erro inesperado ao conferir a API Secret.' };
        }
        if (!auth.ok) { checks.set('secret', 'fail', auth.message); checks.skipAfter('secret'); return null; }
        checks.set('secret', 'ok');

        checks.set('period', 'run');
        var label = range.start.getTime() === range.end.getTime() ? 'em ' + br(range.start) : 'entre ' + br(range.start) + ' e ' + br(range.end);
        var found;
        try {
            found = await NC.fetchEntries({
                baseUrl: site.normalizedUrl, apiSecretHash: auth.apiSecretHash, apiBaseUrl: base,
                requestState: requestState, startDate: range.start, endDate: range.end, notify: Ns.notify
            });
        } catch (e) {
            found = { ok: false, message: 'Ocorreu um erro inesperado ao buscar as glicemias do período.' };
        }
        if (!found.ok) { checks.set('period', 'fail', found.message); return null; }
        if (!found.entries.length) { checks.set('period', 'warn', 'Não encontramos glicemias ' + label + '.'); return null; }
        checks.set('period', 'ok', found.entries.length + ' glicemias ' + label + '.');
        return { url: site.normalizedUrl, entries: found.entries, start: range.start, end: range.end };
    }

    /* ---------- Exibição ---------- */
    var TRENDS = {
        DoubleUp: { angle: -90, double: true, label: 'Subindo rápido' },
        SingleUp: { angle: -90, label: 'Subindo' },
        FortyFiveUp: { angle: -45, label: 'Subindo devagar' },
        Flat: { angle: 0, label: 'Estável' },
        FortyFiveDown: { angle: 45, label: 'Descendo devagar' },
        SingleDown: { angle: 90, label: 'Descendo' },
        DoubleDown: { angle: 90, double: true, label: 'Descendo rápido' }
    };

    function dateOf(entry) {
        if (typeof entry.date === 'number') return new Date(entry.date);
        if (entry.dateString) {
            var d = new Date(entry.dateString);
            if (!isNaN(d)) return d;
        }
        return null;
    }

    function level(v) { return v < LOW ? 'low' : v > HIGH ? 'high' : 'range'; }
    function time(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
    function pct(n, total) { return total ? Math.round((n / total) * 100) : 0; }

    function stats(entries) {
        var values = entries.map(function (e) { return e.sgv; }).filter(function (v) { return typeof v === 'number' && v > 0; });
        var n = values.length;
        if (!n) return null;
        var sum = values.reduce(function (a, b) { return a + b; }, 0);
        var low = values.filter(function (v) { return v < LOW; }).length;
        var high = values.filter(function (v) { return v > HIGH; }).length;
        return {
            n: n,
            avg: Math.round(sum / n),
            min: Math.min.apply(null, values),
            max: Math.max.apply(null, values),
            low: pct(low, n),
            high: pct(high, n),
            range: n ? 100 - pct(low, n) - pct(high, n) : 0
        };
    }

    function trendIcon(direction) {
        var t = TRENDS[direction];
        if (!t) return '<span class="trend trend--none" aria-label="Sem tendência">–</span>';
        var arrow = '<span class="trend__arrow" style="transform: rotate(' + t.angle + 'deg)">' + T.icon('arrow-right', 'ico-sm') + '</span>';
        return '<span class="trend" title="' + t.label + '" aria-label="' + t.label + '">' + arrow + (t.double ? arrow : '') + '</span>';
    }

    function groupByDay(entries) {
        var map = {};
        var order = [];
        entries.forEach(function (e) {
            var d = dateOf(e);
            if (!d) return;
            var key = iso(d);
            if (!map[key]) { map[key] = { date: startOfDay(d), entries: [] }; order.push(key); }
            map[key].entries.push(e);
        });
        return order.map(function (k) { return map[k]; });
    }

    // Gráfico do dia: faixa-alvo (70 a 180) e a curva de glicose de 0h a 24h
    function chart(day) {
        var W = 288, H = 100, MIN = 40, MAX = 400;
        function x(d) { return ((d - day.date) / 86400000) * W; }
        function y(v) { return H - ((Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN)) * H; }
        var path = '';
        var dots = { low: '', high: '' };
        var prev = null;
        day.entries.forEach(function (e) {
            if (typeof e.sgv !== 'number') return;
            var d = dateOf(e);
            var px = x(d).toFixed(1);
            var py = y(e.sgv).toFixed(1);
            path += (prev && d - prev <= 15 * 60000 ? 'L' : 'M') + px + ' ' + py;
            var lv = level(e.sgv);
            if (lv !== 'range') dots[lv] += 'M' + px + ' ' + py + 'h0';
            prev = d;
        });
        var top = y(HIGH), bottom = y(LOW);
        return '<div class="glu-chart">' +
            '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
            '<rect class="glu-chart__band" x="0" y="' + top.toFixed(1) + '" width="' + W + '" height="' + (bottom - top).toFixed(1) + '"/>' +
            '<path class="glu-chart__limit" d="M0 ' + top.toFixed(1) + 'H' + W + 'M0 ' + bottom.toFixed(1) + 'H' + W + '"/>' +
            [6, 12, 18].map(function (h) { return '<path class="glu-chart__hour" d="M' + (h * 12) + ' 0V' + H + '"/>'; }).join('') +
            '<path class="glu-chart__line" d="' + path + '"/>' +
            '<path class="glu-chart__dot glu-chart__dot--high" d="' + dots.high + '"/>' +
            '<path class="glu-chart__dot glu-chart__dot--low" d="' + dots.low + '"/>' +
            '</svg>' +
            '<span class="glu-chart__y" style="top:' + (top / H * 100).toFixed(1) + '%">' + HIGH + '</span>' +
            '<span class="glu-chart__y" style="top:' + (bottom / H * 100).toFixed(1) + '%">' + LOW + '</span>' +
            '<div class="glu-chart__x"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div>' +
            '</div>';
    }

    function weekday(d) {
        var w = d.toLocaleDateString('pt-BR', { weekday: 'long' });
        return w.charAt(0).toUpperCase() + w.slice(1);
    }

    function render(result) {
        var all = stats(result.entries);
        var days = groupByDay(result.entries);
        var same = +result.start === +result.end;
        T.$('[data-summary-meta]', out).textContent = (same ? br(result.start) : 'De ' + brShort(result.start) + ' a ' + br(result.end)) +
            ', ' + result.entries.length + ' glicemias.';

        T.$('[data-summary-stats]', out).innerHTML = all ? [
            ['Média', all.avg], ['Menor', all.min], ['Maior', all.max]
        ].map(function (s) {
            return '<div class="glu-stat"><span class="glu-stat__label">' + s[0] + '</span><span class="glu-stat__value glu--' + level(s[1]) + '">' + s[1] + '</span><span class="glu-stat__unit">mg/dL</span></div>';
        }).join('') : '';

        var tir = T.$('[data-tir]', out);
        var legend = T.$('[data-tir-legend]', out);
        if (all) {
            tir.innerHTML = ['low', 'range', 'high'].map(function (k) {
                return all[k] ? '<span class="tir__seg tir__seg--' + k + '" style="width:' + all[k] + '%"></span>' : '';
            }).join('');
            legend.innerHTML =
                '<li><span class="tir-dot tir-dot--low"></span>Abaixo de ' + LOW + ': <b>' + all.low + '%</b></li>' +
                '<li><span class="tir-dot tir-dot--range"></span>Entre ' + LOW + ' e ' + HIGH + ': <b>' + all.range + '%</b></li>' +
                '<li><span class="tir-dot tir-dot--high"></span>Acima de ' + HIGH + ': <b>' + all.high + '%</b></li>';
        }
        tir.hidden = legend.hidden = !all;

        T.$('[data-days]', out).innerHTML = days.map(function (day, i) {
            var s = stats(day.entries);
            var rows = day.entries.map(function (e) {
                var d = dateOf(e);
                var v = typeof e.sgv === 'number' ? e.sgv : null;
                return '<tr class="' + (v ? 'is-' + level(v) : '') + '"><td>' + (d ? time(d) : '—') + '</td>' +
                    '<td>' + (v ? '<b class="glu-val">' + v + '</b> <span class="glu-unit">mg/dL</span>' : 'Sem valor') + '</td>' +
                    '<td>' + trendIcon(e.direction) + '</td></tr>';
            }).join('');
            return '<section class="day" aria-labelledby="day-' + i + '">' +
                '<div class="day__head"><h3 class="day__title" id="day-' + i + '">' + weekday(day.date) + ', ' + brShort(day.date) + '</h3>' +
                '<span class="day__meta">' + day.entries.length + ' glicemias' + (s ? ', média ' + s.avg : '') + '</span></div>' +
                chart(day) +
                '<details class="day__table"' + (days.length === 1 ? ' open' : '') + '><summary>' + T.icon('table-2', 'ico-sm') + '<span>Tabela com ' + day.entries.length + ' glicemias</span>' + T.icon('chevron-down', 'day__chev') + '</summary>' +
                '<div class="glu-table-wrap"><table class="glu-table"><thead><tr><th scope="col">Horário</th><th scope="col">Glicemia</th><th scope="col">Tendência</th></tr></thead><tbody>' + rows + '</tbody></table></div></details>' +
                '</section>';
        }).join('');

        out.hidden = false;
    }

    function reset() {
        shownAt = null;
        last = null;
        checksBox.hidden = true;
        out.hidden = true;
        checks.reset();
    }

    formEl.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (running) return;
        var values = form.read();
        if (!values) return;
        var range = readRange();
        if (!range) { startInput.focus(); return; }
        form.persist({ nightscout_viewer_start: iso(range.start), nightscout_viewer_end: iso(range.end) });
        running = true;
        reset();
        checksBox.hidden = false;
        T.$('#result-title', checksBox).textContent = 'Verificando';
        form.busy(true, 'Buscando…');
        setTimeout(function () { checksBox.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
        counter.increment();
        try {
            last = await run(values, range);
        } finally {
            form.busy(false);
            running = false;
        }
        if (last) {
            checksBox.hidden = true;
            render(last);
            shownAt = Date.now();
            out.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
            T.$('#result-title', checksBox).textContent = 'Não foi possível mostrar as glicemias';
        }
    });

    /* ---------- PDF (bibliotecas carregadas só quando a pessoa pede) ---------- */
    function loadScript(src) {
        return new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = src;
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
        });
    }

    function loadPdfLibs() {
        if (window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API.autoTable) return Promise.resolve();
        return loadScript(PDF_LIBS[0]).then(function () { return loadScript(PDF_LIBS[1]); });
    }

    function drawArrow(doc, cx, cy, deg) {
        var shaft = 13, head = 6, half = 4;
        var a = deg * Math.PI / 180;
        var sx = cx - Math.cos(a) * shaft / 2, sy = cy - Math.sin(a) * shaft / 2;
        var ex = cx + Math.cos(a) * shaft / 2, ey = cy + Math.sin(a) * shaft / 2;
        var bx = ex - Math.cos(a) * head, by = ey - Math.sin(a) * head;
        doc.line(sx, sy, ex, ey);
        doc.triangle(ex, ey, bx + Math.cos(a + Math.PI / 2) * half, by + Math.sin(a + Math.PI / 2) * half,
            bx + Math.cos(a - Math.PI / 2) * half, by + Math.sin(a - Math.PI / 2) * half, 'F');
    }

    function drawTrend(doc, cell, direction) {
        var t = TRENDS[direction];
        if (!t) return;
        var cx = cell.x + cell.width / 2, cy = cell.y + cell.height / 2;
        doc.setDrawColor(37, 99, 235);
        doc.setFillColor(37, 99, 235);
        doc.setLineWidth(1.4);
        if (t.double) { drawArrow(doc, cx - 7, cy, t.angle); drawArrow(doc, cx + 7, cy, t.angle); }
        else drawArrow(doc, cx, cy, t.angle);
    }

    function savePdf(button) {
        if (!last) return;
        var label = button.querySelector('span');
        var original = label.textContent;
        label.textContent = 'Gerando…';
        button.disabled = true;
        loadPdfLibs().then(function () {
            var doc = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
            var mx = 42, top = 48, pageH = doc.internal.pageSize.getHeight();
            var width = doc.internal.pageSize.getWidth() - mx * 2;
            var all = stats(last.entries);
            var y = top;
            doc.setFont('helvetica', 'bold'); doc.setFontSize(17);
            doc.text('Glicemias do período', mx, y); y += 24;
            doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
            [
                'Período: ' + br(last.start) + ' a ' + br(last.end),
                'Total: ' + last.entries.length + ' glicemias' + (all ? '. Média ' + all.avg + ' mg/dL, menor ' + all.min + ', maior ' + all.max + '.' : '.'),
                all ? 'Abaixo de ' + LOW + ': ' + all.low + '%. Entre ' + LOW + ' e ' + HIGH + ': ' + all.range + '%. Acima de ' + HIGH + ': ' + all.high + '%.' : '',
                'Nightscout: ' + last.url
            ].filter(Boolean).forEach(function (line) {
                var lines = doc.splitTextToSize(line, width);
                doc.text(lines, mx, y);
                y += lines.length * 12 + 6;
            });
            y += 6;
            groupByDay(last.entries).forEach(function (day) {
                if (y > pageH - 120) { doc.addPage(); y = top; }
                doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
                doc.text(weekday(day.date) + ', ' + br(day.date), mx, y);
                doc.autoTable({
                    startY: y + 8,
                    columns: [{ header: 'Horário', dataKey: 'time' }, { header: 'Glicemia', dataKey: 'value' }, { header: 'Tendência', dataKey: 'trend' }],
                    body: day.entries.map(function (e) {
                        var d = dateOf(e);
                        return { time: d ? time(d) : '—', value: typeof e.sgv === 'number' ? e.sgv + ' mg/dL' : 'Sem valor', trend: e.direction || '' };
                    }),
                    margin: { left: mx, right: mx },
                    theme: 'grid',
                    headStyles: { fillColor: [239, 246, 255], textColor: [30, 58, 138], fontStyle: 'bold', lineColor: [226, 232, 240], lineWidth: 0.6 },
                    bodyStyles: { textColor: [15, 23, 42], lineColor: [226, 232, 240], lineWidth: 0.4 },
                    alternateRowStyles: { fillColor: [248, 250, 252] },
                    styles: { font: 'helvetica', fontSize: 10, cellPadding: 7, valign: 'middle' },
                    columnStyles: { 0: { cellWidth: 120 }, 2: { cellWidth: 72, halign: 'center' } },
                    didParseCell: function (h) {
                        if (h.section === 'body' && h.column.dataKey === 'trend') { h.cell.text = ['']; h.cell.styles.minCellHeight = 24; }
                    },
                    didDrawCell: function (h) {
                        if (h.section === 'body' && h.column.dataKey === 'trend') drawTrend(doc, h.cell, h.row.raw && h.row.raw.trend);
                    }
                });
                y = doc.lastAutoTable.finalY + 22;
            });
            var stamp = function (d) { return String(d.getDate()).padStart(2, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + d.getFullYear(); };
            doc.save('glicemias-nightscout-' + stamp(last.start) + '-a-' + stamp(last.end) + '.pdf');
            label.textContent = original;
            T.flash(button, 'PDF salvo', true);
        }).catch(function () {
            T.toast('Não foi possível gerar o PDF. Confira a internet e tente de novo.', 'low');
            label.textContent = original;
        }).then(function () { button.disabled = false; });
    }

    T.$('[data-pdf]', out).addEventListener('click', function (e) { savePdf(e.currentTarget); });

    Ns.resetWhenStale(180, function () { return shownAt; }, reset);
    checks.reset();
}());
