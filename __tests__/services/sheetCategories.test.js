const { applySheetCategories, resetCategories, parseColor, themeFor, groupId, directImageUrl } = require('../../src/services/sheetCategories');
const { getCategoryMeta, enrichDownloads, config } = require('../../src/services/catalog');

describe('aba Categorias', () => {
    afterEach(() => resetCategories());

    test('sem a aba, nada muda', () => {
        const before = JSON.stringify(config.categories);
        expect(applySheetCategories([])).toEqual([]);
        expect(JSON.stringify(config.categories)).toBe(before);
    });

    test('a planilha sobrepõe só os campos preenchidos', () => {
        applySheetCategories([['Libre', 'Libre 2 Plus', '', 'Texto novo', '', '', '']]);
        const libre = getCategoryMeta('Libre');
        expect(libre.title).toBe('Libre 2 Plus');
        expect(libre.description).toBe('Texto novo');
        expect(libre.color).toBe('#FFD100');
        expect(libre.image).toBe('img/cat/libre.webp');
        expect(libre.group).toBe('sensores');
    });

    test('categoria nova ganha grupo, cor e tema calculado', () => {
        applySheetCategories([['Dexcom G7', '', 'Sensores', 'Sensor Dexcom G7', 'Verde água', '', 'dexcom, g7']]);
        const g7 = getCategoryMeta('Dexcom G7');
        expect(g7.group).toBe('sensores');
        expect(g7.color).toBe('#06BF9D');
        expect(g7.theme).toBe('dark');
        expect(g7.match).toEqual(['dexcom', 'g7']);
        expect(g7.image).toBe('img/cat/tutorial-default.webp');
    });

    test('a ordem das linhas define a ordem no site', () => {
        applySheetCategories([['Nightscout'], ['Libre']]);
        expect(config.categories.slice(0, 2).map(c => c.name)).toEqual(['Nightscout', 'Libre']);
        expect(config.categories.length).toBeGreaterThan(2);
    });

    test('imagem por link fica marcada para baixar (Drive vira link direto)', () => {
        const remote = applySheetCategories([['Dexcom G7', '', 'Sensores', '', '', 'https://drive.google.com/file/d/ABC123/view?usp=sharing', '']]);
        expect(remote).toHaveLength(1);
        expect(remote[0].imageUrl).toBe('https://drive.google.com/uc?export=download&id=ABC123');
    });

    test('palavras de busca da planilha passam a valer para os downloads', () => {
        applySheetCategories([['Dexcom G7', '', 'Sensores', '', '', '', 'dexcom']]);
        const [app] = enrichDownloads([{ title: 'Dexcom G7 (Android)', fullUrl: 'https://play.google.com/store/apps/details?id=x', description: '' }]);
        expect(app.categories).toEqual(['Dexcom G7']);
    });
});

describe('coluna Categorias da aba Downloads', () => {
    test('categorias escolhidas na planilha têm prioridade sobre o título', () => {
        const [app] = enrichDownloads([{ title: 'xDrip', fullUrl: 'https://x/app.apk', description: '', sheetCategories: ['Libre', 'Sibionics'] }]);
        expect(app.categories).toEqual(['Libre', 'Sibionics']);
    });

    test('sem a coluna, continua descobrindo pelo título', () => {
        const [app] = enrichDownloads([{ title: 'xDrip', fullUrl: 'https://x/app.apk', description: '' }]);
        expect(app.categories).toContain('xDrip');
    });
});

describe('ajudantes', () => {
    test('cores por nome ou código', () => {
        expect(parseColor('#ffd100')).toBe('#FFD100');
        expect(parseColor('f0a')).toBe('#FF00AA');
        expect(parseColor('Azul-marinho')).toBe('#23264D');
        expect(parseColor('qualquer coisa')).toBeNull();
    });

    test('texto escuro em cores claras e claro em cores escuras', () => {
        expect(themeFor('#FFD100')).toBe('dark');
        expect(themeFor('#1463D6')).toBe('light');
        expect(themeFor('#0E163B')).toBe('light');
    });

    test('grupo pelo nome que aparece no site', () => {
        expect(groupId('Acompanhar a distância')).toBe('distancia');
        expect(groupId('Aplicativos')).toBe('apps');
        expect(groupId('')).toBeNull();
    });

    test('links comuns ficam iguais', () => {
        expect(directImageUrl('https://exemplo.com/a.png')).toBe('https://exemplo.com/a.png');
    });
});
