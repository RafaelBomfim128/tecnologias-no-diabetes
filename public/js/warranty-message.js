/* Assistente de troca em garantia: monta a mensagem para o SAC do sensor.
   Tudo acontece no aparelho; nada é enviado para o site.
   Usado no navegador (window.TNDWarranty) e nos testes (require). */
(function (root, factory) {
    var api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.TNDWarranty = api;
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var PROBLEMS = {
        parou: 'O sensor parou de ler antes do prazo',
        erro: 'O app mostrou uma mensagem de erro',
        descolou: 'O sensor descolou ou caiu antes do prazo',
        sangrou: 'Sangrou ou doeu muito na aplicação',
        leituras: 'As leituras ficaram muito diferentes da ponta de dedo',
        outro: 'Outro problema'
    };

    var EVIDENCE = {
        print: 'print da mensagem de erro ou do gráfico',
        caixa: 'foto da caixa, com lote e validade',
        sensor: 'foto do sensor (ainda aplicado ou do local, se caiu)',
        nota: 'nota fiscal ou comprovante da compra'
    };

    function clean(value) {
        return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    }

    // "2026-11-28" -> "28/11/2026"
    function formatDate(value) {
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(clean(value));
        return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
    }

    // "2026-11-28T14:30" -> "28/11/2026, às 14:30"
    function formatDateTime(value) {
        var date = formatDate(value);
        var m = /T(\d{2}):(\d{2})/.exec(clean(value));
        return date && m ? date + ', às ' + m[1] + ':' + m[2] : date;
    }

    function joinList(items) {
        if (items.length < 2) return items.join('');
        return items.slice(0, -1).join(', ') + ' e ' + items[items.length - 1];
    }

    // data: { sensor, problem, errorText, details, lot, serial, expiry, appliedOn, problemAt, store, patient, evidence: [] }
    function build(data) {
        var d = data || {};
        var sensor = clean(d.sensor) || 'de glicose';
        var lines = ['Olá! Quero pedir a troca em garantia de um sensor ' + sensor + '.', ''];

        var problem = PROBLEMS[d.problem];
        if (problem) lines.push('O que aconteceu: ' + problem + '.');
        if (d.problem === 'erro' && clean(d.errorText)) lines.push('Mensagem que apareceu: "' + clean(d.errorText) + '"');
        if (clean(d.details)) lines.push('Detalhes: ' + clean(d.details));

        var facts = [
            ['Lote', clean(d.lot)],
            ['Número de série', clean(d.serial)],
            ['Validade', formatDate(d.expiry)],
            ['Aplicado em', formatDate(d.appliedOn)],
            ['O problema começou em', formatDateTime(d.problemAt)],
            ['Comprado em', clean(d.store)],
            ['Nome de quem usa o sensor', clean(d.patient)]
        ].filter(function (f) { return f[1]; });

        if (facts.length) {
            if (lines[lines.length - 1] !== '') lines.push('');
            lines.push('Dados do sensor:');
            facts.forEach(function (f) { lines.push('- ' + f[0] + ': ' + f[1]); });
        }

        var evidence = (d.evidence || []).map(function (k) { return EVIDENCE[k]; }).filter(Boolean);
        if (evidence.length) {
            lines.push('');
            lines.push('Posso enviar: ' + joinList(evidence) + '.');
        }

        lines.push('');
        lines.push('Agradeço a atenção.');

        var subject = 'Troca em garantia: sensor ' + sensor + (clean(d.lot) ? ' (lote ' + clean(d.lot) + ')' : '');
        return { text: lines.join('\n'), subject: subject };
    }

    // Número do WhatsApp para o link wa.me: "(31) 2391-6280" -> "553123916280"; "0800 022 6600" -> "558000226600"
    function whatsappNumber(value) {
        var digits = String(value || '').replace(/\D/g, '');
        if (!digits) return '';
        if (/^0800\d{7}$/.test(digits)) return '55' + digits.slice(1);
        if (/^55\d{10,11}$/.test(digits)) return digits;
        if (/^\d{10,11}$/.test(digits)) return '55' + digits;
        return '';
    }

    // Número para o link de ligação: 0800 fica como está; com DDD ganha o +55
    function telHref(value) {
        var digits = String(value || '').replace(/\D/g, '');
        if (!digits) return '';
        if (/^0800/.test(digits)) return 'tel:' + digits;
        if (/^55\d{10,11}$/.test(digits)) return 'tel:+' + digits;
        return 'tel:+55' + digits;
    }

    function whatsappUrl(value, text) {
        var number = whatsappNumber(value);
        return number ? 'https://wa.me/' + number + '?text=' + encodeURIComponent(text || '') : '';
    }

    function mailtoUrl(email, subject, text) {
        var to = clean(email);
        if (!to) return '';
        return 'mailto:' + to + '?subject=' + encodeURIComponent(subject || '') + '&body=' + encodeURIComponent(text || '');
    }

    return {
        PROBLEMS: PROBLEMS,
        EVIDENCE: EVIDENCE,
        build: build,
        formatDate: formatDate,
        formatDateTime: formatDateTime,
        whatsappNumber: whatsappNumber,
        telHref: telHref,
        whatsappUrl: whatsappUrl,
        mailtoUrl: mailtoUrl
    };
}));
