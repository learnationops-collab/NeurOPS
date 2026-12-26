// Lo que comparten los scripts de WhatsApp Web y el Meet: hablar con Work (por el service worker), armar elementos y
// el panel flotante de Learnation (en un shadow root, para que la página no le cambie el estilo).
window.Work = (() => {
    const pedir = (msg) => new Promise((ok) => {
        try {
            chrome.runtime.sendMessage(msg, (r) => ok(r || { error: 'Sin respuesta de la extensión' }));
        } catch {
            ok({ error: 'La extensión se actualizó: recargá la página' });
        }
    });

    const api = (metodo, ruta, cuerpo) => pedir({ tipo: 'api', metodo, ruta, cuerpo });
    const config = () => pedir({ tipo: 'config' });
    const estado = () => pedir({ tipo: 'estado' });

    function h(tag, props = {}, ...hijos) {
        const el = document.createElement(tag);
        Object.entries(props || {}).forEach(([k, v]) => {
            if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
            else if (k === 'class') el.className = v;
            else if (v !== undefined && v !== null && v !== false) el.setAttribute(k, v === true ? '' : v);
        });
        hijos.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) el.append(c); });
        return el;
    }

    const hora = (iso) => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const dia = (iso) => new Date(iso).toLocaleDateString('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit' });
    const falta = (iso) => {
        const min = Math.round((new Date(iso) - Date.now()) / 60000);
        if (min <= 0) return 'ahora';
        return min < 60 ? `en ${min} min` : `en ${Math.round(min / 60)} h`;
    };
    const esperar = async (buscar, ms = 5000, cada = 250) => {
        const hasta = Date.now() + ms;
        while (Date.now() < hasta) {
            const v = buscar();
            if (v) return v;
            await new Promise((r) => setTimeout(r, cada));
        }
        return null;
    };

    const CSS = `
:host{all:initial}
*{box-sizing:border-box;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif}
.caja{position:fixed;z-index:2147483000;background:#16131f;color:#fff;border:1px solid rgba(255,255,255,.13);
  border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.45);font-size:13px;line-height:1.4}
.cab{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.08);cursor:move;user-select:none}
.logo{width:22px;height:22px;border-radius:6px;background:#FF3FA4;color:#fff;font-weight:800;display:grid;place-items:center;font-size:12px}
.tit{font-weight:700;flex:1}.sub{color:rgba(255,255,255,.55);font-size:12px}
.x{background:none;border:0;color:rgba(255,255,255,.6);cursor:pointer;font-size:16px;padding:0 4px}
.cuerpo{padding:12px;display:flex;flex-direction:column;gap:10px;max-height:70vh;overflow:auto}
.sec{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:6px}
.eti{color:rgba(255,255,255,.5);font-size:11px;text-transform:uppercase;letter-spacing:.04em}
.fila{display:flex;justify-content:space-between;gap:8px;align-items:baseline}
.num{font-size:22px;font-weight:800}.ok{color:#2fbf8f}.warn{color:#d9a441}.err{color:#e85c4a}.mg{color:#ff6ad5}
.btn{background:#FF3FA4;color:#fff;border:0;border-radius:9px;padding:8px 12px;font-weight:700;cursor:pointer;font-size:13px}
.btn:disabled{opacity:.5;cursor:default}.btn.sec2{background:rgba(255,255,255,.1)}
.txt{color:rgba(255,255,255,.75);font-size:12px;white-space:pre-wrap;max-height:90px;overflow:hidden}
label.op{display:flex;gap:8px;align-items:flex-start;padding:6px;border-radius:8px;cursor:pointer}
label.op:hover{background:rgba(255,255,255,.06)}
input[type=text]{width:100%;background:#0e0c14;border:1px solid rgba(255,255,255,.15);color:#fff;border-radius:8px;padding:7px}
ul{margin:0;padding-left:16px;color:rgba(255,255,255,.75)}`;

    /** Un panel flotante movible. Devuelve {raiz, cuerpo, titulo(t, sub), ocultar(), mostrar()}. */
    function panel(id, { arriba = 80, derecha = 24, ancho = 320 } = {}) {
        const host = h('div', { id });
        const sombra = host.attachShadow({ mode: 'open' });
        const caja = h('div', { class: 'caja', style: `top:${arriba}px;right:${derecha}px;width:${ancho}px` });
        const tit = h('span', { class: 'tit' });
        const sub = h('span', { class: 'sub' });
        const cuerpo = h('div', { class: 'cuerpo' });
        const cab = h('div', { class: 'cab' }, h('span', { class: 'logo' }, 'L'), tit, sub,
            h('button', { class: 'x', title: 'Ocultar', onclick: () => { caja.hidden = true; } }, '×'));
        caja.append(cab, cuerpo);
        sombra.append(h('style', {}, CSS), caja);
        document.documentElement.append(host);
        let desde = null;
        cab.addEventListener('mousedown', (e) => {
            const r = caja.getBoundingClientRect();
            desde = { x: e.clientX - r.left, y: e.clientY - r.top };
        });
        window.addEventListener('mousemove', (e) => {
            if (!desde) return;
            caja.style.left = `${Math.max(0, e.clientX - desde.x)}px`;
            caja.style.top = `${Math.max(0, e.clientY - desde.y)}px`;
            caja.style.right = 'auto';
        });
        window.addEventListener('mouseup', () => { desde = null; });
        return {
            caja, cuerpo,
            titulo: (t, s = '') => { tit.textContent = t; sub.textContent = s; },
            ocultar: () => { caja.hidden = true; },
            mostrar: () => { caja.hidden = false; },
            visible: () => !caja.hidden,
        };
    }

    return { api, config, estado, h, hora, dia, falta, esperar, panel };
})();
