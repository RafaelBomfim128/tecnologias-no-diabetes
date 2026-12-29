const { collectLinks, checkUrl, checkAll, reportRows, writeReport, TAB } = require('../../src/tools/checkLinks');

const res = (status, url = 'https://ok') => ({ status, url });

describe('collectLinks', () => {
    test('junta os links de Downloads, Tutoriais e FAQ com a linha da planilha', () => {
        const links = collectLinks({
            downloads: [['xDrip', 'xdrip', 'https://github.com/x/releases/x.apk']],
            tutorials: [['Calibração', 'calib', 'https://youtu.be/abc', 'xDrip'], ['Sem link', 'x', '', 'Libre']],
            faq: [
                ['Pergunta', 'Veja https://site.com/a. E https://site.com/a', 'id', '', '', '', 'https://loja.com/lista'],
                ['Rascunho', 'https://nao.com', 'id', '', '', '', '', '', '', 'Rascunho']
            ]
        });
        expect(links).toEqual([
            { tab: 'Downloads', row: 2, title: 'xDrip', url: 'https://github.com/x/releases/x.apk' },
            { tab: 'Tutoriais', row: 2, title: 'Calibração', url: 'https://youtu.be/abc' },
            { tab: 'FAQ', row: 2, title: 'Pergunta', url: 'https://site.com/a' },
            { tab: 'FAQ', row: 2, title: 'Pergunta', url: 'https://loja.com/lista' }
        ]);
    });

    test('"https://" citado no meio da explicação não é link', () => {
        const faq = [['Nightscout', 'Escreva o endereço completo, com **https://** no começo.', 'id']];
        expect(collectLinks({ faq })).toEqual([]);
    });
});

describe('checkUrl', () => {
    test('vídeo do YouTube removido ou privado', async () => {
        expect(await checkUrl('https://youtu.be/abc', jest.fn().mockResolvedValue(res(404)))).toBe('Vídeo removido ou link errado');
        expect(await checkUrl('https://www.youtube.com/watch?v=abc', jest.fn().mockResolvedValue(res(401)))).toMatch(/^Vídeo privado/);
        expect(await checkUrl('https://youtu.be/abc', jest.fn().mockResolvedValue(res(200)))).toBeNull();
    });

    test('página que não existe mais e arquivo do Google fechado', async () => {
        expect(await checkUrl('https://site.com/x', jest.fn().mockResolvedValue(res(404)))).toBe('Página não existe mais (erro 404)');
        const drive = jest.fn().mockResolvedValue(res(200, 'https://accounts.google.com/ServiceLogin?x'));
        expect(await checkUrl('https://drive.google.com/file/d/x/view', drive)).toMatch(/não está compartilhado/);
    });

    test('site que bloqueia robôs não vira problema; tenta de novo sem HEAD', async () => {
        const fetchImpl = jest.fn().mockResolvedValueOnce(res(405)).mockResolvedValueOnce(res(403));
        expect(await checkUrl('https://site.com/x', fetchImpl)).toBeNull();
        expect(fetchImpl).toHaveBeenCalledTimes(2);
    });

    test('site que não responde', async () => {
        expect(await checkUrl('https://site.com/x', jest.fn().mockRejectedValue(new Error('timeout')))).toBe('Site não respondeu');
    });
});

describe('checkAll e relatório', () => {
    test('confere cada endereço uma vez e repete os que falharam por instabilidade', async () => {
        const fetchImpl = jest.fn(url => Promise.resolve(res(/quebrado/.test(url) ? 404 : 200)));
        const links = [
            { tab: 'Tutoriais', row: 2, title: 'A', url: 'https://site.com/quebrado' },
            { tab: 'FAQ', row: 5, title: 'B', url: 'https://site.com/quebrado' },
            { tab: 'FAQ', row: 6, title: 'C', url: 'https://site.com/ok' }
        ];
        const problems = await checkAll(links, fetchImpl);
        expect(problems.map(p => p.row)).toEqual([2, 5]);
        expect(fetchImpl).toHaveBeenCalledTimes(2);

        const rows = reportRows(problems, 2, new Date('2026-11-30T13:00:00Z'));
        expect(rows[0][0]).toBe('Última conferência: 30/11/2026, 10:00. 2 link(s) com problema, de 2 conferidos.');
        expect(rows[3]).toEqual(['Aba', 'Linha', 'Título', 'Link', 'Problema']);
        expect(rows[4][0]).toBe('FAQ');
    });

    test('cria a aba se não existir, limpa e grava', async () => {
        const sheets = { spreadsheets: {
            get: jest.fn().mockResolvedValue({ data: { sheets: [{ properties: { title: 'FAQ' } }] } }),
            batchUpdate: jest.fn(), values: { clear: jest.fn(), update: jest.fn() }
        } };
        await writeReport(sheets, 'id', [['a']]);
        expect(sheets.spreadsheets.batchUpdate.mock.calls[0][0].requestBody.requests[0].addSheet.properties.title).toBe(TAB);
        expect(sheets.spreadsheets.values.clear).toHaveBeenCalledWith({ spreadsheetId: 'id', range: `'${TAB}'!A1:E1000` });
        expect(sheets.spreadsheets.values.update.mock.calls[0][0].requestBody.values).toEqual([['a']]);
    });
});
