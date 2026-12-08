// Versão dos arquivos (?v=) e service worker gerado no build
const path = require('path');
const fs = require('fs');
const { paths } = require('../../src/config/constants');

describe('versionAssets', () => {
    let versionAssets;
    const existing = new Set(['css/tailwind.css', 'js/app.js', 'img/sprite.svg']);

    // Só os arquivos de dist são simulados. O resto passa direto para o fs de verdade:
    // o próprio Node e o Jest leem arquivos com fs.readFileSync enquanto o teste roda.
    const realExistsSync = fs.existsSync;
    const realReadFileSync = fs.readFileSync;
    const inOutput = file => {
        const rel = path.relative(paths.outputDir, String(file));
        return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel.split(path.sep).join('/') : null;
    };

    beforeAll(() => {
        jest.spyOn(fs, 'existsSync').mockImplementation(file => {
            const rel = inOutput(file);
            return rel ? existing.has(rel) : realExistsSync(file);
        });
        jest.spyOn(fs, 'readFileSync').mockImplementation((file, ...args) =>
            inOutput(file) ? `conteudo de ${file}` : realReadFileSync(file, ...args));
        // Módulo novo: o cache de versões não pode vir de outro require feito antes dos mocks
        // (o generateServiceWorker, carregado abaixo, já calcula versões com os arquivos reais de dist).
        jest.isolateModules(() => {
            ({ versionAssets } = require('../../src/templates/htmlCompiler'));
        });
    });

    afterAll(() => jest.restoreAllMocks());

    test('acrescenta ?v= nos CSS e JS locais', () => {
        const html = versionAssets('<link href="./css/tailwind.css"><script src="./js/app.js" defer></script>');
        expect(html).toMatch(/href="\.\/css\/tailwind\.css\?v=[0-9a-f]{10}"/);
        expect(html).toMatch(/src="\.\/js\/app\.js\?v=[0-9a-f]{10}"/);
    });

    test('não mexe em endereços externos nem em arquivos que não existem', () => {
        const html = '<script src="https://cdn.exemplo.com/js/a.js"></script><script src="./js/nao-existe.js"></script>';
        expect(versionAssets(html)).toBe(html);
    });

    test('versiona o sprite de ícones', () => {
        expect(versionAssets('<use href="img/sprite.svg#bell"></use>')).toMatch(/img\/sprite\.svg\?v=[0-9a-f]{10}#bell/);
    });
});

describe('service worker', () => {
    const { buildServiceWorker, PRECACHE } = require('../../src/generators/generateServiceWorker');
    const sw = buildServiceWorker();

    test('guarda a página offline e o básico do site', () => {
        PRECACHE.forEach(file => expect(sw).toContain(`"${file}`));
        expect(sw).toContain("caches.match('offline.html')");
    });

    test('não intercepta APIs externas nem PDFs', () => {
        expect(sw).toContain('if (url.origin !== self.location.origin) return;');
        expect(sw).toContain("if (url.pathname.startsWith('/pdfs/')) return;");
    });

    test('é JavaScript válido', () => {
        expect(() => new Function(sw)).not.toThrow();
    });
});
