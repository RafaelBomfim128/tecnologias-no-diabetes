const { getYouTubeId, detectTutorialType, detectPlatform } = require('../../src/utils/linkInfo');

describe('linkInfo', () => {
    describe('getYouTubeId()', () => {
        it.each([
            ['https://youtu.be/BBEQmwHWxEY', 'BBEQmwHWxEY'],
            ['https://youtu.be/NLRSTAeuGOQ?si=iMDhEhCokeppQiaI', 'NLRSTAeuGOQ'],
            ['https://www.youtube.com/watch?v=FV-KvphC8K0&t=2425s', 'FV-KvphC8K0'],
            ['https://www.youtube.com/shorts/sozZ-LrQPWs', 'sozZ-LrQPWs'],
            ['https://youtube.com/shorts/itoqTKbbDK0', 'itoqTKbbDK0'],
            ['https://www.youtube.com/watch?app=desktop&v=nLRBXR7V3yU', 'nLRBXR7V3yU'],
            ['https://www.instagram.com/reel/C-IxSeKRrKX/', null],
            ['texto qualquer', null]
        ])('%s -> %s', (url, expected) => {
            expect(getYouTubeId(url)).toBe(expected);
        });
    });

    describe('detectTutorialType()', () => {
        it('identifica vídeo do YouTube e monta a miniatura', () => {
            expect(detectTutorialType('https://youtu.be/BBEQmwHWxEY')).toMatchObject({
                type: 'video', label: 'Vídeo', action: 'Assistir', filter: 'video',
                thumb: 'https://i.ytimg.com/vi/BBEQmwHWxEY/mqdefault.jpg'
            });
        });

        it('identifica vídeo curto (Shorts)', () => {
            expect(detectTutorialType('https://www.youtube.com/shorts/sozZ-LrQPWs')).toMatchObject({ type: 'short', label: 'Vídeo curto' });
        });

        it.each([
            ['https://www.instagram.com/reel/C-IxSeKRrKX/?igsh=x', 'instagram'],
            ['https://github.com/x/y/releases/download/1.0.0/Guia.pdf', 'pdf'],
            ['https://drive.google.com/file/d/abc/view', 'doc'],
            ['https://tecnologiasnodiabetes.com.br/gerador-qr-code-juggluco-smart2.html', 'tool'],
            ['https://loja.accu-chek.com.br/compatibilidade', 'site'],
            ['', 'site']
        ])('%s -> %s', (url, type) => {
            expect(detectTutorialType(url).type).toBe(type);
        });
    });

    describe('detectPlatform()', () => {
        it.each([
            ['https://github.com/NightscoutFoundation/xDrip/releases/download/2026.04.29/xDrip-plus.apk', 'apk', 'android'],
            ['https://vitaldiary.vercel.app/?download=apk', 'apk', 'android'],
            ['https://play.google.com/store/apps/details?id=tk.glucodata', 'android', 'android'],
            ['https://apps.apple.com/br/app/librelinkup/id1234323923', 'iphone', 'iphone'],
            ['https://github.com/x/GlucoseTaskbar/releases/download/v1.1.0/GlucoseTaskbarInstaller-1.1.0.exe', 'windows', 'computer'],
            ['https://github.com/x/y/releases/download/1.0.0/Accu-Chek.360.zip', 'computer', 'computer'],
            ['https://docs.google.com/forms/d/e/abc/viewform', 'form', 'other'],
            ['https://tndnightscout.duckdns.org/', 'web', 'other']
        ])('%s -> %s', (url, key, filter) => {
            expect(detectPlatform(url)).toMatchObject({ key, filter });
        });
    });
});
