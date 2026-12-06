/* Gerador de QR Code (Sibionics e Smart 2.0) para o Juggluco.
   O QR Code é desenhado aqui mesmo no aparelho, sem enviar o número para outro site. */
(function () {
    'use strict';

    var T = window.TND;
    var root = document.querySelector('[data-qr-tool]');
    if (!root || !window.TNDQrPayload || typeof window.qrcode !== 'function') return;

    var kind = root.dataset.kind;
    var fileName = root.dataset.file || 'qrcode-juggluco';
    var fields = T.$$('[data-qr-field]', root);
    var output = T.$('[data-qr-output]', root);
    var codeText = T.$('[data-qr-text]', root);
    var actions = T.$('[data-qr-actions]', root);
    var missing = T.$('[data-qr-missing]', root);
    var fullDialog = document.getElementById('qr-full');
    var fullOutput = fullDialog && T.$('[data-qr-full-output]', fullDialog);
    var current = null; // { text, qr }
    var wakeLock = null;

    function makeQr(text) {
        var qr = window.qrcode(0, 'M');
        qr.addData(text, 'Byte');
        qr.make();
        return qr;
    }

    // SVG com margem de 4 módulos (exigida pelos leitores de QR Code)
    function svgFor(qr, label) {
        var n = qr.getModuleCount();
        var m = 4;
        var size = n + m * 2;
        var d = '';
        for (var r = 0; r < n; r++) {
            for (var c = 0; c < n; c++) {
                if (qr.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
            }
        }
        return '<svg class="qr-svg" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + T.escapeHtml(label) +
            '" shape-rendering="crispEdges"><rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
    }

    function canvasFor(qr, px) {
        var n = qr.getModuleCount();
        var m = 4;
        var canvas = document.createElement('canvas');
        canvas.width = canvas.height = (n + m * 2) * px;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#000';
        for (var r = 0; r < n; r++) {
            for (var c = 0; c < n; c++) {
                if (qr.isDark(r, c)) ctx.fillRect((c + m) * px, (r + m) * px, px, px);
            }
        }
        return canvas;
    }

    // Mostra o número digitado em blocos, para conferir com a caixa
    function grouped(values) {
        return values.map(function (v, i) {
            var blocks = v.match(/.{1,4}/g) || [];
            var text = blocks.join(' ');
            return (kind === 'sibionics' && i === 0) ? '(' + v + ')' : text;
        }).join(' ');
    }

    function update() {
        var values = [];
        var left = 0;
        var typed = 0;
        fields.forEach(function (input) {
            var len = Number(input.dataset.len);
            var clean = window.TNDQrPayload.clean(input.value).slice(0, len);
            values.push(clean);
            typed += clean.length;
            left += Math.max(0, len - clean.length);
            var box = input.closest('.code-field');
            box.classList.toggle('is-complete', clean.length === len);
            var count = T.$('[data-qr-count]', box);
            if (count) count.textContent = clean.length === len ? 'Completo' : clean.length + ' de ' + len;
        });

        var text = window.TNDQrPayload.build(kind, values);
        if (!text) {
            current = null;
            root.classList.remove('has-qr');
            output.innerHTML = '<div class="qr-empty">' + T.icon('qr-code', 'ico-xl') +
                '<p>O QR Code aparece aqui quando o número estiver completo.</p></div>';
            if (missing) {
                missing.hidden = left === 0 || typed === 0;
                missing.textContent = left === 1 ? 'Falta 1 caractere' : 'Faltam ' + left + ' caracteres';
            }
            codeText.hidden = true;
            actions.hidden = true;
            return;
        }

        var qr = makeQr(text);
        current = { text: text, qr: qr };
        root.classList.add('has-qr');
        output.innerHTML = svgFor(qr, 'QR Code para escanear no Juggluco');
        if (missing) missing.hidden = true;
        codeText.innerHTML = 'Número usado: <b>' + T.escapeHtml(grouped(values)) + '</b>';
        codeText.hidden = false;
        actions.hidden = false;
    }

    fields.forEach(function (input, i) {
        input.addEventListener('input', function () {
            var len = Number(input.dataset.len);
            var clean = window.TNDQrPayload.clean(input.value);
            // Colou o número inteiro no primeiro campo (Sibionics): divide entre os campos
            if (clean.length > len && fields[i + 1]) {
                input.value = clean.slice(0, len);
                fields[i + 1].value = clean.slice(len, len + Number(fields[i + 1].dataset.len));
                fields[i + 1].focus();
            } else if (clean.length > len) {
                input.value = clean.slice(0, len);
            } else if (input.value !== clean) {
                input.value = clean;
            }
            update();
            if (clean.length === len && fields[i + 1] && document.activeElement === input) fields[i + 1].focus();
        });
    });

    // Tela cheia: QR grande em fundo branco e tela acesa (quando o aparelho permite)
    function requestWakeLock() {
        if (!('wakeLock' in navigator)) return;
        navigator.wakeLock.request('screen').then(function (lock) { wakeLock = lock; }).catch(function () { /* sem permissão */ });
    }

    T.$('[data-qr-full]', root).addEventListener('click', function () {
        if (!current || !fullDialog) return;
        fullOutput.innerHTML = svgFor(current.qr, 'QR Code em tela cheia');
        T.openDialog(fullDialog);
        requestWakeLock();
    });

    if (fullDialog) {
        fullDialog.addEventListener('close', function () {
            if (wakeLock) { wakeLock.release().catch(function () {}); wakeLock = null; }
        });
    }

    function pngBlob(callback) {
        var canvas = canvasFor(current.qr, 12);
        if (canvas.toBlob) canvas.toBlob(callback, 'image/png');
        else callback(null);
    }

    T.$('[data-qr-download]', root).addEventListener('click', function (e) {
        if (!current) return;
        var button = e.currentTarget;
        var a = document.createElement('a');
        a.href = canvasFor(current.qr, 12).toDataURL('image/png');
        a.download = fileName + '.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        T.flash(button, 'Baixada', true);
    });

    // Enviar a imagem (WhatsApp etc.) quando o aparelho permite compartilhar arquivos
    var sendBtn = T.$('[data-qr-send]', root);
    if (sendBtn && navigator.canShare && window.File) {
        try {
            if (navigator.canShare({ files: [new File([''], 'teste.png', { type: 'image/png' })] })) sendBtn.hidden = false;
        } catch (err) { /* sem suporte */ }
        sendBtn.addEventListener('click', function () {
            if (!current) return;
            pngBlob(function (blob) {
                if (!blob) return;
                var file = new File([blob], fileName + '.png', { type: 'image/png' });
                navigator.share({ files: [file], title: document.title }).catch(function () { /* cancelado */ });
            });
        });
    }

    T.$('[data-qr-clear]', root).addEventListener('click', function () {
        fields.forEach(function (input) { input.value = ''; });
        update();
        fields[0].focus();
    });

    var sharePage = T.$('[data-share-page]', root);
    if (sharePage) {
        sharePage.addEventListener('click', function () {
            T.share({ title: document.title, text: 'Abra este link no outro aparelho para gerar o QR Code:', url: location.href.split('#')[0] });
        });
    }

    update();
}());
