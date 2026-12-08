const { domainSite, spreadsheetId } = require('../config/constants')
const formatPath = require('../utils/formatPath')
const sheets = require('../clients/googleSheetsClient');

async function updateSheetLinks(sheetName, column, links) {
    const updatedLinks = links.map(([title, shortPath, fullUrl]) => {
        if (!title || !shortPath || !fullUrl) return [''];
        return [`${domainSite}${formatPath(shortPath)}`];
    });

    await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${sheetName}!${column}2`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: updatedLinks },
    });

    console.log(`Planilha ${sheetName} atualizada com os novos links na coluna ${column}!`);
};

// Escreve de volta uma coluna inteira (a partir da linha 2), ex.: caminhos curtos criados automaticamente.
async function writeColumn(sheetName, column, values) {
    await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${sheetName}!${column}2`,
        valueInputOption: 'RAW',
        requestBody: { values: values.map(v => [v || '']) },
    });
    console.log(`Planilha ${sheetName} atualizada na coluna ${column}!`);
}

async function writeRange(range, values) {
    await sheets.spreadsheets.values.update({
        spreadsheetId,
        range,
        valueInputOption: 'RAW',
        requestBody: { values },
    });
    console.log(`Planilha atualizada em ${range}!`);
}

// Prepara um bloco de texto numa aba: cria linhas se faltarem e junta as colunas A e B
// de cada linha, com quebra de texto (a aba Publicar só tinha 12 linhas).
async function prepareTextBlock(sheetName, firstRow, lastRow) {
    const meta = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties' });
    const sheet = (meta.data.sheets || []).find(s => s.properties.title === sheetName);
    if (!sheet) throw new Error(`aba ${sheetName} não encontrada`);
    const { sheetId, gridProperties } = sheet.properties;
    const range = { sheetId, startRowIndex: firstRow - 1, endRowIndex: lastRow, startColumnIndex: 0, endColumnIndex: Math.min(2, gridProperties.columnCount) };
    const requests = [];
    if (gridProperties.rowCount < lastRow) {
        requests.push({ appendDimension: { sheetId, dimension: 'ROWS', length: lastRow - gridProperties.rowCount } });
    }
    requests.push(
        { mergeCells: { range, mergeType: 'MERGE_ROWS' } },
        { repeatCell: { range, cell: { userEnteredFormat: { wrapStrategy: 'WRAP', verticalAlignment: 'MIDDLE' } }, fields: 'userEnteredFormat(wrapStrategy,verticalAlignment)' } },
        { repeatCell: { range: { ...range, endRowIndex: firstRow }, cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: 'userEnteredFormat.textFormat.bold' } }
    );
    await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests } });
}

module.exports = updateSheetLinks
module.exports.writeColumn = writeColumn
module.exports.writeRange = writeRange
module.exports.prepareTextBlock = prepareTextBlock