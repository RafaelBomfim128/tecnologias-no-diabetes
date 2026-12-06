const fs = require('fs')
const path = require('path')
const os = require('os')

// public/ (arquivos mantidos à mão) -> dist/ (site gerado); .cache/ guarda cópias para o modo offline
function setup() {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'saida-'))
    const paths = {
        staticDir: path.join(base, 'public'),
        outputDir: path.join(base, 'dist'),
        cacheDir: path.join(base, 'cache')
    }
    jest.resetModules()
    jest.doMock('../../src/config/constants', () => ({ paths }))
    return paths
}

afterEach(() => jest.dontMock('../../src/config/constants'))

describe('copyStatic', () => {
    it('copies public to dist without overwriting the generated CSS', () => {
        const paths = setup()
        fs.mkdirSync(path.join(paths.staticDir, 'css'), { recursive: true })
        fs.mkdirSync(path.join(paths.staticDir, 'pdfs/Diversos'), { recursive: true })
        fs.writeFileSync(path.join(paths.staticDir, 'pdfs/Diversos/a.pdf'), 'pdf')
        fs.writeFileSync(path.join(paths.staticDir, 'css/tailwind.css'), 'css velho')
        fs.mkdirSync(path.join(paths.outputDir, 'css'), { recursive: true })
        fs.writeFileSync(path.join(paths.outputDir, 'css/tailwind.css'), 'css novo')

        const { copyStatic } = require('../../src/generators/copyStatic')
        copyStatic()

        expect(fs.readFileSync(path.join(paths.outputDir, 'pdfs/Diversos/a.pdf'), 'utf8')).toBe('pdf')
        expect(fs.readFileSync(path.join(paths.outputDir, 'css/tailwind.css'), 'utf8')).toBe('css novo')
    })
})

describe('encrypted quiz file', () => {
    it('keeps a copy in the cache and restores it in an offline build', async () => {
        const paths = setup()
        const generate = require('../../src/generators/generateEncryptedQuizFile')
        await generate([])
        const file = path.join(paths.outputDir, 'encrypted-questions.json')
        const original = fs.readFileSync(file, 'utf8')

        fs.rmSync(paths.outputDir, { recursive: true, force: true })
        expect(generate.restoreEncryptedQuizFile()).toBe(true)
        expect(fs.readFileSync(file, 'utf8')).toBe(original)
    })

    it('reports when there is nothing to restore', () => {
        setup()
        const generate = require('../../src/generators/generateEncryptedQuizFile')
        expect(generate.restoreEncryptedQuizFile()).toBe(false)
    })
})
