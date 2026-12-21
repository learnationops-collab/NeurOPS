import { toast } from '../../../../../components/standard';
import { actualizar, coleccionDe, docDe, guardar } from './store';
import { leerDoc } from './api';
import { bloquesDe, lista, nuevoId, ordenFinal, piezasDe } from './modelo';

// Las escrituras de Producción, con los mismos campos que Learnation Marketing.

const ahora = () => new Date().toISOString();
const deshacer = (texto, volver) => toast(texto, 'success', { label: 'Deshacer', onClick: volver });

/** Un guion nuevo, en Idea, al final de la lista. */
export function crearCreativo(nombre = '') {
    const id = nuevoId('c');
    guardar('creativos', id, {
        nombre, criterios: {}, body: '', bodyBloques: [], estado: 'idea', app: 'anuncios', referencia: '',
        bodyGrabado: false, orden: ordenFinal(lista(coleccionDe('creativos'))), creado: ahora(),
    });
    return id;
}

export const ponerCampos = (id, cambio) => actualizar('creativos', id, cambio);

/** Cambia el estado y ofrece deshacer. */
export function cambiarEstado(id, estado, extra = {}) {
    const c = docDe('creativos', id);
    if (!c || c.estado === estado) return;
    const antes = { estado: c.estado };
    Object.keys(extra).forEach((k) => { antes[k] = c[k] ?? null; });
    actualizar('creativos', id, { estado, ...extra });
    deshacer(`«${c.nombre || 'Sin nombre'}» pasó a otra etapa`, () => actualizar('creativos', id, antes));
}

/** Borrado blando: va a la papelera, con deshacer. */
export function borrarCreativo(id) {
    const c = docDe('creativos', id);
    actualizar('creativos', id, { borrado: ahora() });
    deshacer(`«${c?.nombre || 'Sin nombre'}» fue a la papelera`, () => actualizar('creativos', id, { borrado: null }));
}
export const restaurarCreativo = (id) => actualizar('creativos', id, { borrado: null });

/** Copia el guion con sus hooks y CTAs (ids nuevos), en Redacción. */
export function duplicarCreativo(id) {
    const c = docDe('creativos', id);
    if (!c) return null;
    const nid = nuevoId('c');
    const piezas = lista(coleccionDe('piezas')).filter((p) => p.creativoId === id);
    const mapa = {};
    piezas.forEach((p) => { mapa[p.id] = nuevoId('p'); });
    const pares = Object.fromEntries(Object.entries(c.pares || {}).map(([k, v]) => [k, mapa[v] || v]));
    const copia = { ...c, nombre: `${c.nombre || 'Sin nombre'} (copia)`, estado: 'redaccion', pares, creado: ahora(),
        orden: ordenFinal(lista(coleccionDe('creativos'))) };
    ['id', 'linksCombo', 'revVer', 'edRondas', 'edPaso', 'edFechas', 'grPaso', 'grFechas', 'entrega', 'enviado',
        'bloquesGrabados', 'varsGrabadas', 'borrado'].forEach((k) => delete copia[k]);
    copia.bodyGrabado = false;
    guardar('creativos', nid, copia);
    piezas.forEach((p) => {
        const { id: _id, ...resto } = p;
        guardar('piezas', mapa[p.id], { ...resto, creativoId: nid, grabado: false });
    });
    return nid;
}

// --- Piezas (hooks y CTAs) ---------------------------------------------------------------------------
export function nuevaPieza(cid, tipo, tramo = 0) {
    const id = nuevoId('p');
    const hermanas = piezasDe(lista(coleccionDe('piezas')), cid, tipo);
    guardar('piezas', id, {
        creativoId: cid, tipo, texto: '', criterios: {}, orden: ordenFinal(hermanas), grabado: false,
        acting: '', post: '', vars: [], ...(tipo === 'cta' ? { tramo } : {}),
    });
    return id;
}
export const ponerPieza = (id, cambio) => actualizar('piezas', id, cambio);
export function duplicarPieza(id) {
    const p = docDe('piezas', id);
    if (!p) return;
    guardar('piezas', nuevoId('p'), { ...p, orden: (p.orden || 0) + 1, grabado: false });
}
export function borrarPieza(id) {
    actualizar('piezas', id, { borrado: ahora() });
    deshacer('Se borró la versión', () => actualizar('piezas', id, { borrado: null }));
}

