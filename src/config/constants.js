const path = require('path')
require('dotenv').config();

const domainSite = 'https://tecnologiasnodiabetes.com.br/';
const spreadsheetId = process.env.GOOGLE_SHEET_ID;
const apiBaseUrl = process.env.API_BASE_URL;
const apiKey = process.env.API_KEY;
const NODE_ENV = process.env.NODE_ENV;

// public/ = arquivos mantidos à mão (css, js, img, pdfs, fonts), copiados como estão.
// dist/   = site pronto, gerado a cada build (não vai para o git). É a pasta publicada no Netlify.
// .cache/ = cópias locais (planilha e imagens baixadas) para não baixar de novo.
const root = path.join(__dirname, '../..');
const paths = {
    templatesDir: path.join(root, 'src/templates'),
    partialsDir: path.join(root, 'src/templates/partials'),
    staticDir: path.join(root, 'public'),
    outputDir: path.join(root, 'dist'),
    cacheDir: path.join(root, '.cache'),
    redirectsFile: path.join(root, 'dist/_redirects')
};

module.exports = {
    domainSite,
    spreadsheetId,
    apiBaseUrl,
    apiKey,
    NODE_ENV,
    paths
};