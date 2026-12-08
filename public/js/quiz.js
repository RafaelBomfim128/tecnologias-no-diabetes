/* Quiz do diabetes, com dois quizzes: Diabetes e Tecnologias no diabetes.
   A pessoa escolhe o quiz; as 10 perguntas vêm só dele (3 fáceis, 3 médias, 3 difíceis e 1 muito difícil).
   O ranking é separado por quiz. Com o backend antigo (sem ranking por quiz), mostra o ranking único. */
(function () {
    'use strict';

    var T = window.TND;
    var root = document.querySelector('[data-quiz]');
    if (!root || !T) return;

    var env = T.env || {};
    var apiBaseUrl = env.API_BASE_URL;
    var apiKey = String(env.API_KEY || '').replace(/&quot;/g, '');

    // A chave abaixo NÃO é um dado confidencial (o arquivo de perguntas só fica embaralhado)
    var key = 'DCC52255D8D31EE38548E7F5B4BB4ABC';
    var obfusKey = 17;

    var DIFFICULTY_POINTS = { 'Fácil': 7, 'Médio': 10, 'Difícil': 12, 'Muito difícil': 13 };
    var CATEGORIES = {
        diabetes: { name: 'Quiz de diabetes', share: 'no Quiz sobre Diabetes' },
        tecnologias: { name: 'Quiz de tecnologias no diabetes', share: 'no Quiz de Tecnologias no Diabetes' }
    };
    var LEVEL_CLASS = { 'Fácil': 'easy', 'Médio': 'medium', 'Difícil': 'hard', 'Muito difícil': 'very-hard' };

    var questions = [];
    var answers = [];
    var history = [];
    var current = 0;
    var correctCount = 0;
    var score = 0;
    var totalQuestionsCount = 0;
    var answered = false;
    var lastSubmitted = null;
    var category = 'diabetes';        // quiz escolhido na tela inicial
    var playingCategory = 'diabetes'; // quiz da rodada em andamento
    var rankCategory = 'diabetes';    // quiz mostrado no ranking
    var rankingByCategory = null;     // { diabetes: { daily, monthly }, tecnologias: {...} }
    var rankingAll = { daily: [], monthly: [] }; // backend antigo: ranking único

    try {
        var savedCategory = localStorage.getItem('quizCategory');
        if (CATEGORIES[savedCategory]) category = savedCategory;
    } catch (e) { /* sem acesso ao armazenamento */ }
    rankCategory = category;

    function $(id) { return document.getElementById(id); }
    function fmt(n) { return Number(n).toFixed(1).replace('.', ','); }

    function show(screen) {
        T.$$('[data-screen]', root).forEach(function (s) { s.hidden = s.dataset.screen !== screen; });
    }

    function showError(message) {
        $('error-message').textContent = message || 'Ocorreu um erro inesperado. Tente de novo em alguns minutos.';
        show('error');
    }

    if (!apiBaseUrl || !apiKey) {
        showError('O quiz está indisponível no momento. Tente de novo mais tarde.');
    }

    /* ---------------- Ranking ---------------- */
    function dateLabel(iso, daily) {
        var d = new Date(iso);
        if (isNaN(d)) return '';
        var time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        return daily ? 'às ' + time : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ', ' + time;
    }

    function populateRanking(source, id, daily) {
        var ol = $(id);
        var list = (source || []).slice();
        list.sort(function (a, b) {
            if (b.score !== a.score) return b.score - a.score;
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });
        if (!list.length) {
            ol.innerHTML = '<li class="rank__empty">' + (daily ? 'Ninguém jogou hoje ainda. Seja a primeira pessoa no ranking!' : 'Ninguém jogou este mês ainda.') + '</li>';
            return;
        }
        ol.innerHTML = list.map(function (p, i) {
            var me = lastSubmitted && (!rankingByCategory || lastSubmitted.category === rankCategory) &&
                p.name === lastSubmitted.name && Math.abs(p.score - lastSubmitted.score) < 0.05;
            return '<li class="rank__row' + (i < 3 ? ' rank__row--top' : '') + (me ? ' is-me' : '') + '">' +
                '<span class="rank__pos rank__pos--' + (i + 1) + '">' + (i + 1) + '</span>' +
                '<span class="rank__who"><span class="rank__name">' + T.escapeHtml(p.name) + (me ? ' <span class="tag tag-new">Você</span>' : '') + '</span>' +
                '<span class="rank__sub">' + p.correct_count + (p.correct_count === 1 ? ' acerto, ' : ' acertos, ') + dateLabel(p.created_at, daily) + '</span></span>' +
                '<span class="rank__score">' + fmt(p.score) + '<small>pts</small></span></li>';
        }).join('');
    }

    function renderRanking() {
        var data = rankingByCategory ? (rankingByCategory[rankCategory] || {}) : rankingAll;
        populateRanking(data.daily, 'daily-ranking', true);
        populateRanking(data.monthly, 'monthly-ranking', false);
    }

    function setRankCategory(cat) {
        if (!CATEGORIES[cat]) return;
        rankCategory = cat;
        T.$$('[data-rank-cat]', root).forEach(function (b) {
            b.setAttribute('aria-selected', b.dataset.rankCat === cat ? 'true' : 'false');
        });
        if (rankingByCategory) renderRanking();
    }

    function loadRanking() {
        return fetch(apiBaseUrl + '/api/quiz/ranking?categorias=1', {
            method: 'GET',
            headers: { 'content-type': 'application/json', 'x-api-key': apiKey }
        }).then(function (response) {
            if (!response.ok) throw new Error('ranking ' + response.status);
            return response.json();
        }).then(function (data) {
            if (data && data.categorias) {
                rankingByCategory = data.categorias;
                $('rank-cats').hidden = false;
            } else {
                rankingByCategory = null;
                rankingAll = { daily: (data && data.daily) || [], monthly: (data && data.monthly) || [] };
                $('rank-cats').hidden = true;
            }
            renderRanking();
        }).catch(function (error) {
            console.error('Erro ao carregar ranking', error);
            ['daily-ranking', 'monthly-ranking'].forEach(function (id) {
                $(id).innerHTML = '<li class="rank__empty">Não foi possível carregar o ranking agora.</li>';
            });
        });
    }

    T.$$('#rank-period .seg__btn', root).forEach(function (tab) {
        tab.addEventListener('click', function () {
            T.$$('#rank-period .seg__btn', root).forEach(function (t) {
                var on = t === tab;
                t.setAttribute('aria-selected', on ? 'true' : 'false');
                $(t.getAttribute('aria-controls')).hidden = !on;
            });
        });
    });

    T.$$('[data-rank-cat]', root).forEach(function (tab) {
        tab.addEventListener('click', function () { setRankCategory(tab.dataset.rankCat); });
    });

    /* ---------------- Escolha do quiz ---------------- */
    var pickButtons = T.$$('[data-quiz-category]', root);

    function selectCategory(cat, focus) {
        if (!CATEGORIES[cat]) return;
        category = cat;
        pickButtons.forEach(function (b) {
            var on = b.dataset.quizCategory === cat;
            b.setAttribute('aria-checked', on ? 'true' : 'false');
            b.tabIndex = on ? 0 : -1;
            if (on && focus) b.focus();
        });
        try { localStorage.setItem('quizCategory', cat); } catch (e) { /* sem acesso ao armazenamento */ }
        setRankCategory(cat);
    }

    pickButtons.forEach(function (b, i) {
        b.addEventListener('click', function () { selectCategory(b.dataset.quizCategory); });
        // Setas trocam a opção, como em qualquer grupo de opções
        b.addEventListener('keydown', function (e) {
            var step = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            var next = pickButtons[(i + step + pickButtons.length) % pickButtons.length];
            selectCategory(next.dataset.quizCategory, true);
        });
    });
    selectCategory(category);

    /* ---------------- Perguntas ---------------- */
    function getRandomItems(array, numItems) {
        return array.slice().sort(function () { return Math.random() - 0.5; }).slice(0, numItems);
    }

    // Prioriza perguntas nunca respondidas, depois as erradas e por fim as certas
    function getTenQuestionsFiltered(array) {
        var saved;
        try { saved = JSON.parse(localStorage.getItem('answersQuiz')) || []; } catch (e) { saved = []; }
        var idsIncorrect = Array.isArray(saved) ? saved.filter(function (i) { return i.result === 'incorrect'; }).map(function (i) { return i.id; }) : [];
        var idsCorrect = Array.isArray(saved) ? saved.filter(function (i) { return i.result === 'correct'; }).map(function (i) { return i.id; }) : [];

        function pick(list, needed) {
            var unanswered = list.filter(function (q) { return idsCorrect.indexOf(q.id) === -1 && idsIncorrect.indexOf(q.id) === -1; });
            var incorrect = list.filter(function (q) { return idsIncorrect.indexOf(q.id) !== -1; });
            var correct = list.filter(function (q) { return idsCorrect.indexOf(q.id) !== -1; });
            var selected = getRandomItems(unanswered, needed);
            if (selected.length < needed) selected = selected.concat(getRandomItems(incorrect, needed - selected.length));
            if (selected.length < needed) selected = selected.concat(getRandomItems(correct, needed - selected.length));
            return selected;
        }

        // Perguntas sem o campo "quiz" (arquivo gerado pela versão antiga) são do quiz de diabetes
        var pool = array.filter(function (q) { return (q.quiz || 'diabetes') === playingCategory; });
        function level(name) { return pool.filter(function (q) { return q.difficulty === name; }); }

        var finalSelection = [].concat(
            pick(level('Fácil'), 3),
            pick(level('Médio'), 3),
            pick(level('Difícil'), 3),
            pick(level('Muito difícil'), 1)
        );
        totalQuestionsCount = finalSelection.length;
        return finalSelection;
    }

    function fetchAndDecryptQuestions() {
        return fetch('./encrypted-questions.json').then(function (r) { return r.json(); }).then(function (json) {
            var decrypted = window.CryptoJS.AES.decrypt(json.data, key);
            return getTenQuestionsFiltered(JSON.parse(decrypted.toString(window.CryptoJS.enc.Utf8)));
        });
    }

    function fetchStartQuiz() {
        var body = { questions: questions.map(function (q) { return { id: q.id }; }), category: playingCategory };
        return fetch(apiBaseUrl + '/api/quiz/start-quiz', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
            body: JSON.stringify(body)
        }).then(function (response) {
            if (!response.ok) throw new Error('start ' + response.status);
            return response.json();
        }).then(function (data) {
            // Guardados para enviar junto com o resultado
            sessionStorage.setItem('sessionID', data.sessionID);
            sessionStorage.setItem('signature', data.signature);
        });
    }

    function resetVariables() {
        current = 0;
        correctCount = 0;
        score = 0;
        questions = [];
        answers = [];
        history = [];
    }

    function startQuiz() {
        var button = $('quiz-start-button');
        resetVariables();
        playingCategory = category;
        button.disabled = true;
        button.innerHTML = T.icon('loader-circle', 'ico-sm ico-spin') + '<span>Carregando…</span>';
        fetchAndDecryptQuestions()
            .then(function (list) {
                questions = list;
                // O servidor só aceita rodadas de 10 perguntas
                if (!questions || questions.length < 10) throw new Error('poucas perguntas');
                return fetchStartQuiz();
            })
            .then(function () {
                $('total-questions').textContent = totalQuestionsCount;
                $('total-score').textContent = '0';
                show('question');
                loadQuestion();
            })
            .catch(function (error) {
                console.error('Erro ao iniciar quiz', error);
                showError(error && error.message === 'poucas perguntas'
                    ? 'Este quiz ainda não tem perguntas suficientes. Escolha o outro quiz.'
                    : 'Não foi possível começar o quiz. Confira a internet e tente de novo.');
            })
            .then(function () {
                button.disabled = false;
                button.innerHTML = T.icon('play', 'ico-sm') + '<span>Começar o quiz</span>';
            });
    }

    function renderProgress() {
        var html = '';
        for (var i = 0; i < totalQuestionsCount; i++) {
            var cls = i < history.length ? (history[i] ? 'is-correct' : 'is-wrong') : i === current ? 'is-current' : '';
            html += '<li class="' + cls + '"></li>';
        }
        $('quiz-progress').innerHTML = html;
    }

    function correctKeys(q) { return q.alternatives.filter(function (a) { return a.isCorrect; }); }

    function loadQuestion() {
        answered = false;
        var q = questions[current];
        var multiple = correctKeys(q).length > 1;
        var pts = DIFFICULTY_POINTS[q.difficulty];

        $('current-question').textContent = current + 1;
        renderProgress();
        var pill = $('question-difficulty');
        pill.className = 'lvl-pill lvl--' + (LEVEL_CLASS[q.difficulty] || 'medium');
        pill.textContent = q.difficulty;
        $('question-worth').textContent = 'vale ' + pts + ' pontos';
        $('question-category').textContent = CATEGORIES[playingCategory].name;
        $('question-category').hidden = false;
        $('quiz-question-text').textContent = q.question;
        $('quiz-multi').hidden = !multiple;

        var opts = $('quiz-options');
        opts.dataset.multiple = multiple ? 'true' : 'false';
        opts.innerHTML = q.alternatives.map(function (a, i) {
            return '<button type="button" class="opt" aria-pressed="false" data-index="' + i + '">' +
                '<span class="opt__key">' + T.escapeHtml(a.key || String.fromCharCode(65 + i)) + '</span>' +
                '<span class="opt__text">' + T.escapeHtml(a.value) + '</span>' +
                '<span class="opt__mark" aria-hidden="true"></span></button>';
        }).join('');

        $('quiz-feedback').hidden = true;
        $('submit-answer').hidden = false;
        $('submit-answer').disabled = true;
        $('next-question').hidden = true;

        root.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(function () { $('quiz-question-text').focus({ preventScroll: true }); }, 300);
    }

    $('quiz-options').addEventListener('click', function (e) {
        var opt = e.target.closest('.opt');
        if (!opt || answered) return;
        var multiple = this.dataset.multiple === 'true';
        var on = opt.getAttribute('aria-pressed') !== 'true';
        if (!multiple) T.$$('.opt', this).forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
        opt.setAttribute('aria-pressed', on ? 'true' : 'false');
        $('submit-answer').disabled = !T.$$('.opt[aria-pressed="true"]', this).length;
    });

    // Pontuação proporcional; cada alternativa errada marcada tira 25% do valor da pergunta
    function calculateScore(difficulty, selectedTexts, correctAnswers) {
        var maxPoints = DIFFICULTY_POINTS[difficulty];
        var correctSelected = selectedTexts.filter(function (a) { return correctAnswers.indexOf(a) !== -1; }).length;
        var incorrectSelected = selectedTexts.length - correctSelected;
        var calculated = (correctSelected / correctAnswers.length) * maxPoints;
        calculated -= incorrectSelected * maxPoints * 0.25;
        var gained = Math.max(0, calculated);
        score += gained;
        $('total-score').textContent = fmt(score);
        return { gained: gained, max: maxPoints };
    }

    function submitAnswer() {
        if (answered) return;
        var q = questions[current];
        var buttons = T.$$('.opt', $('quiz-options'));
        var selected = buttons.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; });
        if (!selected.length) return;

        var correctAnswers = correctKeys(q).map(function (a) { return a.value.trim(); });
        if (correctAnswers.length === 1 && selected.length > 1) {
            T.toast('Esta pergunta tem só uma resposta certa.', 'high');
            return;
        }

        answered = true;
        var selectedTexts = selected.map(function (b) { return q.alternatives[Number(b.dataset.index)].value.trim(); });
        var allCorrect = correctAnswers.every(function (a) { return selectedTexts.indexOf(a) !== -1; }) &&
            selectedTexts.every(function (a) { return correctAnswers.indexOf(a) !== -1; });
        var result = calculateScore(q.difficulty, selectedTexts, correctAnswers);

        buttons.forEach(function (b) {
            var text = q.alternatives[Number(b.dataset.index)].value.trim();
            var isRight = correctAnswers.indexOf(text) !== -1;
            var picked = b.getAttribute('aria-pressed') === 'true';
            b.classList.add('is-locked');
            b.disabled = true;
            if (isRight && picked) b.classList.add('is-correct');
            else if (!isRight && picked) b.classList.add('is-wrong');
            else if (isRight) b.classList.add('is-missed');
            var mark = b.querySelector('.opt__mark');
            if (isRight) mark.innerHTML = T.icon('circle-check', 'ico-sm');
            else if (picked) mark.innerHTML = T.icon('circle-x', 'ico-sm');
        });

        if (allCorrect) correctCount++;
        answers.push({ id: q.id, result: allCorrect ? 'correct' : 'incorrect' });
        history.push(allCorrect);
        renderProgress();

        var feedback = $('quiz-feedback');
        var gained = '+' + fmt(result.gained) + ' pontos';
        feedback.className = 'quiz-feedback tone-' + (allCorrect ? 'range' : result.gained > 0 ? 'high' : 'low');
        feedback.innerHTML =
            '<p class="quiz-feedback__title">' + T.icon(allCorrect ? 'circle-check' : result.gained > 0 ? 'circle-alert' : 'circle-x', 'ico-sm') +
            '<span>' + (allCorrect ? 'Acertou! ' : result.gained > 0 ? 'Quase! ' : 'Não foi dessa vez. ') + gained + '</span></p>' +
            (allCorrect ? '' : '<p class="quiz-feedback__answer">' + (correctAnswers.length > 1 ? 'Respostas certas: ' : 'Resposta certa: ') +
                '<b>' + T.escapeHtml(correctAnswers.join('; ')) + '</b></p>') +
            (q.explanation ? '<p class="quiz-feedback__text">' + T.escapeHtml(q.explanation) + '</p>' : '');
        feedback.hidden = false;

        $('submit-answer').hidden = true;
        var next = $('next-question');
        next.hidden = false;
        T.$('span', next).textContent = current + 1 === totalQuestionsCount ? 'Ver meu resultado' : 'Próxima pergunta';
        setTimeout(function () { feedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 60);
    }

    function loadNextQuestion() {
        current++;
        if (current < questions.length) loadQuestion();
        else showResults();
    }

    function showResults() {
        var message;
        if (correctCount === 10) message = 'Uau! Você acertou as 10 perguntas! Que tal jogar de novo para ver se repete com perguntas novas?';
        else if (correctCount >= 7) message = 'Parabéns! Você foi muito bem. Jogue de novo para responder outras perguntas.';
        else if (correctCount >= 4) message = 'Você foi bem, mas dá para melhorar. Tente de novo!';
        else message = 'Não foi dessa vez. Leia as explicações e tente de novo!';

        $('quiz-results-feedback').textContent = message;
        $('quiz-result-category').textContent = CATEGORIES[playingCategory].name;
        $('correct-count').textContent = correctCount;
        $('quiz-total-questions').textContent = totalQuestionsCount;
        $('quiz-score').textContent = fmt(score);
        $('quiz-score-text').textContent = fmt(score);
        var bar = $('score-ring-bar');
        bar.style.strokeDasharray = '0 100';
        show('results');
        requestAnimationFrame(function () {
            requestAnimationFrame(function () { bar.style.strokeDasharray = Math.min(100, score).toFixed(1) + ' 100'; });
        });

        var send = $('send-ranking-button');
        send.disabled = false;
        send.innerHTML = T.icon('trophy', 'ico-sm') + '<span>Entrar no ranking</span>';

        // Guarda o que já foi respondido para priorizar perguntas novas na próxima rodada
        try {
            var saved = JSON.parse(localStorage.getItem('answersQuiz')) || [];
            var map = new Map();
            saved.forEach(function (item) { map.set(item.id, item); });
            answers.forEach(function (item) { map.set(item.id, item); });
            localStorage.setItem('answersQuiz', JSON.stringify(Array.from(map.values())));
        } catch (err) {
            console.error(err);
            try { localStorage.setItem('answersQuiz', JSON.stringify([])); } catch (e) { /* sem espaço */ }
        }

        root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Nova rodada volta para a escolha do quiz, já marcado com o último jogado
    function restartQuiz() {
        resetVariables();
        selectCategory(playingCategory);
        show('start');
        root.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(function () { $('quiz-start-button').focus({ preventScroll: true }); }, 300);
    }

    function shareResult() {
        var message = 'Eu acertei ' + correctCount + '/' + totalQuestionsCount + ' ' + CATEGORIES[playingCategory].share + '! Faça o teste também!';
        T.share({ title: 'Quiz do diabetes', text: message, url: location.href.split('#')[0] });
    }

    /* ---------------- Envio para o ranking ---------------- */
    function encodeAndEncrypt(points, hits) {
        var keyBytes = window.CryptoJS.enc.Utf8.parse(key);
        var payload = JSON.stringify({ a: (points * obfusKey).toString(36), b: (hits * obfusKey).toString(36) });
        return window.CryptoJS.AES.encrypt(payload, keyBytes, { mode: window.CryptoJS.mode.ECB }).toString();
    }

    var modal = $('ranking-modal');
    var nameInput = $('player-name');
    var nameError = $('name-error');

    $('send-ranking-button').addEventListener('click', function () {
        nameInput.value = '';
        nameError.hidden = true;
        $('submit-name').disabled = false;
        T.openDialog(modal);
        setTimeout(function () { nameInput.focus(); }, 50);
    });

    nameInput.addEventListener('input', function () { nameError.hidden = true; });

    $('ranking-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var playerName = nameInput.value.trim();
        if (playerName.length < 3 || playerName.length > 20) {
            nameError.hidden = false;
            nameInput.focus();
            return;
        }
        var submitBtn = $('submit-name');
        submitBtn.disabled = true;
        submitBtn.innerHTML = T.icon('loader-circle', 'ico-sm ico-spin') + '<span>Salvando…</span>';

        var payload = {
            name: playerName,
            data: encodeAndEncrypt(score, correctCount),
            sessionID: sessionStorage.getItem('sessionID'),
            signature: sessionStorage.getItem('signature')
        };

        fetch(apiBaseUrl + '/api/quiz/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
            body: JSON.stringify(payload)
        }).then(function (response) {
            T.closeDialog(modal);
            submitBtn.innerHTML = T.icon('trophy', 'ico-sm') + '<span>Salvar no ranking</span>';
            if (!response.ok) throw new Error('submit ' + response.status);
            var send = $('send-ranking-button');
            send.disabled = true;
            send.innerHTML = T.icon('circle-check', 'ico-sm') + '<span>Você está no ranking</span>';
            sessionStorage.removeItem('sessionID');
            sessionStorage.removeItem('signature');
            lastSubmitted = { name: playerName, score: Number(score.toFixed(1)), category: playingCategory };
            setRankCategory(playingCategory);
            T.toast('Pontuação salva no ranking!', 'range');
            // Dá um tempo para o servidor registrar antes de recarregar o ranking
            setTimeout(function () {
                loadRanking().then(function () {
                    $('tab-daily').click();
                    $('ranking-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
                });
            }, 1500);
        }).catch(function (error) {
            console.error('Erro ao enviar resultado do quiz', error);
            submitBtn.disabled = false;
            submitBtn.innerHTML = T.icon('trophy', 'ico-sm') + '<span>Salvar no ranking</span>';
            T.toast('Não foi possível salvar no ranking. Tente de novo.', 'low');
        });
    });

    $('quiz-start-button').addEventListener('click', startQuiz);
    $('submit-answer').addEventListener('click', submitAnswer);
    $('next-question').addEventListener('click', loadNextQuestion);
    $('share-result').addEventListener('click', shareResult);
    $('restart-quiz').addEventListener('click', restartQuiz);
    T.$('[data-reload]', root).addEventListener('click', function () { location.reload(); });

    if (apiBaseUrl && apiKey) loadRanking();
}());
