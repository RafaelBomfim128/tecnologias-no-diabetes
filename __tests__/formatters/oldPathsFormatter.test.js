const formatOldPaths = require('../../src/formatters/oldPathsFormatter');

const OLD = { 'juggluco-ng': 'glucy-juggluco-ng' };
const glucy = ['Glucy', 'Glucy (juggluco-ng)', 'https://exemplo.com/glucy.apk '];

test('o caminho antigo leva ao destino do novo', () => {
    expect(formatOldPaths([['xDrip', 'xdrip', 'https://exemplo.com/x.apk'], glucy], OLD)).toBe('juggluco-ng  https://exemplo.com/glucy.apk  302');
});

test('se o caminho antigo voltou para a planilha, vale a planilha', () => {
    expect(formatOldPaths([glucy, ['Outro', 'juggluco-ng', 'https://exemplo.com/outro']], OLD)).toBe('');
});

test('sem o caminho novo na planilha, não cria link quebrado', () => {
    expect(formatOldPaths([['xDrip', 'xdrip', 'https://exemplo.com/x.apk']], OLD)).toBe('');
    expect(formatOldPaths([], OLD)).toBe('');
});
