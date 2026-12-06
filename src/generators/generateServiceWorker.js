// Gera dist/sw.js: o "service worker" que deixa o site abrir sem internet
// (páginas já visitadas) e permite instalar o site como app no celular.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { paths } = require('../config/constants');
const { assetVersion } = require('../templates/htmlCompiler');

// Arquivos guardados já na primeira visita (o básico para qualquer página abrir)
const PRECACHE = [
    'offline.html',
    'css/tailwind.css',
    'js/app.js',
    'img/sprite.svg',
    'img/logo.webp',
    'fonts/atkinson-next-latin-wght.woff2',
    'fonts/nunito-latin-wght.woff2'
];

function versioned(rel) {
    const v = /\.(css|js)$/.test(rel) || rel === 'img/sprite.svg' ? assetVersion(rel) : null;
    return v ? `${rel}?v=${v}` : rel;
}

function buildServiceWorker() {
    const urls = PRECACHE.map(versioned);
    const version = crypto.createHash('md5').update(urls.join('|')).digest('hex').slice(0, 10);
    return `/* Tecnologias no Diabetes — service worker (gerado em src/generators/generateServiceWorker.js) */
'use strict';

const VERSION = '${version}';
const SHELL = 'tnd-shell-' + VERSION;
const PAGES = 'tnd-pages';
const ASSETS = 'tnd-assets';
const PRECACHE = ${JSON.stringify(urls, null, 4)};

self.addEventListener('install', event => {
    event.waitUntil(caches.open(SHELL).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k.startsWith('tnd-shell-') && k !== SHELL).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

// Mantém cada cache com no máximo "max" itens (apaga os mais antigos)
async function trim(name, max) {
    const cache = await caches.open(name);
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

function timeout(ms) {
    return new Promise((resolve, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}

// Páginas: sempre tenta a internet primeiro (conteúdo atualizado); sem internet, usa a cópia
async function page(request) {
    const network = fetch(request).then(response => {
        if (response && response.ok) {
            const copy = response.clone();
            caches.open(PAGES).then(cache => cache.put(request, copy)).then(() => trim(PAGES, 60));
        }
        return response;
    });
    network.catch(() => { /* tratado abaixo */ });
    try {
        // Internet muito lenta: depois de 8 segundos mostra a cópia, se houver
        return await Promise.race([network, timeout(8000)]);
    } catch (error) {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
        try {
            return await network;
        } catch (offline) {
            return caches.match('offline.html');
        }
    }
}

// Arquivos com versão no endereço (?v=): nunca mudam, então a cópia guardada serve
async function versionedAsset(request) {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response && response.ok) {
        const copy = response.clone();
        caches.open(ASSETS).then(cache => cache.put(request, copy)).then(() => trim(ASSETS, 160));
    }
    return response;
}

// Imagens e fontes: mostra a cópia na hora e atualiza em segundo plano
async function staleWhileRevalidate(request) {
    const cached = await caches.match(request);
    const network = fetch(request).then(response => {
        if (response && response.ok) {
            const copy = response.clone();
            caches.open(ASSETS).then(cache => cache.put(request, copy)).then(() => trim(ASSETS, 160));
        }
        return response;
    }).catch(() => cached);
    return cached || network;
}

// Dados (busca, quiz): internet primeiro, cópia se estiver sem conexão
async function data(request) {
    try {
        const response = await fetch(request);
        if (response && response.ok) {
            const copy = response.clone();
            caches.open(ASSETS).then(cache => cache.put(request, copy));
        }
        return response;
    } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;
        throw error;
    }
}

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return; // APIs, YouTube, Nightscout etc. passam direto
    if (url.pathname.startsWith('/pdfs/')) return; // PDFs grandes: só pela internet

    if (request.mode === 'navigate') {
        event.respondWith(page(request));
    } else if (url.searchParams.has('v')) {
        event.respondWith(versionedAsset(request));
    } else if (/\\.(json)$/.test(url.pathname)) {
        event.respondWith(data(request));
    } else if (/\\.(png|jpe?g|webp|gif|svg|ico|woff2?)$/.test(url.pathname)) {
        event.respondWith(staleWhileRevalidate(request));
    }
});
`;
}

function generateServiceWorker() {
    const file = path.join(paths.outputDir, 'sw.js');
    fs.writeFileSync(file, buildServiceWorker());
    console.log('sw.js gerado com sucesso!');
}

module.exports = { generateServiceWorker, buildServiceWorker, PRECACHE };
