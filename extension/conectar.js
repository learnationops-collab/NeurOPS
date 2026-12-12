// En Work: si la extensión no tiene token (o se pidió con ?ext=conectar), lo saca con la sesión abierta.
(async () => {
    const { token } = await chrome.storage.local.get('token');
    if (token && !location.search.includes('ext=conectar')) return;
    const jwt = sessionStorage.getItem('auth_token') || localStorage.getItem('auth_token');
    const headers = { 'X-Work-Ext': '1' };
    if (jwt) headers.Authorization = `Bearer ${jwt}`;
    try {
        const r = await fetch('/api/ext/token', { credentials: 'include', headers });
        if (!r.ok) return; // sin sesión o sin el rol: no se conecta
        const d = await r.json();
        chrome.runtime.sendMessage({ tipo: 'token', token: d.token, usuario: d.nombre, base: location.origin });
    } catch (e) {
        console.warn('Work: no se pudo conectar la extensión', e);
    }
})();
