const A = require('../../public/js/assistente');
const { assistantSettings } = require('../../src/config/pages');
const { getWarnings, clearWarnings } = require('../../src/utils/buildWarnings');

const SITE = 'https://tecnologiasnodiabetes.com.br/';

describe('assistente: resposta formatada', () => {
    test('passos numerados, listas e negrito', () => {
        const html = A.formatAnswer('Faça assim:\n1. Abra o **app**\n2. Toque em Calibrar\n\n- Android\n* iPhone');
        expect(html).toBe('<p>Faça assim:</p><ol><li>Abra o <strong>app</strong></li><li>Toque em Calibrar</li></ol><ul><li>Android</li><li>iPhone</li></ul>');
    });

    test('a contagem dos passos continua depois de uma lista ou de uma linha em branco', () => {
        const html = A.formatAnswer('1. Abra o app\n2. Escolha:\n- Android\n- iPhone\n3. Espere\n\n4. Confira');
        expect(html).toBe('<ol><li>Abra o app</li><li>Escolha:</li></ol><ul><li>Android</li><li>iPhone</li></ul><ol start="3"><li>Espere</li></ol><ol start="4"><li>Confira</li></ol>');
    });

    test('links do site viram caminho do próprio site, com o título da página', () => {
        const links = [{ titulo: 'Como calibrar', url: `${SITE}duvida-calibrar.html` }];
        const html = A.formatAnswer(`Leia ${SITE}duvida-calibrar.html antes. Vídeo: https://youtu.be/abc`, links);
        expect(html).toContain('<a href="duvida-calibrar.html">Como calibrar</a>');
        expect(html).toContain('<a href="https://youtu.be/abc" target="_blank" rel="noopener">youtu.be</a>');
    });

    test('tira o "Veja: link" que já virou botão e a linha do grupo que já está no cartão', () => {
        const links = [{ titulo: 'Como calibrar', url: `${SITE}duvida-calibrar.html` }];
        const grupo = { titulo: 'Libre', url: `${SITE}grupo-libre` };
        const html = A.formatAnswer(`Calibre com a seta reta.\n\nNão resolveu? Pergunte no grupo: ${SITE}grupo-libre\n\nVeja: ${SITE}duvida-calibrar.html`, links, grupo);
        expect(html).toBe('<p>Calibre com a seta reta.</p>');
    });

    test('mantém o "Veja:" quando o link não virou botão', () => {
        const html = A.formatAnswer(`Veja: ${SITE}grupos.html`, []);
        expect(html).toContain('href="grupos.html"');
    });

    test('nada do texto vira HTML de verdade', () => {
        const html = A.formatAnswer('<img src=x onerror=alert(1)> **<b>oi</b>**');
        expect(html).not.toContain('<img');
        expect(html).not.toContain('<b>');
        expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    });

    test('link com aspas não quebra o atributo', () => {
        const html = A.formatAnswer('https://exemplo.com/a"onclick="x');
        expect(html).not.toMatch(/href="[^"]*"onclick/);
    });
});

describe('assistente: pergunta e erros', () => {
    test('a pergunta precisa ter de 1 a 300 letras ("1" responde a uma pergunta de volta)', () => {
        expect(A.validQuestion('   ')).toBeNull();
        expect(A.validQuestion(' 1 ')).toBe('1');
        expect(A.validQuestion('a'.repeat(301))).toBeNull();
        expect(A.validQuestion('  o sensor   perdeu o sinal ')).toBe('o sensor perdeu o sinal');
    });

    test('cada erro tem uma mensagem simples; quando não há resposta, oferece a busca do site', () => {
        expect(A.errorMessage(429).search).toBe(true);
        expect(A.errorMessage(503).text).toMatch(/fora do ar/);
        expect(A.errorMessage(0).text).toMatch(/internet/);
        expect(A.errorMessage(0).retry).toBe(true);
        expect(A.errorMessage(403, { error: 'verificacao' }).retry).toBe(true);
        expect(A.errorMessage(400).search).toBe(false);
    });

    test('endereço do site vira caminho relativo; de fora fica como está', () => {
        expect(A.siteHref(`${SITE}grupo-smart`)).toBe('grupo-smart');
        expect(A.siteHref(SITE)).toBe('index.html');
        expect(A.siteHref('https://youtu.be/x')).toBe('https://youtu.be/x');
    });
});

