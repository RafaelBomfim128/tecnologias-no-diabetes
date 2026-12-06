const normalizeText = require('../../src/utils/normalizeText');

describe('normalizeText', () => {
    it('remove acentos, deixa em minúsculas e troca símbolos por espaço', () => {
        expect(normalizeText('Calibração no xDrip')).toBe('calibracao no xdrip');
        expect(normalizeText('Relógio - Android APS (Mestre)')).toBe('relogio android aps mestre');
        expect(normalizeText('WatchDrip+ (para Miband 4, 5 e 6)')).toBe('watchdrip+ para miband 4 5 e 6');
        expect(normalizeText(undefined)).toBe('');
    });
});
