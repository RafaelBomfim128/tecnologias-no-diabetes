const { renderRichText, plainText } = require('../../src/utils/richText')

describe('renderRichText', () => {
    it('turns numbered lines into steps and dashes into a list', () => {
        const html = renderRichText('Faça assim:\n1. Abra o **xDrip**\n2) Toque em Iniciar\n\n- Opção A\n- Opção B')
        expect(html).toBe('<p>Faça assim:</p><ol class="steps"><li>Abra o <strong>xDrip</strong></li><li>Toque em Iniciar</li></ol><ul class="bullets"><li>Opção A</li><li>Opção B</li></ul>')
    })

    it('keeps counting the steps after a list, a box or an image in the middle', () => {
        const html = renderRichText('1. Abra o app\n2. Escolha:\n- Opção A\n- Opção B\n3. Espere\n4. Confira\nDica: aguarde\n\n5. Pronto')
        expect(html).toContain('</ul><ol class="steps" start="3" style="counter-reset:step 2"><li>Espere</li><li>Confira</li></ol>')
        expect(html).toContain('<ol class="steps" start="5" style="counter-reset:step 4"><li>Pronto</li></ol>')
        expect(html.startsWith('<ol class="steps"><li>Abra o app</li>')).toBe(true)
    })

    it('starts again at 1 when the text does', () => {
        const html = renderRichText('**Samsung**\n1. Ligue\n\n**Motorola**\n1. Abra')
        expect(html).toBe('<p><strong>Samsung</strong></p><ol class="steps"><li>Ligue</li></ol><p><strong>Motorola</strong></p><ol class="steps"><li>Abra</li></ol>')
    })

    it('creates warning and tip boxes', () => {
        const html = renderRichText('Atenção: não remova o sensor\ncontinua aqui\n\nDica: deixe o Bluetooth ligado')
        expect(html).toBe('<div class="callout callout--warn"><strong class="callout__label">Atenção</strong><p>Não remova o sensor<br>continua aqui</p></div><div class="callout callout--tip"><strong class="callout__label">Dica</strong><p>Deixe o Bluetooth ligado</p></div>')
    })

    it('keeps old HTML answers and links plain addresses', () => {
        const html = renderRichText('Veja <a href="https://a.com">aqui</a> ou https://b.com/x.')
        expect(html).toBe('<p>Veja <a href="https://a.com">aqui</a> ou <a href="https://b.com/x" target="_blank" rel="noopener">https://b.com/x</a>.</p>')
    })

    it('drops images that were not downloaded', () => {
        expect(renderRichText('Imagem: https://x.com/a.png Legenda')).toBe('')
        expect(renderRichText('Imagem: https://x.com/a.png Legenda', { imageFor: () => 'img/faq/a.webp' }))
            .toBe('<figure class="shot"><img src="img/faq/a.webp" alt="Legenda" loading="lazy" decoding="async"><figcaption>Legenda</figcaption></figure>')
    })

    it('extracts plain text', () => {
        expect(plainText('<p>Um<br>dois</p><ol class="steps"><li>três</li></ol>')).toBe('Um dois três')
    })
})
