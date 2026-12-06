const { formatGroups, formatGroupRedirects, displayName } = require('../../src/formatters/groupsFormatter');

describe('groupsFormatter', () => {
    const rows = [
        ['Sibionics 1 - Tecnologias no Diabetes', 'Sibionics', 'https://chat.whatsapp.com/A', 'Lotado'],
        ['Sibionics 2 - Tecnologias no Diabetes', 'Sibionics', 'https://chat.whatsapp.com/B', 'Aberto'],
        ['Sibionics 3', 'Sibionics', 'https://chat.whatsapp.com/C', 'Aberto'],
        ['xDrip / Zukka', 'xDrip, iOS', 'https://chat.whatsapp.com/D', '', 'Descrição', ''],
        ['Bomba Medtrum', 'Bombas', 'https://chat.whatsapp.com/E', 'Aberto', '', 'medtrum'],
        ['Sem link', 'Libre', '', 'Aberto']
    ];

    it('usa o primeiro grupo aberto de cada família no link curto', () => {
        const groups = formatGroups(rows);
        expect(groups).toHaveLength(5);
        expect(groups.filter(g => g.isMain).map(g => g.link)).toEqual([
            'https://chat.whatsapp.com/B', 'https://chat.whatsapp.com/D', 'https://chat.whatsapp.com/E'
        ]);
        expect(formatGroupRedirects(groups)).toBe([
            'grupo-sibionics  https://chat.whatsapp.com/B  302',
            'grupo-xdrip  https://chat.whatsapp.com/D  302',
            'grupo-medtrum  https://chat.whatsapp.com/E  302'
        ].join('\n'));
    });

    it('aceita várias categorias e situação vazia como aberto', () => {
        const xdrip = formatGroups(rows).find(g => g.shortPath === 'grupo-xdrip');
        expect(xdrip).toMatchObject({ categories: ['xDrip', 'iOS'], open: true, description: 'Descrição' });
    });

    it('tira o sufixo " - Tecnologias no Diabetes" do nome exibido', () => {
        expect(displayName('Sibionics 2 - Tecnologias  no Diabetes')).toBe('Sibionics 2');
        expect(displayName('Smart 2.0 - Grupo 2- Tecnologias no Diabetes')).toBe('Smart 2.0 - Grupo 2');
        expect(displayName('Tecnologias no Diabetes 2')).toBe('Tecnologias no Diabetes 2');
    });
});
