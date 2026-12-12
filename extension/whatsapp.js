// WhatsApp Web: reconoce los grupos del taller, cuenta sus miembros, vincula un grupo nuevo (sacando el link solo) y
// deja escrito el mensaje del grupo en la caja. Los selectores llegan de Work (`/api/ext/config`).
(async () => {
    const { api, config, estado, h, hora, falta, esperar, panel } = window.Work;
    const conf = await config();
    if (!conf.ok) return; // sin conectar: no hace nada
    const R = conf.datos.whatsapp;
    const ROLES = { nuevos: 'Grupo nuevo del taller', antiguos: 'Grupo de antiguos', conjunto: 'Conjunto de anuncios' };
    const REPORTAR_CADA_MS = 2 * 60 * 1000;
    const p = panel('work-wa', { arriba: 70, derecha: 20, ancho: 330 });
    p.ocultar();

    let est = null;
    let estTs = 0;
    let abierto = { nombre: null, resp: null };
    const reportado = {};
    let mirando = false;

    const normal = (t) => (t || '').toLowerCase().replace(/[^a-z0-9áéíóúñü]/g, '');
    const q = (sel) => document.querySelector(sel);

    async function refrescar(forzar) {
        if (!forzar && est && Date.now() - estTs < 60000) return est;
        const r = await estado();
        if (r.ok) { est = r.datos; estTs = Date.now(); }
        return est;
    }

    const titulo = () => (q(R.titulo)?.textContent || '').trim();
    function miembros(nombre) {
        const span = [...document.querySelectorAll(R.miembros)]
            .find((s) => s.title && s.title !== nombre && s.title.includes(','));
        return span ? span.title.split(',').map((x) => x.trim()).filter(Boolean) : null;
    }

    async function mirar(nombre, nuevo) {
        mirando = true;
        try {
            const lista = await esperar(() => miembros(nombre), 3000);
            const r = await api('POST', '/wa/grupo', { nombre, participantes: lista });
            reportado[nombre] = Date.now();
            if (abierto.nombre !== nombre) return;
            abierto.resp = r.ok ? r.datos : null;
            if (r.ok && r.datos.del_taller) { await refrescar(); if (nuevo || p.visible()) dibujar(); } else p.ocultar();
        } finally {
            mirando = false;
        }
    }

    const clave = (v) => (v.rol === 'conjunto' ? `conjunto:${v.conjunto_id}` : v.rol);
    const linkDe = (v) => (est?.links || {})[clave(v)] || '';
    const permitidos = (rol) => (rol === 'antiguos' ? ['antiguos', 'ambos'] : ['nuevos', 'ambos']);

    function mensajesDe(v) {
        const enviados = new Set(v.enviados || []);
        const hoy = new Date().toDateString();
        const suyos = (est?.mensajes || []).filter((m) => permitidos(v.rol).includes(m.grupo));
        const ahora = Date.now() + 15 * 60000;
        const toca = suyos.filter((m) => !enviados.has(m.id) && new Date(m.momento) <= ahora
            && new Date(m.momento).toDateString() === hoy);
        const despues = suyos.filter((m) => new Date(m.momento) > ahora).slice(0, 3);
        return { toca, despues };
    }

    async function dejarListo(m, v, aviso) {
        const caja = q(R.caja);
        if (!caja) { aviso.textContent = 'No encontré la caja de mensaje.'; return; }
        const texto = (m.texto || '').replace(/\{grupo\}/g, linkDe(v));
        caja.focus();
        const dt = new DataTransfer();
        dt.setData('text/plain', texto);
        caja.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
        await new Promise((r) => setTimeout(r, 300));
        if (!caja.textContent.trim()) document.execCommand('insertText', false, texto);
        aviso.className = 'mg';
        aviso.textContent = 'Listo en la caja. Revisalo y apretá Enviar.';
        const marca = normal(texto).slice(0, 24);
        const hasta = Date.now() + 15 * 60000;
        let vacia = 0;
        const t = setInterval(async () => {
            const actual = q(R.caja);
            if (Date.now() > hasta || titulo() !== abierto.nombre) { clearInterval(t); return; }
            if ((actual?.textContent || '').trim()) { vacia = 0; return; }
            const salientes = document.querySelectorAll(R.saliente);
            const ultimo = salientes[salientes.length - 1];
            if (ultimo && normal(ultimo.innerText).includes(marca)) {
                clearInterval(t);
                const r = await api('POST', '/wa/enviado', { mensaje_id: m.id, nombre: abierto.nombre });
                aviso.className = r.ok ? 'ok' : 'err';
                aviso.textContent = r.ok ? 'Enviado. Lo marqué como mandado en Work.' : r.error;
                if (r.ok) { reportado[abierto.nombre] = 0; }
            } else if (++vacia > 5) {
                clearInterval(t); // la borró sin mandarla
                aviso.textContent = '';
            }
        }, 1000);
    }

    async function sacarLink() {
        const L = R.link;
        const patron = new RegExp(L.patron);
        q(L.abrir_info)?.click();
        const invitar = new RegExp(L.invitar, 'i');
        const boton = await esperar(() => {
            const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            for (let n = w.nextNode(); n; n = w.nextNode()) {
                if (invitar.test(n.textContent.trim())) return n.parentElement.closest('[role="button"], [role="listitem"], li') || n.parentElement;
            }
            return null;
        }, L.espera_ms);
        if (!boton) return null;
        boton.click();
        const link = await esperar(() => (document.body.innerText.match(patron) || [])[0], L.espera_ms);
        document.querySelectorAll(L.cerrar).forEach((b) => b.closest('[role="button"], button')?.click());
        return link;
    }

    async function vincular(cuerpo, aviso) {
        aviso.className = 'sub';
        aviso.textContent = 'Guardando…';
        const r = await api('POST', '/wa/vincular', { nombre: abierto.nombre, ...cuerpo });
        if (!r.ok) { aviso.className = 'err'; aviso.textContent = r.error; return; }
        abierto.resp = r.datos;
        await refrescar(true);
        dibujar();
    }

    function seccionGrupo(r) {
        const v = r.vinculo;
        const nombreConjunto = (est?.conjuntos || []).find((c) => c.id === v.conjunto_id)?.nombre;
        const aviso = h('div', { class: 'sub' });
        const link = linkDe(v);
        const filaLink = v.rol === 'ninguno' ? null : link
            ? h('div', { class: 'ok' }, `✓ Link guardado en Work · ${link.replace('https://', '')}`)
            : h('div', {}, h('div', { class: 'warn' }, 'Falta el link: las landings no mandan acá.'),
                h('button', { class: 'btn sec2', onclick: async (e) => {
                    e.target.disabled = true;
                    aviso.textContent = 'Abriendo «Invitar con enlace»…';
                    const url = await sacarLink();
                    if (url) await vincular({ rol: v.rol, conjunto_id: v.conjunto_id, url }, aviso);
                    else { aviso.className = 'err'; aviso.textContent = 'No pude sacarlo: pegalo en Workshop de la semana.'; e.target.disabled = false; }
                } }, 'Sacar el link'));
        return h('div', { class: 'sec' },
            h('div', { class: 'eti' }, 'Este grupo'),
            h('b', {}, v.rol === 'conjunto' ? `Conjunto «${nombreConjunto || v.conjunto_id}»` : ROLES[v.rol]),
            h('div', { class: 'fila' }, h('span', {}, 'Miembros'), h('span', { class: 'num' }, r.miembros ?? v.miembros ?? '—')),
            h('div', { class: 'fila' }, h('span', {}, 'Agendaron'), h('span', { class: 'num mg' }, v.agendaron ?? 0)),
            filaLink, aviso);
    }

    function seccionMensajes(v) {
        const { toca, despues } = mensajesDe(v);
        const caja = h('div', { class: 'sec' }, h('div', { class: 'eti' }, 'Mensaje del grupo'));
        if (!toca.length) caja.append(h('div', { class: 'sub' }, 'Hoy no hay mensajes pendientes en este grupo.'));
        toca.forEach((m) => {
            const aviso = h('div', { class: 'sub' });
            caja.append(
                h('div', { class: 'fila' }, h('b', {}, `${m.hora} · ${m.titulo}`), h('span', { class: 'mg' }, falta(m.momento))),
                h('div', { class: 'txt' }, m.texto || '(sin texto: escribilo en Workshop de la semana)'),
                h('button', { class: 'btn', disabled: !m.texto, onclick: () => dejarListo(m, v, aviso) }, 'Dejar listo en el chat'),
                aviso);
        });
        if (despues.length) {
            caja.append(h('div', { class: 'eti' }, 'Después, en este grupo'),
                h('ul', {}, despues.map((m) => h('li', {}, `${new Date(m.momento).toLocaleDateString('es-AR', { weekday: 'short' })} ${hora(m.momento)} · ${m.titulo}`))));
        }
        return caja;
    }

    function seccionVincular(r) {
        const aviso = h('div', { class: 'sub' });
        const sug = r.sugerencia || {};
        const faltan = new Set((est?.grupos_faltan || []).map((c) => c.id));
        const opciones = [
            ...(est?.conjuntos || []).map((c) => ({ rol: 'conjunto', conjunto_id: c.id, txt: `${c.nombre}${faltan.has(c.id) ? ' · le falta grupo' : ''}`, sub: 'conjunto de anuncios' })),
            { rol: 'nuevos', txt: 'Grupo nuevo del taller', sub: 'las landings sin conjunto propio' },
            { rol: 'antiguos', txt: 'Grupo de antiguos', sub: 'la invitación de la campaña' },
            { rol: 'ninguno', txt: 'No es del taller', sub: '' },
        ];
        let elegida = opciones.find((o) => o.rol === sug.rol && (o.rol !== 'conjunto' || o.conjunto_id === sug.conjunto_id)) || null;
        const lista = h('div', {}, opciones.map((o) => h('label', { class: 'op' },
            h('input', { type: 'radio', name: 'rol', checked: o === elegida, onchange: () => { elegida = o; } }),
            h('span', {}, h('b', {}, o.txt), o.sub ? h('div', { class: 'sub' }, o.sub) : null))));
        const boton = h('button', { class: 'btn', onclick: async () => {
            if (!elegida) { aviso.textContent = 'Elegí de qué es el grupo.'; return; }
            boton.disabled = true;
            const cuerpo = { rol: elegida.rol, conjunto_id: elegida.conjunto_id };
            if (elegida.rol !== 'ninguno' && !linkDe(cuerpo)) {
                aviso.textContent = 'Saco el link desde «Invitar con enlace»…';
                cuerpo.url = await sacarLink();
            }
            await vincular(cuerpo, aviso);
            boton.disabled = false;
        } }, 'Vincular al taller');
        return h('div', { class: 'sec' }, h('div', { class: 'eti' }, 'Grupo nuevo'),
            h('div', {}, `Por la fecha del nombre parece del taller del ${r.fecha.slice(8, 10)}/${r.fecha.slice(5, 7)}.`),
            h('b', {}, 'Es el grupo de'), lista, h('div', { class: 'sub' },
                'Al vincularlo, la extensión abre «Invitar con enlace», copia el link y lo guarda en Work.'), boton, aviso);
    }

    function dibujar() {
        const r = abierto.resp;
        if (!r || !r.del_taller) { p.ocultar(); return; }
        p.titulo(`Workshop · ${r.fecha.slice(8, 10)}/${r.fecha.slice(5, 7)}`, 'Conectada');
        p.cuerpo.replaceChildren();
        if (r.vinculo) {
            p.cuerpo.append(seccionGrupo(r));
            if (r.vinculo.rol !== 'ninguno' && est?.taller?.id === r.evento_id) p.cuerpo.append(seccionMensajes(r.vinculo));
        } else {
            p.cuerpo.append(seccionVincular(r));
        }
        p.mostrar();
    }

    function marcarLista() {
        const vinculados = new Set(Object.entries(est?.wa_grupos || {})
            .filter(([, v]) => v.rol && v.rol !== 'ninguno').map(([k]) => k));
        document.querySelectorAll(R.nombre_en_lista).forEach((s) => {
            if (!vinculados.has(s.title) || s.dataset.workMarca) return;
            s.dataset.workMarca = '1';
            s.append(h('span', { style: 'margin-left:6px;background:#FF3FA4;color:#fff;border-radius:4px;padding:0 4px;font-size:10px;font-weight:800' }, 'L'));
        });
    }

    await refrescar(true);
    setInterval(async () => {
        if (mirando) return;
        const nombre = q(R.chat) ? titulo() : '';
        if (!nombre) { abierto = { nombre: null, resp: null }; p.ocultar(); return; }
        if (nombre !== abierto.nombre) {
            abierto = { nombre, resp: null };
            p.ocultar();
            await mirar(nombre, true);
        } else if (abierto.resp?.del_taller && Date.now() - (reportado[nombre] || 0) > REPORTAR_CADA_MS) {
            await mirar(nombre);
        }
    }, 1500);
    setInterval(async () => { await refrescar(); marcarLista(); }, 5000);
})();
