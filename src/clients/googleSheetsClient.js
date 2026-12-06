const { google } = require('googleapis');

// O cliente só é criado quando a planilha é realmente acessada.
// Assim o modo offline (SHEETS_SOURCE=cache) funciona sem credenciais.
let client;

function getClient() {
    if (!client) {
        const credentialsBase64 = process.env.GOOGLE_CREDENTIALS_BASE64;
        if (!credentialsBase64) {
            throw new Error('GOOGLE_CREDENTIALS_BASE64 não definida. Use SHEETS_SOURCE=cache para trabalhar sem acesso à planilha.');
        }
        const credentials = JSON.parse(Buffer.from(credentialsBase64, 'base64').toString('utf-8'));
        const auth = new google.auth.GoogleAuth({
            credentials,
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });
        client = google.sheets({ version: 'v4', auth });
    }
    return client;
}

module.exports = {
    get spreadsheets() {
        return getClient().spreadsheets;
    }
};
