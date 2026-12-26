// El popup del botón: el taller de la semana, lo que falta hoy y si la extensión está al día.
const BASE_DEFECTO = 'https://work.thelearnation.com';
const $ = (id) => document.getElementById(id);
const pedir = (msg) => new Promise((ok) => chrome.runtime.sendMessage(msg, ok));

function el(tag, clase, texto) {
    const e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto !== undefined) e.textContent = texto;
    return e;
}

function seccion(etiqueta, ...hijos) {
    const s = el('div', 'sec');
    s.append(el('div', 'eti', etiqueta), ...hijos);
    return s;
}

const hora = (iso) => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
const dia = (iso) => new Date(iso).toLocaleDateString('es-AR', { weekday: 'long', day: '2-digit', month: '2-digit' });

function menor(a, b) {
    const x = String(a).split('.').map(Number);
    const y = String(b).split('.').map(Number);
    for (let i = 0; i < 3; i += 1) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
    return false;
}

function version(conf) {
    const mia = chrome.runtime.getManifest().version;
    const deTienda = Boolean(chrome.runtime.getManifest().update_url);
    if (menor(mia, conf.version_minima)) {
        const a = el('a', '', 'Bajá la versión nueva');
        a.href = conf.descarga;
        a.target = '_blank';
        return seccion('Extensión', el('div', 'err', `Esta versión (${mia}) ya no sirve.`), a);
    }
    if (!deTienda && conf.version_ultima && menor(mia, conf.version_ultima)) {
        const a = el('a', '', `Hay una versión nueva (${conf.version_ultima})`);
        a.href = conf.descarga;
        a.target = '_blank';
        return seccion('Extensión', a);
    }
    return null;
}

function taller(d) {
    const t = d.taller;
    const caja = [];
    const titulo = el('b', '', t.inicio_at ? `${dia(t.inicio_at)} · ${hora(t.inicio_at)}` : t.fecha);
    caja.push(seccion('Taller de la semana', titulo,
        el('div', 'sub', `${t.conteos.whatsapp_leads || 0} en los grupos de leads · show up ${t.conteos.show_up || 0}`)));

    const faltan = [];
    if (!d.links.nuevos) faltan.push('el grupo nuevo');
    if (!d.links.antiguos) faltan.push('el grupo de antiguos');
    d.grupos_faltan.forEach((c) => faltan.push(`el de «${c.nombre}»`));
    if (faltan.length) {
        const ul = el('ul');
        faltan.forEach((f) => ul.append(el('li', '', f)));
        caja.push(seccion(`Faltan ${faltan.length} grupos`, ul,
            el('div', 'sub', 'Crealos en WhatsApp Web: la extensión los reconoce y guarda el link.')));
    }

    const revisar = (d.grupos_revisar || []).map((g) => {
        const cual = g.rol === 'antiguos' ? 'el grupo de antiguos' : 'el grupo nuevo';
        if (g.motivo === 'sin_vincular') return `Vincular ${cual}`;
        return g.motivo === 'vieja' ? `Volver a leer la lista: es de hace ${g.dias} ${g.dias === 1 ? 'día' : 'días'}` : `Leer la lista completa: ${cual}`;
    });
    if (revisar.length) {
        const ul = el('ul');
        revisar.forEach((t) => ul.append(el('li', '', t)));
        caja.push(seccion('Grupos para revisar', ul, el('div', 'sub', 'Abrí el grupo en WhatsApp Web: se hace desde el panel.')));
    }

    const ahora = Date.now();
    const pendientes = d.mensajes.filter((m) => !m.enviado);
    const proximo = pendientes.find((m) => new Date(m.momento) > ahora - 60 * 60000);
    if (proximo) {
        const quien = { nuevos: 'grupo nuevo', antiguos: 'grupo de antiguos' }[proximo.grupo] || 'los dos grupos';
        caja.push(seccion('Próximo mensaje', el('b', 'mg', `${dia(proximo.momento)} · ${proximo.hora}`),
            el('div', '', `${proximo.titulo} · ${quien}`),
            el('div', 'sub', 'Abrí el grupo en WhatsApp Web: el panel lo deja listo para enviar.')));
    }
    if (t.meet_codigo && t.meet_desde && !t.terminado) {
        caja.push(seccion('Meet', el('div', '', `El contador se activa el ${dia(t.meet_desde)} a las ${hora(t.meet_desde)}.`)));
    }
    return caja;
}

async function iniciar() {
    const { base, usuario } = await chrome.storage.local.get(['base', 'usuario']);
    const raiz = base || BASE_DEFECTO;
    $('abrir').onclick = () => chrome.tabs.create({ url: `${raiz}/?ventana=workshop` });
    const r = await pedir({ tipo: 'estado' });
    const cuerpo = $('cuerpo');
    cuerpo.replaceChildren();
    if (!r || !r.ok) {
        const b = el('button', 'btn sec2', 'Conectar con Work');
        b.onclick = () => chrome.tabs.create({ url: `${raiz}/?ext=conectar` });
        cuerpo.append(seccion('Sin conectar', el('div', '', r?.status === 401
            ? 'Abrí Work con tu sesión: la extensión se conecta sola.' : (r?.error || 'No pude hablar con Work.')), b));
        return;
    }
    $('quien').textContent = `Conectada como ${r.datos.usuario || usuario || ''}`;
    const conf = await pedir({ tipo: 'config' });
    const aviso = conf?.ok ? version(conf.datos) : null;
    if (aviso) cuerpo.append(aviso);
    if (!r.datos.taller) {
        cuerpo.append(el('p', 'sub', 'No hay taller cargado.'));
        return;
    }
    cuerpo.append(...taller(r.datos));
}

iniciar();