// --- Body --------------------------------------------------------------------------------------------
/** Escribe los bloques con sus capas paralelas (estructura, acting, post), y el texto unido. */
export function ponerBloques(cid, { bloques, estructura, acting, post, cortes }) {
    const cambio = { bodyBloques: bloques, body: bloques.join('\n\n') };
    if (estructura) cambio.bodyEstructura = estructura;
    if (acting) cambio.bodyActing = acting;
    if (post) cambio.bodyPost = post;
    if (cortes) cambio.cortes = cortes;
    actualizar('creativos', cid, cambio);
}
export const bloquesActuales = (cid) => bloquesDe(docDe('creativos', cid));

// --- Criterios ---------------------------------------------------------------------------------------
/** Pone o saca un valor; los criterios se escriben con el documento entero (una clave borrada no vuelve). */
export function ponerCriterio(col, id, critId, valor, varios) {
    const obj = docDe(col, id);
    if (!obj) return;
    const crits = { ...(obj.criterios || {}) };
    const actual = crits[critId] == null ? [] : [].concat(crits[critId]);
    let nuevo;
    if (varios) nuevo = actual.includes(valor) ? actual.filter((v) => v !== valor) : [...actual, valor];
    else nuevo = actual[0] === valor ? null : valor;
    if (nuevo == null || (Array.isArray(nuevo) && !nuevo.length)) delete crits[critId];
    else crits[critId] = nuevo;
    guardar(col, id, { ...obj, criterios: crits });
}

// --- Historial (`historia/<cid>`: hasta 30 fotos del guion) ------------------------------------------
const MAX_FOTOS = 30;
const ultimaFoto = {};
export async function sacarFoto(cid, forzar = false) {
    const c = docDe('creativos', cid);
    if (!c) return;
    if (!forzar && Date.now() - (ultimaFoto[cid] || 0) < 90000) return;
    ultimaFoto[cid] = Date.now();
    const piezas = lista(coleccionDe('piezas')).filter((p) => p.creativoId === cid);
    const foto = {
        t: ahora(), n: c.nombre || '', b: bloquesDe(c), e: c.bodyEstructura || [], a: c.bodyActing || [], p: c.bodyPost || [],
        c: c.cortes || [], h: piezasDe(piezas, cid, 'hook').map((x) => ({ i: x.id, x: x.texto || '', o: x.orden })),
        k: piezasDe(piezas, cid, 'cta').map((x) => ({ i: x.id, x: x.texto || '', o: x.orden, r: x.tramo || 0 })),
    };
    try {
        const r = await leerDoc('historia', cid);
        const versiones = (r.exists && r.data?.versiones) || [];
        const igual = versiones[0] && JSON.stringify({ ...versiones[0], t: 0 }) === JSON.stringify({ ...foto, t: 0 });
        if (igual) return;
        guardar('historia', cid, { creativoId: cid, versiones: [foto, ...versiones].slice(0, MAX_FOTOS) });
    } catch {
        // el historial es un respaldo: si falla, el guion se guardó igual
    }
}

/** Vuelve el guion a una foto: nombre, body con sus capas, cortes y el texto de cada hook y CTA. */
export function volverAFoto(cid, foto) {
    sacarFoto(cid, true);
    actualizar('creativos', cid, {
        nombre: foto.n, bodyBloques: foto.b, body: (foto.b || []).join('\n\n'), bodyEstructura: foto.e,
        bodyActing: foto.a, bodyPost: foto.p, cortes: foto.c,
    });
    [...(foto.h || []).map((x) => ({ ...x, tipo: 'hook' })), ...(foto.k || []).map((x) => ({ ...x, tipo: 'cta' }))].forEach((x) => {
        const p = docDe('piezas', x.i);
        if (p) actualizar('piezas', x.i, { texto: x.x, borrado: null, ...(x.tipo === 'cta' ? { tramo: x.r } : {}) });
        else guardar('piezas', x.i, { creativoId: cid, tipo: x.tipo, texto: x.x, orden: x.o, criterios: {}, grabado: false, ...(x.tipo === 'cta' ? { tramo: x.r } : {}) });
    });
    toast('Volvió a esa versión');
}
