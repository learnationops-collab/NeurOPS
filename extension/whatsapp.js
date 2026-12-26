// WhatsApp Web: reconoce los grupos del taller, cuenta sus miembros (y lee la lista completa cuando Dari lo pide), vincula un grupo nuevo (sacando el link solo) y
// deja escrito el mensaje del grupo en la caja. Los selectores llegan de Work (`/api/ext/config`).
(async () => {
    const { api, config, estado, h, hora, dia, falta, esperar, panel } = window.Work;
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
        // Tocar el botón cuenta como mandado (ADR-W593): no se espera a ver el mensaje en el chat.
        const r = await api('POST', '/wa/enviado', { mensaje_id: m.id, nombre: abierto.nombre });
        aviso.className = r.ok ? 'ok' : 'err';
        aviso.textContent = r.ok ? 'Listo en la caja y marcado en Work. Apretá Enviar.' : r.error;
        if (r.ok) { reportado[abierto.nombre] = 0; }
    }

    // El primer elemento cuyo texto coincide (el del nodo o el de su padre, que puede venir partido), fuera de `fuera`.
    function elementoCon(patron, fuera) {
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
            const e = n.parentElement;
            if (fuera && e.closest(fuera)) continue;
            if (patron.test(n.textContent.trim()) || patron.test(e.textContent.trim())) return e;
        }
        return null;
    }
    const botonCon = (patron, fuera) => {
        const e = elementoCon(patron, fuera);
        return e && (e.closest('[role="button"], button, [role="listitem"], li') || e);
    };

    const ultimo = (sel) => [...document.querySelectorAll(sel)].pop();

    // El elemento que se desplaza y tiene las filas de los miembros.
    function listaDe(raiz, C) {
        const cajas = [...raiz.querySelectorAll('*'), raiz].filter((e) => e.scrollHeight > e.clientHeight + 20 && e.clientHeight > 100
            && e.querySelector(C.fila) && /(auto|scroll)/.test(getComputedStyle(e).overflowY));
        return cajas.sort((a, b) => b.querySelectorAll(C.fila).length - a.querySelectorAll(C.fila).length)[0] || null;
    }

    // De una fila, el teléfono si se ve; si no, el nombre (a quien está agendado WhatsApp lo muestra por nombre).
    function miembroDe(fila, C) {
        const tel = [...fila.querySelectorAll('span')].map((s) => s.textContent.trim()).find((t) => new RegExp(`^${R.telefono}$`).test(t));
        return tel || (fila.querySelector(C.nombre)?.textContent || '').trim();
    }

    /** Recorre la lista de miembros del grupo abierto. {lista, total} o {error}. Se corta si se cambia de grupo. */
    async function leerLista(avisar) {
        const C = R.lista_completa;
        const nombre = abierto.nombre;
        const patron = new RegExp(C.total, 'i');
        // Si ya está abierta «Ver todos», se usa esa.
        let dialogo = ultimo(C.dialogo);
        let total = null;
        const buscarTotal = () => {
            const e = elementoCon(patron, C.fuera);
            const m = e && [...e.childNodes].map((n) => n.textContent.trim()).concat(e.textContent.trim()).map((t) => t.match(patron)).find(Boolean);
            return m ? Number(m[1].replace(/\D/g, '')) : null;
        };
        if (!dialogo?.querySelector(C.fila)) {
            if (!buscarTotal()) q(R.link.abrir_info)?.click();
            total = await esperar(buscarTotal, R.link.espera_ms);
            const todos = await esperar(() => botonCon(new RegExp(C.ver_todos, 'i'), C.fuera), 2500);
            if (todos) {
                todos.click();
                dialogo = await esperar(() => { const d = ultimo(C.dialogo); return d?.querySelector(C.fila) ? d : null; }, R.link.espera_ms);
                if (!dialogo) return { error: 'No se abrió la lista. Abrí «Ver todos» en la info del grupo y tocá de nuevo.' };
            } else dialogo = null;
        }
        total = total || buscarTotal();
        if (!total) return { error: 'No encontré cuántos miembros son. Abrí la info del grupo y tocá de nuevo.' };
        const raiz = dialogo || document.body;
        const vistos = new Set();
        const juntar = (donde) => donde.querySelectorAll(C.fila).forEach((f) => {
            const quien = f.closest(C.fuera) ? '' : miembroDe(f, C);
            if (quien) vistos.add(quien);
        });
        const caja = listaDe(raiz, C);
        if (caja) caja.scrollTop = 0;
        const hasta = Date.now() + C.tope_ms;
        let quietas = 0;
        let vuelta = 1;
        while (Date.now() < hasta && quietas < 4 && vistos.size < total) {
            await new Promise((r) => setTimeout(r, C.pausa_ms));
            if (titulo() !== nombre) return { error: 'Cambiaste de grupo: la lectura se cortó.' };
            const antes = vistos.size;
            juntar(caja || raiz);
            avisar(`Leyendo… ${vistos.size} de ${total}`);
            const fondo = !caja || caja.scrollTop + caja.clientHeight >= caja.scrollHeight - 4;
            quietas = vistos.size === antes && fondo ? quietas + 1 : 0;
            if (caja && !fondo) caja.scrollTop += Math.round(caja.clientHeight * 0.8);
            // Si WhatsApp tardó en dibujar, quedaron filas sin ver: otra vuelta desde arriba.
            else if (caja && quietas === 2 && vuelta < 3) { vuelta += 1; quietas = 0; caja.scrollTop = 0; }
        }
        if (!vistos.size) return { error: 'No encontré la lista. Abrí «Ver todos» en la info del grupo y tocá de nuevo.' };
        if (dialogo) [...dialogo.querySelectorAll(R.link.cerrar)].slice(0, 1).forEach((b) => (b.closest('[role="button"], button') || b).click());
        return { lista: [...vistos], total };
    }

    async function guardarLista(aviso) {
        const nombre = abierto.nombre;
        mirando = true; // mientras recorre la lista, no se lee el renglón de arriba
        aviso.className = 'sub';
        try {
            const l = await leerLista((t) => { aviso.textContent = t; });
            if (l.error) { aviso.className = 'err'; aviso.textContent = l.error; return; }
            // Con menos de la mitad no se da por completa: se avisa y no se pisa lo guardado.
            if (l.lista.length < l.total / 2) {
                aviso.className = 'err';
                aviso.textContent = `Solo pude leer ${l.lista.length} de ${l.total}. No se guardó: probá de nuevo con la lista abierta.`;
                return;
            }
            const r = await api('POST', '/wa/grupo', { nombre, participantes: l.lista, total: l.total });
            if (!r.ok) { aviso.className = 'err'; aviso.textContent = r.error; return; }
            reportado[nombre] = Date.now();
            abierto.resp = r.datos;
            await refrescar(true);
            dibujar();
        } catch (e) {
            aviso.className = 'err';
            aviso.textContent = `No pude leer la lista: ${e.message}`;
        } finally {
            mirando = false;
        }
    }

    async function sacarLink() {
        const L = R.link;
        const patron = new RegExp(L.patron);
        q(L.abrir_info)?.click();
        const invitar = new RegExp(L.invitar, 'i');
        const boton = await esperar(() => botonCon(invitar), L.espera_ms);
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

    // Los números de los miembros: con ellos Work sabe quién agendó y a quién invitar a la próxima clase.
    function seccionNumeros(v) {
        const aviso = h('div', { class: 'sub' });
        const sinNumero = v.completa_at ? (v.miembros || 0) - (v.con_telefono || 0) : 0;
        const boton = h('button', { class: v.completa_at ? 'btn sec2' : 'btn', onclick: async () => {
            boton.disabled = true;
            await guardarLista(aviso);
            boton.disabled = false;
        } }, v.completa_at ? 'Leer de nuevo' : 'Leer la lista completa');
        return h('div', { class: 'sec' }, h('div', { class: 'eti' }, 'Números'),
            h('div', { class: 'fila' }, h('span', {}, 'Guardados en Work'), h('span', { class: 'num' }, v.con_telefono ?? '—')),
            h('div', { class: v.completa_at ? 'sub' : 'warn' }, v.completa_at
                ? `Lista leída el ${dia(v.completa_at)} a las ${hora(v.completa_at)}` : 'Hasta ahora solo se leyó a los que WhatsApp muestra arriba.'),
            sinNumero > 0 ? h('div', { class: 'sub' }, `Faltan ${sinNumero}: a los agendados WhatsApp los muestra por nombre, sin el número.`) : null,
            boton, aviso);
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
            if (R.lista_completa && ['nuevos', 'conjunto'].includes(r.vinculo.rol)) p.cuerpo.append(seccionNumeros(r.vinculo));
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
