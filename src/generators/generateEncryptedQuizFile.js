const fs = require('fs')
const path = require('path');
const formatQuizItems = require('../formatters/quizFormatter');
const { encryptData } = require('../utils/encryptData');
const { paths } = require('../config/constants');

async function generateEncryptedQuizFile(arrItemsSheet) {
    const parsed = formatQuizItems(arrItemsSheet);
    const filepath = path.join(paths.outputDir, 'encrypted-questions.json');
    const key = 'DCC52255D8D31EE38548E7F5B4BB4ABC';
    const encrypted = encryptData(parsed, key);
    saveEncryptedFile(filepath, encrypted);
}

// Uma cópia fica em .cache para o modo offline sem a aba Quiz (o build apaga dist a cada vez).
const cacheFile = () => path.join(paths.cacheDir, 'encrypted-questions.json');

function saveEncryptedFile(filepath, data) {
    fs.mkdirSync(path.dirname(filepath), { recursive: true });
    fs.writeFileSync(filepath, JSON.stringify({ data }));
    fs.mkdirSync(paths.cacheDir, { recursive: true });
    fs.copyFileSync(filepath, cacheFile());
}

// Modo offline sem cópia da aba Quiz: reaproveita o último arquivo gerado, se houver.
function restoreEncryptedQuizFile() {
    if (!fs.existsSync(cacheFile())) return false;
    fs.mkdirSync(paths.outputDir, { recursive: true });
    fs.copyFileSync(cacheFile(), path.join(paths.outputDir, 'encrypted-questions.json'));
    return true;
}

module.exports = generateEncryptedQuizFile;
module.exports.restoreEncryptedQuizFile = restoreEncryptedQuizFile;