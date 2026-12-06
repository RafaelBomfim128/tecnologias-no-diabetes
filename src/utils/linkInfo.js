// Descobre informações a partir do link (URL) cadastrado na planilha,
// para que os administradores não precisem preencher nada a mais.

function safeUrl(url) {
    try {
        return new URL(String(url || '').trim());
    } catch (e) {
        return null;
    }
}

function getYouTubeId(url) {
    const u = safeUrl(url);
    if (!u) return null;
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id = null;

    if (host === 'youtu.be') {
        id = u.pathname.split('/')[1];
    } else if (host === 'youtube.com' || host === 'music.youtube.com') {
        if (u.searchParams.get('v')) {
            id = u.searchParams.get('v');
        } else {
            const m = u.pathname.match(/^\/(shorts|embed|live|v)\/([^/?#]+)/);
            if (m) id = m[2];
        }
    }

    return id && /^[A-Za-z0-9_-]{6,}$/.test(id) ? id : null;
}

function isYouTubeShort(url) {
    const u = safeUrl(url);
    return Boolean(u && /youtube\.com$/.test(u.hostname.replace(/^www\./, '')) && u.pathname.startsWith('/shorts/'));
}

const TUTORIAL_TYPES = {
    video: { label: 'Vídeo', action: 'Assistir', icon: 'circle-play', filter: 'video' },
    short: { label: 'Vídeo curto', action: 'Assistir', icon: 'clapperboard', filter: 'video' },
    instagram: { label: 'Instagram', action: 'Abrir', icon: 'camera', filter: 'video' },
    pdf: { label: 'PDF', action: 'Abrir', icon: 'file-text', filter: 'doc' },
    doc: { label: 'Documento', action: 'Abrir', icon: 'file-text', filter: 'doc' },
    tool: { label: 'Ferramenta', action: 'Abrir', icon: 'wrench', filter: 'site' },
    site: { label: 'Site', action: 'Abrir', icon: 'external-link', filter: 'site' }
};

function detectTutorialType(url) {
    const u = safeUrl(url);
    if (!u) return { type: 'site', ...TUTORIAL_TYPES.site, thumb: null };
    const host = u.hostname.replace(/^www\./, '');
    const path = u.pathname.toLowerCase();
    const ytId = getYouTubeId(url);

    if (ytId) {
        const type = isYouTubeShort(url) ? 'short' : 'video';
        return { type, ...TUTORIAL_TYPES[type], youtubeId: ytId, thumb: `https://i.ytimg.com/vi/${ytId}/mqdefault.jpg` };
    }
    if (host.endsWith('instagram.com')) return { type: 'instagram', ...TUTORIAL_TYPES.instagram, thumb: null };
    if (path.endsWith('.pdf') || /pdf/i.test(u.search) || host === 'freestyleserver.com') {
        return { type: 'pdf', ...TUTORIAL_TYPES.pdf, thumb: null };
    }
    if (host === 'drive.google.com' || host === 'docs.google.com') return { type: 'doc', ...TUTORIAL_TYPES.doc, thumb: null };
    if (host === 'tecnologiasnodiabetes.com.br') return { type: 'tool', ...TUTORIAL_TYPES.tool, thumb: null };
    return { type: 'site', ...TUTORIAL_TYPES.site, thumb: null };
}

const PLATFORMS = {
    apk: { label: 'Android (APK)', filter: 'android', action: 'Baixar', icon: 'package' },
    android: { label: 'Play Store', filter: 'android', action: 'Baixar', icon: 'smartphone' },
    iphone: { label: 'iPhone', filter: 'iphone', action: 'Baixar', icon: 'smartphone' },
    windows: { label: 'Windows', filter: 'computer', action: 'Baixar', icon: 'monitor' },
    computer: { label: 'Computador', filter: 'computer', action: 'Baixar', icon: 'laptop' },
    form: { label: 'Formulário', filter: 'other', action: 'Pedir acesso', icon: 'file-text' },
    web: { label: 'Site', filter: 'other', action: 'Abrir site', icon: 'external-link' }
};

function detectPlatform(url) {
    const u = safeUrl(url);
    if (!u) return { key: 'web', ...PLATFORMS.web };
    const host = u.hostname.replace(/^www\./, '');
    const path = u.pathname.toLowerCase();
    let key = 'web';

    if (/\.apk$/.test(path) || /download=apk/i.test(u.search)) key = 'apk';
    else if (host === 'play.google.com') key = 'android';
    else if (host === 'apps.apple.com' || host === 'itunes.apple.com') key = 'iphone';
    else if (/\.exe$|\.msi$/.test(path)) key = 'windows';
    else if (/\.zip$|\.dmg$/.test(path)) key = 'computer';
    else if (host === 'docs.google.com' && path.includes('/forms/')) key = 'form';

    return { key, ...PLATFORMS[key] };
}

module.exports = { getYouTubeId, isYouTubeShort, detectTutorialType, detectPlatform, TUTORIAL_TYPES, PLATFORMS };
