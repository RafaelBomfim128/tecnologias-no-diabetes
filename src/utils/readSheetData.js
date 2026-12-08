const fs = require('fs');
const path = require('path');
const sheets = require('../clients/googleSheetsClient');

const CACHE_DIR = path.join(__dirname, '../../.cache/sheets');

function cacheFileFor(range) {
    const tab = String(range).split('!')[0];
    return path.join(CACHE_DIR, `${tab}.json`);
}

function readFromCache(range) {
    const file = cacheFileFor(range);
    if (!fs.existsSync(file)) {
        console.warn(`Cache da aba não encontrado: ${file}`);
        return null;
    }
    return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeCache(range, rows) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(cacheFileFor(range), JSON.stringify(rows, null, 1));
}

// SHEETS_SOURCE=cache  -> lê os dados salvos em .cache/sheets (trabalho offline)
// SHEETS_CACHE_WRITE=true -> lê da planilha e salva uma cópia em .cache/sheets
async function readSheetData(range) {
    if (process.env.SHEETS_SOURCE === 'cache') {
        return readFromCache(range) || [];
    }

    const spreadsheetId = process.env.GOOGLE_SHEET_ID;
    const res = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range,
    });

    const rows = res.data.values ? res.data.values.slice(1) : [];
    if (process.env.SHEETS_CACHE_WRITE === 'true') writeCache(range, rows);
    return rows;
}

readSheetData.hasCache = range => fs.existsSync(cacheFileFor(range));

module.exports = readSheetData;
