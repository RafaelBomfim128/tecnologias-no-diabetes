const { fillShortPaths, suggestShortPath } = require('../../src/utils/fillShortPaths');

describe('fillShortPaths', () => {
    it('preenche só as linhas sem caminho curto, sem repetir caminhos', () => {
        const rows = [
            ['Calibração no xDrip', 'calibracao-xdrip', 'https://youtu.be/a', 'xDrip'],
            ['Calibração no xDrip', '', 'https://youtu.be/b', 'xDrip'],
            ['Alarmes no xDrip', '  ', 'https://youtu.be/c', 'xDrip'],
            ['Sem link', '', '', 'xDrip']
        ];
        const filled = fillShortPaths(rows, ['xdrip']);
        expect(filled).toBe(2);
        expect(rows.map(r => r[1])).toEqual(['calibracao-xdrip', 'calibracao-no-xdrip', 'alarmes-no-xdrip', '']);
    });

    it('limita o tamanho e evita colisão com caminhos já usados', () => {
        const taken = new Set(['alarmes-no-xdrip']);
        expect(suggestShortPath('Alarmes no xDrip', taken)).toBe('alarmes-no-xdrip-2');
        const long = suggestShortPath('Configurando xDrip para transmitir glicemia de Android para Android sem Nightscout', new Set());
        expect(long.length).toBeLessThanOrEqual(50);
        expect(long.endsWith('-')).toBe(false);
    });
});
