// El Meet del taller: un contador flotante en el navegador de Dari. Cuenta a la gente cada pocos segundos, guarda el
// pico (show up) y los conteos cuando Dari marca que empieza y termina el pitch. Manda la curva a Work cada minuto.
(async () => {
    const { api, config, estado, h, hora, panel } = window.Work;
    const codigo = (location.pathname.match(/^\/([a-z]{3}-[a-z]{4}-[a-z]{3})/) || [])[1];
    if (!codigo) return;
    const conf = await config();
    if (!conf.ok) return;
    const M = conf.datos.meet;
    const r = await estado();
    const t = r.ok ? r.datos.taller : null;
    if (!t || t.meet_codigo !== codigo || !t.meet_desde) return; // otra reunión: no cuenta nada
    const ahora = Date.now();
    if (ahora < new Date(t.meet_desde) || ahora > new Date(t.meet_hasta)) return;

    const CLAVE = `meet:${t.id}`;
    const s = (await chrome.storage.local.get(CLAVE))[CLAVE] || { muestras: [], pitch_inicio: null, pitch_fin: null };
    let cambio = false;
    let enviado = null;

    function numero(texto) {
        const n = parseInt(texto, 10);
        return Number.isFinite(n) && n >= 0 && n < 100000 ? n : null;
    }

    function porAria() {
        for (const patron of M.aria) {
            const re = new RegExp(patron, 'i');
            for (const el of document.querySelectorAll('[aria-label]')) {
                const m = (el.getAttribute('aria-label') || '').match(re);
                const n = m && numero(m.slice(1).find((g) => /^\d+$/.test(g || '')));
                if (n) return n;
            }
        }
        for (const sel of M.numero) {
            const n = numero((document.querySelector(sel)?.textContent || '').trim());
            if (n) return n;
        }
        return 0;
    }

    // Con mucha gente Meet junta al resto en un mosaico «24 más»: vale 24, no 1.
    function porMosaicos() {
        const reMas = M.mas ? new RegExp(M.mas, 'i') : null;
        const grupos = [];
        let mas = 0;
        if (reMas) {
            for (const el of document.querySelectorAll('div, span')) {
                if (el.childElementCount) continue;
                const m = (el.textContent || '').trim().match(reMas);
                const n = m && numero(m.slice(1).find(Boolean));
                if (n) { mas += n; grupos.push(el); }
            }
        }
        const ids = new Set();
        for (const e of document.querySelectorAll(M.mosaicos)) {
            if (grupos.some((g) => e.contains(g))) continue; // el mosaico «N más» ya cuenta N
            ids.add(e.getAttribute('data-participant-id'));
        }
        return ids.size + mas;
    }

    // El botón de personas no siempre está (ventana angosta): se queda con la lectura más alta.
    function leer() {
        return Math.max(porAria(), porMosaicos()) || null;
    }

    const p = panel('work-meet', { arriba: 16, derecha: 16, ancho: 250 });
    const ahoraEl = h('div', { class: 'num', style: 'font-size:40px' }, '—');
    const picoEl = h('b', {}, '—');
    const iniEl = h('b', {}, '—');
    const finEl = h('b', {}, '—');
    const estadoEl = h('span', { class: 'sub' });
    const actual = () => s.muestras.length ? s.muestras[s.muestras.length - 1][1] : 0;
    const marcar = (campo) => {
        s[campo] = { n: actual(), hora: new Date().toISOString() };
        cambio = true;
        pintar();
        mandar();
    };
    p.titulo('En vivo', '');
    p.cuerpo.append(
        h('div', { class: 'sec' }, ahoraEl, h('div', { class: 'sub' }, 'personas ahora, sin contar a Mario ni a Dari')),
        h('div', { class: 'fila' }, h('span', {}, 'Pico'), picoEl),
        h('div', { class: 'fila' }, h('span', {}, 'Empezó el pitch'), iniEl),
        h('div', { class: 'fila' }, h('span', {}, 'Terminó el pitch'), finEl),
        h('div', { class: 'fila' },
            h('button', { class: 'btn', onclick: () => marcar('pitch_inicio') }, 'Empieza el pitch'),
            h('button', { class: 'btn sec2', onclick: () => marcar('pitch_fin') }, 'Termina')),
        estadoEl);

    function pintar() {
        const pico = s.muestras.reduce((m, x) => (x[1] > m[1] ? x : m), [null, 0]);
        ahoraEl.textContent = s.muestras.length ? actual() : '—';
        picoEl.textContent = pico[0] ? `${pico[1]} · ${hora(pico[0])}` : '—';
        iniEl.textContent = s.pitch_inicio ? `${s.pitch_inicio.n} · ${hora(s.pitch_inicio.hora)}` : '—';
        finEl.textContent = s.pitch_fin ? `${s.pitch_fin.n} · ${hora(s.pitch_fin.hora)}` : '—';
        p.titulo('En vivo', `· ${hora(new Date().toISOString())}`);
        estadoEl.textContent = enviado ? `Guardado en Work ${hora(enviado)}` : 'Los números van solos a Work.';
    }

    async function mandar() {
        await chrome.storage.local.set({ [CLAVE]: s });
        if (!cambio) return;
        cambio = false;
        const res = await api('POST', `/meet/${t.id}`, s);
        if (res.ok) enviado = new Date().toISOString();
        else { cambio = true; estadoEl.textContent = res.error; }
        pintar();
    }

    function muestrear() {
        const leido = leer();
        if (leido === null) return;
        const n = Math.max(0, leido - M.excluir);
        const ultima = s.muestras[s.muestras.length - 1];
        if (!ultima || ultima[1] !== n || Date.now() - new Date(ultima[0]) > 60000) {
            s.muestras.push([new Date().toISOString(), n]);
            cambio = true;
        }
        pintar();
    }

    pintar();
    muestrear();
    setInterval(muestrear, M.cada_segundos * 1000);
    setInterval(mandar, M.enviar_cada_segundos * 1000);
    window.addEventListener('pagehide', () => { cambio = true; mandar(); });
})();
