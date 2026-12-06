/* Assistente de troca em garantia.
   Monta a mensagem no próprio aparelho; o rascunho fica guardado só neste aparelho. */
(function () {
    'use strict';

    var T = window.TND;
    var W = window.TNDWarranty;
    var root = document.querySelector('[data-warranty]');
    if (!root || !T || !W) return;

    var form = T.$('[data-warranty-form]', root);
    var result = T.$('[data-warranty-result]', root);
    var messageBox = document.getElementById('message');
    var actions = T.$('[data-actions]', root);
    var hours = T.$('[data-hours]', root);
    var intro = T.$('[data-result-intro]', root);
    var photoNote = T.$('[data-photo-note]', root);
    var support = [];
    try { support = JSON.parse(document.getElementById('support-data').textContent); } catch (e) { support = []; }

    var DRAFT_KEY = 'garantiaRascunho';
    var FIELDS = ['errorText', 'details', 'lot', 'serial', 'expiry', 'appliedOn', 'problemAt', 'store', 'patient'];

    function value(name) {
        var el = form.elements[name];
        return el ? String(el.value || '').trim() : '';
    }

    function checked(name) {
        return T.$$('input[name="' + name + '"]:checked', form).map(function (el) { return el.value; });
    }

    function current() {
        var data = { sensor: checked('sensor')[0] || '', problem: checked('problem')[0] || '', evidence: checked('evidence') };
        FIELDS.forEach(function (f) { data[f] = value(f); });
        return data;
    }

    function contactFor(sensor) {
        return support.filter(function (s) { return s.sensor === sensor; })[0] || null;
    }

    function saveDraft() {
        try { localStorage.setItem(DRAFT_KEY, JSON.stringify(current())); } catch (e) { /* sem armazenamento */ }
    }

    function restoreDraft() {
        var data = null;
        try { data = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { data = null; }
        if (!data) return;
        T.$$('input[name="sensor"], input[name="problem"], input[name="evidence"]', form).forEach(function (el) {
            var list = el.name === 'evidence' ? (data.evidence || []) : [data[el.name]];
            el.checked = list.indexOf(el.value) !== -1;
        });
        FIELDS.forEach(function (f) { if (form.elements[f] && data[f]) form.elements[f].value = data[f]; });
    }

    function syncProblemFields() {
        var problem = checked('problem')[0];
        T.$$('[data-show-for]', form).forEach(function (el) { el.hidden = el.dataset.showFor !== problem; });
    }

    function button(cls, href, iconName, label, external) {
        return '<a class="act ' + cls + ' act-block" href="' + T.escapeHtml(href) + '"' +
            (external ? ' target="_blank" rel="noopener"' : '') + '>' + T.icon(iconName, 'ico-sm') + '<span>' + T.escapeHtml(label) + '</span></a>';
    }

    // Botões na ordem: canal principal primeiro, depois os outros
    function renderActions(contact, text, subject) {
        var items = {
            whatsapp: contact.whatsapp && button('', W.whatsappUrl(contact.whatsapp.number, text), 'message-circle', 'Enviar pelo WhatsApp', true),
            phone: contact.phone && button('', contact.phone.href, 'phone', 'Ligar para ' + contact.phone.label, false),
            email: contact.email && button('', W.mailtoUrl(contact.email, subject, text), 'mail', 'Enviar por e-mail', false)
        };
        var order = [contact.primary].concat(['whatsapp', 'phone', 'email'].filter(function (k) { return k !== contact.primary; }));
        var html = order.filter(function (k) { return items[k]; }).map(function (k, i) {
            return items[k].replace('class="act ', 'class="act ' + (i === 0 ? 'act-primary' : 'act-soft'));
        }).join('');
        html += '<button type="button" class="act act-soft act-block" data-copy>' + T.icon('copy', 'ico-sm') + '<span>Copiar a mensagem</span></button>';
        if (contact.form) html += button('act-soft', contact.form, 'external-link', 'Formulário do fabricante', true);
        actions.innerHTML = html;
    }

    function introFor(contact) {
        var name = contact.company || contact.sensor;
        if (contact.primary === 'phone') return 'O atendimento da ' + name + ' é por telefone. Ligue e use a mensagem como roteiro: ela tem tudo o que vão perguntar.';
        if (contact.primary === 'email') return 'O atendimento da ' + name + ' é por e-mail, no endereço ' + contact.email + '. O botão abre o e-mail com o assunto e o texto prontos; anexe as fotos antes de enviar. Se o e-mail não abrir, copie a mensagem e envie para esse endereço.';
        return 'Confira o texto e toque no botão. A conversa com o SAC da ' + name + ' abre com a mensagem pronta.';
    }

    function showError(name, show) {
        var el = T.$('[data-error="' + name + '"]', form);
        if (el) el.hidden = !show;
    }

    function build(event) {
        if (event) event.preventDefault();
        var data = current();
        var contact = contactFor(data.sensor);
        showError('sensor', !contact);
        if (!contact) {
            T.$('input[name="sensor"]', form).focus();
            return;
        }
        var message = W.build(data);
        messageBox.value = message.text;
        intro.textContent = introFor(contact);
        renderActions(contact, message.text, message.subject);
        hours.hidden = !contact.hours;
        T.$('span', hours).textContent = contact.hours ? 'Horário: ' + contact.hours + '. Os horários não valem nos feriados.' : '';
        photoNote.hidden = !contact.whatsapp;
        result.hidden = false;
        saveDraft();
        result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Se a pessoa mudar o texto, os botões levam o texto mudado
    messageBox.addEventListener('input', function () {
        var contact = contactFor(checked('sensor')[0]);
        if (contact) renderActions(contact, messageBox.value, W.build(current()).subject);
    });

    actions.addEventListener('click', function (event) {
        if (event.target.closest('[data-copy]')) {
            T.copyText(messageBox.value).then(function () { T.toast('Mensagem copiada.', 'range'); }, function () { T.toast('Não deu para copiar. Selecione o texto e copie.', 'high'); });
        }
    });

    form.addEventListener('change', function (event) {
        if (event.target.name === 'sensor') showError('sensor', false);
        syncProblemFields();
        saveDraft();
    });
    form.addEventListener('input', saveDraft);
    form.addEventListener('submit', build);

    T.$('[data-clear]', root).addEventListener('click', function () {
        form.reset();
        try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* sem armazenamento */ }
        result.hidden = true;
        syncProblemFields();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Vindo de uma página de sensor (?sensor=Libre), já deixa o sensor marcado
    restoreDraft();
    var fromUrl = new URLSearchParams(location.search).get('sensor');
    if (fromUrl) {
        T.$$('input[name="sensor"]', form).forEach(function (el) { if (el.value === fromUrl) el.checked = true; });
    }
    syncProblemFields();
}());