describe('assistente: conversa', () => {
    test('guarda só as 5 últimas perguntas', () => {
        let anteriores = [];
        ['1ª', '2ª', '3ª', '4ª', '5ª', '6ª'].forEach(q => { anteriores = A.rememberQuestion(anteriores, q); });
        expect(anteriores).toEqual(['2ª', '3ª', '4ª', '5ª', '6ª']);
    });

    test('cada conversa tem um número aleatório, que vai junto com as perguntas', () => {
        const formato = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
        const um = A.newConversationId();
        expect(um).toMatch(formato);
        expect(A.newConversationId()).not.toBe(um);
        // Navegador sem randomUUID (celular antigo): monta o número com getRandomValues
        const antigo = A.newConversationId({ getRandomValues: a => require('crypto').getRandomValues(a) });
        expect(antigo).toMatch(formato);
        expect(A.newConversationId({})).toBeNull();
        expect(A.askBody('1', { passe: 'p1' }, [], false, null, um).conversa).toBe(um);
        expect(A.askBody('1', { passe: 'p1' }, [], true, null, um).conversa).toBe(um);
        expect(A.askBody('1', { passe: 'p1' }, [], false, null, null)).not.toHaveProperty('conversa');
    });

    test('a primeira pergunta vai sozinha; as seguintes levam as anteriores', () => {
        expect(A.askBody('como conectar o smart', { token: 'tk' }, [])).toEqual({ pergunta: 'como conectar o smart', token: 'tk' });
        expect(A.askBody('e com o juggluco?', { passe: 'p1' }, ['como conectar o smart'])).toEqual({
            pergunta: 'e com o juggluco?', passe: 'p1', anteriores: ['como conectar o smart']
        });
    });

    test('"Ver uma resposta geral" manda a mesma pergunta com geral: true', () => {
        expect(A.askBody('erro 500 no nightscout', { passe: 'p1' }, ['meu nightscout parou'], true)).toEqual({
            pergunta: 'erro 500 no nightscout', passe: 'p1', anteriores: ['meu nightscout parou'], geral: true
        });
        expect(A.askBody('erro 500 no nightscout', { passe: 'p1' }, [], false)).not.toHaveProperty('geral');
    });

    test('a última resposta vai junto (menos na resposta geral)', () => {
        const last = { texto: 'Onde aparece?\n- Nightscout\n- xDrip', pedeContexto: true };
        expect(A.askBody('1', { passe: 'p1' }, ['deu erro'], false, last)).toEqual({
            pergunta: '1', passe: 'p1', anteriores: ['deu erro'], ultimaResposta: last
        });
        expect(A.askBody('1', { passe: 'p1' }, ['deu erro'], true, last)).not.toHaveProperty('ultimaResposta');
        expect(A.askBody('x', { passe: 'p1' }, [], false, { texto: 'a'.repeat(2000) }).ultimaResposta.texto).toHaveLength(1500);
    });
});

describe('assistente: voto', () => {
    test('leva o número do registro quando ele veio na resposta', () => {
        const id = '0b6c1e2a-1111-4222-8333-944455556666';
        expect(A.voteBody(false, id)).toEqual({ ajudou: false, registro: id });
        expect(A.voteBody(true, null)).toEqual({ ajudou: true });
        expect(A.voteBody(true, '<script>')).toEqual({ ajudou: true });
    });
});

