jest.mock('../../src/clients/googleSheetsClient', () => ({
    spreadsheets: { get: jest.fn(), batchUpdate: jest.fn(), values: { update: jest.fn() } }
}));

const sheets = require('../../src/clients/googleSheetsClient');
const { prepareTextBlock } = require('../../src/services/sheetUpdater');

describe('prepareTextBlock', () => {
    test('cria as linhas que faltam e junta A e B com quebra de texto', async () => {
        sheets.spreadsheets.get.mockResolvedValue({ data: { sheets: [
            { properties: { title: 'Publicar', sheetId: 7, gridProperties: { rowCount: 12, columnCount: 2 } } }
        ] } });
        await prepareTextBlock('Publicar', 11, 41);
        const { requests } = sheets.spreadsheets.batchUpdate.mock.calls[0][0].requestBody;
        expect(requests[0]).toEqual({ appendDimension: { sheetId: 7, dimension: 'ROWS', length: 29 } });
        expect(requests[1].mergeCells).toEqual({ range: { sheetId: 7, startRowIndex: 10, endRowIndex: 41, startColumnIndex: 0, endColumnIndex: 2 }, mergeType: 'MERGE_ROWS' });
        expect(requests[2].repeatCell.cell.userEnteredFormat.wrapStrategy).toBe('WRAP');
    });

    test('não cria linhas quando já existem', async () => {
        sheets.spreadsheets.batchUpdate.mockClear();
        sheets.spreadsheets.get.mockResolvedValue({ data: { sheets: [
            { properties: { title: 'Publicar', sheetId: 7, gridProperties: { rowCount: 50, columnCount: 2 } } }
        ] } });
        await prepareTextBlock('Publicar', 11, 41);
        const { requests } = sheets.spreadsheets.batchUpdate.mock.calls[0][0].requestBody;
        expect(requests.some(r => r.appendDimension)).toBe(false);
    });

    test('avisa quando a aba não existe', async () => {
        sheets.spreadsheets.get.mockResolvedValue({ data: { sheets: [] } });
        await expect(prepareTextBlock('Publicar', 11, 41)).rejects.toThrow('aba Publicar não encontrada');
    });
});
