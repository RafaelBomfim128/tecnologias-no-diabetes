const A = require('../../public/js/assistente');
const { assistantSettings } = require('../../src/config/pages');
const { getWarnings, clearWarnings } = require('../../src/utils/buildWarnings');

const SITE = 'https://tecnologiasnodiabetes.com.br/';

describe('assistente: resposta formatada', () => {
    test('passos numerados, listas e negrito', () => {
        const html = A.formatAnswer('Faça assim:\n1. Abra o **app**\n2. Toque em Calibrar\n\n- Android\n* iPhone');
        expect(html).toBe('<p>Faça assim:</p><ol><li>Abra o <strong>app</strong></li><li>Toque em Calibrar</li></ol><ul><li>Android</li><li>iPhone</li></ul>');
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
    test('a pergunta precisa ter de 3 a 300 letras', () => {
        expect(A.validQuestion('  oi ')).toBeNull();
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
    test('guarda só as 2 últimas perguntas', () => {
        let anteriores = [];
        ['primeira', 'segunda', 'terceira'].forEach(q => { anteriores = A.rememberQuestion(anteriores, q); });
        expect(anteriores).toEqual(['segunda', 'terceira']);
    });

    test('a primeira pergunta vai sozinha; as seguintes levam as anteriores', () => {
        expect(A.askBody('como conectar o smart', { token: 'tk' }, [])).toEqual({ pergunta: 'como conectar o smart', token: 'tk' });
        expect(A.askBody('e com o juggluco?', { passe: 'p1' }, ['como conectar o smart'])).toEqual({
            pergunta: 'e com o juggluco?', passe: 'p1', anteriores: ['como conectar o smart']
        });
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
