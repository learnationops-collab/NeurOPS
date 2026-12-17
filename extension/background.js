// La cáscara de la extensión «Work» (ADR-W553, ADR-W561): guarda el token, habla con Work y pone el número de lo
// que falta hoy en el botón. Los scripts de WhatsApp Web y el Meet le piden todo a este archivo.
const BASE_DEFECTO = 'https://work.thelearnation.com';
const CONFIG_VIGENCIA_MS = 10 * 60 * 1000;

async function api(metodo, ruta, cuerpo) {
    const { token, base } = await chrome.storage.local.get(['token', 'base']);
    if (!token) return { error: 'Conectá la extensión: abrí Work con tu sesión.', status: 401 };
    try {
        const r = await fetch(`${base || BASE_DEFECTO}/api/ext${ruta}`, {
            method: metodo,
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Work-Ext-Version': chrome.runtime.getManifest().version },
            body: cuerpo ? JSON.stringify(cuerpo) : undefined,
        });
        const datos = await r.json().catch(() => ({}));
        if (r.status === 401) await chrome.storage.local.remove('token');
        return r.ok ? { ok: true, datos } : { error: datos.error || `Work respondió ${r.status}`, status: r.status };
    } catch {
        return { error: 'Sin conexión con Work' };
    }
}

async function config(forzar) {
    const { config: guardada, config_ts: ts } = await chrome.storage.local.get(['config', 'config_ts']);
    if (!forzar && guardada && Date.now() - (ts || 0) < CONFIG_VIGENCIA_MS) return { ok: true, datos: guardada };
    const r = await api('GET', '/config');
    if (r.ok) await chrome.storage.local.set({ config: r.datos, config_ts: Date.now() });
    return r.ok ? r : (guardada ? { ok: true, datos: guardada } : r);
}

async function refrescar() {
    const r = await api('GET', '/estado');
    if (r.ok) {
        const n = r.datos.pendientes || 0;
        await chrome.action.setBadgeText({ text: n ? String(n) : '' });
        await chrome.action.setBadgeBackgroundColor({ color: '#FF3FA4' });
        await chrome.storage.local.set({ estado: r.datos, estado_ts: Date.now() });
    } else if (r.status === 401) {
        await chrome.action.setBadgeText({ text: '!' });
        await chrome.action.setBadgeBackgroundColor({ color: '#d9a441' });
    }
    return r;
}

chrome.runtime.onMessage.addListener((msg, _sender, responder) => {
    if (msg.tipo === 'api') {
        api(msg.metodo, msg.ruta, msg.cuerpo).then(responder);
    } else if (msg.tipo === 'config') {
        config(msg.forzar).then(responder);
    } else if (msg.tipo === 'estado') {
        refrescar().then(responder);
    } else if (msg.tipo === 'token') {
        chrome.storage.local.set({ token: msg.token, usuario: msg.usuario, base: msg.base })
            .then(() => Promise.all([refrescar(), config(true)]))
            .then(() => responder({ ok: true }));
    } else {
        return false;
    }
    return true; // la respuesta llega después
});

chrome.alarms.create('refrescar', { periodInMinutes: 5 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'refrescar') refrescar(); });
chrome.runtime.onInstalled.addListener(() => { refrescar(); });
chrome.runtime.onStartup.addListener(() => { refrescar(); });
