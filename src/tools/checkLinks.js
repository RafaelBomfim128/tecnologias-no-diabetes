// Conferência semanal dos links externos da planilha (GitHub Actions: .github/workflows/check-links.yml).
// Lê Downloads, Tutoriais e FAQ, confere cada link e reescreve a aba "Links com problema".
// Local: node src/tools/checkLinks.js (com GOOGLE_SHEET_ID e GOOGLE_CREDENTIALS_BASE64 no .env).
require('dotenv').config();

const TAB = 'Links com problema';
const TIMEOUT_MS = 20000;
const PARALLEL = 6;
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36' };
// O endereço começa por letra ou número: "comece com **https://**" é explicação, não link
const URL_RE = /\bhttps?:\/\/[a-z0-9][^\s<>"']*[^\s<>"'.,;:!?)]/gi;

const cell = (row, i) => String((row && row[i]) || '').trim();

// Junta os links de cada aba, com a linha da planilha (cabeçalho = linha 1)
function collectLinks({ downloads = [], tutorials = [], faq = [] }) {
    const links = [];
    const add = (tab, index, title, url) => {
        if (/^https?:\/\//i.test(url)) links.push({ tab, row: index + 2, title, url });
    };
    downloads.forEach((row, i) => add('Downloads', i, cell(row, 0), cell(row, 2)));
    tutorials.forEach((row, i) => add('Tutoriais', i, cell(row, 0), cell(row, 2)));
    faq.forEach((row, i) => {
        if (cell(row, 9).toLowerCase() === 'rascunho') return;
        const found = [cell(row, 1), cell(row, 3), cell(row, 6)].join(' ').match(URL_RE) || [];
        [...new Set(found)].forEach(url => add('FAQ', i, cell(row, 0), url.replace(/&amp;/g, '&')));
    });
    return links;
}

function youtubeLink(url) {
    try {
        const { hostname, pathname } = new URL(url);
        return /(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(hostname) && !/^\/(channel|c|user|@)/.test(pathname);
    } catch (e) { return false; }
}

async function request(fetchImpl, url, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
        return await fetchImpl(url, { redirect: 'follow', headers: HEADERS, signal: controller.signal, ...options });
    } finally {
        clearTimeout(timer);
    }
}

// Devolve null (está ok ou não dá para saber) ou o problema em linguagem simples
async function checkUrl(url, fetchImpl = fetch) {
    try {
        if (youtubeLink(url)) {
            const r = await request(fetchImpl, `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
            if (r.status === 404 || r.status === 400) return 'Vídeo removido ou link errado';
            if (r.status === 401 || r.status === 403) return 'Vídeo privado (ou sem permissão para aparecer fora do YouTube)';
            return null;
        }
        let r = await request(fetchImpl, url, { method: 'HEAD' });
        if ([403, 405, 501].includes(r.status)) r = await request(fetchImpl, url, { headers: { ...HEADERS, Range: 'bytes=0-0' } });
        if (/accounts\.google\.com/.test(r.url || '')) return 'Arquivo do Google não está compartilhado como "Qualquer pessoa com o link"';
        if (r.status === 404 || r.status === 410) return `Página não existe mais (erro ${r.status})`;
        if (r.status >= 500) return `Site fora do ar (erro ${r.status})`;
        return null; // 401, 403 e 429: o site bloqueia robôs; não dá para conferir
    } catch (error) {
        return 'Site não respondeu';
    }
}

async function checkAll(links, fetchImpl = fetch) {
    const byUrl = new Map();
    const urls = [...new Set(links.map(l => l.url))];
    let next = 0;
    async function worker() {
        while (next < urls.length) {
            const url = urls[next++];
            let problem = await checkUrl(url, fetchImpl);
            if (problem === 'Site não respondeu' || /^Site fora do ar/.test(problem || '')) {
                problem = await checkUrl(url, fetchImpl); // tenta de novo: pode ter sido instabilidade
            }
            byUrl.set(url, problem);
        }
    }
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    return links.filter(l => byUrl.get(l.url)).map(l => ({ ...l, problem: byUrl.get(l.url) }));
}

function reportRows(problems, checkedCount, now = new Date()) {
    const when = now.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
    const summary = problems.length
        ? `Última conferência: ${when}. ${problems.length} link(s) com problema, de ${checkedCount} conferidos.`
        : `Última conferência: ${when}. Nenhum problema nos ${checkedCount} links conferidos.`;
    return [
        [summary, '', '', '', ''],
        ['Corrija na aba e na linha indicadas. Esta lista é refeita toda semana; não precisa apagar nada daqui.', '', '', '', ''],
        ['', '', '', '', ''],
        ['Aba', 'Linha', 'Título', 'Link', 'Problema'],
        ...problems
            .sort((a, b) => a.tab.localeCompare(b.tab) || a.row - b.row)
            .map(p => [p.tab, p.row, p.title, p.url, p.problem])
    ];
}

async function writeReport(sheets, spreadsheetId, rows) {
    const meta = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties' });
    if (!(meta.data.sheets || []).some(s => s.properties.title === TAB)) {
        await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests: [{ addSheet: { properties: { title: TAB } } }] } });
    }
    await sheets.spreadsheets.values.clear({ spreadsheetId, range: `'${TAB}'!A1:E1000` });
    await sheets.spreadsheets.values.update({ spreadsheetId, range: `'${TAB}'!A1`, valueInputOption: 'RAW', requestBody: { values: rows } });
}

async function main() {
    const readSheetData = require('../utils/readSheetData');
    const sheets = require('../clients/googleSheetsClient');
    const { spreadsheetId } = require('../config/constants');

    const links = collectLinks({
        downloads: await readSheetData('Downloads!A:F'),
        tutorials: await readSheetData('Tutoriais!A:E'),
        faq: await readSheetData('FAQ!A:L')
    });
    const problems = await checkAll(links);
    const checked = new Set(links.map(l => l.url)).size;
    console.log(`${checked} links conferidos, ${problems.length} com problema.`);
    problems.forEach(p => console.log(`- ${p.tab}, linha ${p.row}: ${p.problem} (${p.url})`));
    await writeReport(sheets, spreadsheetId, reportRows(problems, checked));
}

if (require.main === module) {
    main().catch(error => {
        console.error('Erro na conferência dos links:', error);
        process.exit(1);
    });
}

module.exports = { collectLinks, checkUrl, checkAll, reportRows, writeReport, TAB };