describe('assistente: o que acompanha a resposta', () => {
    const grupo = { titulo: 'Libre', url: `${SITE}grupo-libre` };
    const links = [{ titulo: 'Como calibrar', url: `${SITE}duvida-calibrar.html` }];

    const comum = { asking: false, links: false, group: true, search: false, vote: true, offerGeneral: false, generalNotice: false };

    test('resposta comum: botões, grupo e "Isso ajudou?"', () => {
        expect(A.answerExtras({ texto: 'x', links, grupo, origem: 'ia' })).toEqual({ ...comum, links: true });
    });

    test('só links (sem IA): também o "Buscar no site"', () => {
        expect(A.answerExtras({ texto: 'x', links: [], grupo, origem: 'guiado' })).toEqual({ ...comum, search: true });
    });

    test('pergunta de volta (pedeContexto): só o texto, sem grupo e sem "Isso ajudou?"', () => {
        expect(A.answerExtras({ texto: 'Onde aparece esse erro 502?', links, grupo, origem: 'fixa', pedeContexto: true }))
            .toEqual({ asking: true, links: false, group: false, search: false, vote: false, offerGeneral: false, generalNotice: false });
    });

    test('site sem a resposta (podeGeral): oferece "Ver uma resposta geral"', () => {
        expect(A.answerExtras({ texto: 'Não encontrei no site.', links: [], grupo, origem: 'ia', podeGeral: true })).toEqual({ ...comum, offerGeneral: true });
    });

    test('pergunta de volta com lista: as opções saem do texto para virar botões', () => {
        expect(A.splitOptions('Onde aparece esse erro 502?\n- Nightscout\n- **xDrip**\nSe for outro lugar, escreva.')).toEqual({
            intro: 'Onde aparece esse erro 502?\nSe for outro lugar, escreva.',
            options: ['Nightscout', 'xDrip']
        });
        expect(A.splitOptions('Esse erro aparece no:\n1. App oficial\n2. xDrip\n3. Juggluco').options).toEqual(['App oficial', 'xDrip', 'Juggluco']);
        // Sem lista (ou com um item só): fica tudo no texto
        expect(A.splitOptions('Qual é o seu sensor?')).toEqual({ intro: 'Qual é o seu sensor?', options: [] });
        expect(A.splitOptions('Qual?\n- só um')).toEqual({ intro: 'Qual?\n- só um', options: [] });
        // Lista de perguntas (a IA perguntou várias coisas): tocar seria a pessoa perguntando à IA, então fica texto
        const perguntas = '- Qual é o sensor?\n- Qual é o aplicativo?\n- Qual é a mensagem de erro que aparece?';
        expect(A.splitOptions(perguntas)).toEqual({ intro: perguntas, options: [] });
        expect(A.splitOptions('Me conte:\n- Qual é o sensor?\n- Qual é o app?').options).toEqual([]);
        // Opções sem a pergunta antes: a pessoa não saberia o que está escolhendo
        expect(A.splitOptions('- Libre\n- Smart').options).toEqual([]);
    });

    test('a resposta geral vem com o aviso e não oferece outra resposta geral', () => {
        expect(A.answerExtras({ texto: 'O erro 500…', links: [], grupo, origem: 'ia', geral: true, podeGeral: true })).toEqual({ ...comum, generalNotice: true });
    });
});

describe('assistente: passe da verificação', () => {
    const agora = 1000000;

    test('usa o passe só se faltar mais de 1 minuto para vencer', () => {
        expect(A.usablePass({ valor: 'p1', expiraEm: agora + 10 * 60000 }, agora)).toBe('p1');
        expect(A.usablePass({ valor: 'p1', expiraEm: agora + 30000 }, agora)).toBeNull();
        expect(A.usablePass({ valor: 'p1', expiraEm: agora - 1 }, agora)).toBeNull();
    });

    test('passe ausente ou estranho não é usado', () => {
        expect(A.usablePass(null, agora)).toBeNull();
        expect(A.usablePass({ expiraEm: agora + 600000 }, agora)).toBeNull();
        expect(A.usablePass({ valor: 'p1', expiraEm: 'amanhã' }, agora)).toBeNull();
    });
});

describe('assistente: ligar e desligar no build', () => {
    beforeEach(() => clearWarnings());

    test('desligado por padrão', () => {
        expect(assistantSettings({ ativo: false, turnstileSiteKey: '' }, {})).toEqual({ ativo: false, siteKey: '' });
    });

    test('ligado com a chave do Turnstile', () => {
        expect(assistantSettings({ ativo: true, turnstileSiteKey: '0x4AAA' }, {})).toEqual({ ativo: true, siteKey: '0x4AAA' });
    });

    test('ligado sem a chave: não aparece e avisa na aba Publicar', () => {
        expect(assistantSettings({ ativo: true, turnstileSiteKey: '' }, {}).ativo).toBe(false);
        expect(getWarnings().join(' ')).toMatch(/Turnstile/);
    });

    test('ASSISTENTE_ATIVO=1 liga na máquina com a chave de teste da Cloudflare', () => {
        expect(assistantSettings({ ativo: false, turnstileSiteKey: '' }, { ASSISTENTE_ATIVO: '1' })).toEqual({ ativo: true, siteKey: '1x00000000000000000000AA' });
        expect(assistantSettings({ ativo: true, turnstileSiteKey: '0x4AAA' }, { ASSISTENTE_ATIVO: '1' }).siteKey).toBe('1x00000000000000000000AA');
    });

    test('a configuração do repositório: ligada só com a chave pública de verdade', () => {
        const config = require('../../src/config/assistente.json');
        expect(typeof config.ativo).toBe('boolean');
        if (config.ativo) {
            expect(config.turnstileSiteKey).toMatch(/^0x4/);
            expect(config.turnstileSiteKey).not.toBe('1x00000000000000000000AA');
        }
    });
});
