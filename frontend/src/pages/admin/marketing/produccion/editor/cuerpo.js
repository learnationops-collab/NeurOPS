import { toast } from '../../../../../components/standard';
import { ponerBloques, sacarFoto } from '../datos/acciones';
import { bloquesCrudos, cortesCrudos, lista, piezasDe, tramosCrudos } from '../datos/modelo';
import { actualizar, coleccionDe, docDe } from '../datos/store';

// Las escrituras del body. Cada bloque tiene su papel, su nota de actuación y su nota para el editor en listas del
// mismo largo (`bodyEstructura`, `bodyActing`, `bodyPost`); los cortes son los índices donde termina cada tramo.

/** El body como está ahora en el store, con sus capas del mismo largo que los bloques. */
function actual(cid) {
    const c = docDe('creativos', cid) || {};
    const bloques = bloquesCrudos(c);
    const capa = (k) => bloques.map((_, i) => (c[k] || [])[i] ?? null);
    return { bloques, estructura: capa('bodyEstructura'), acting: capa('bodyActing'), post: capa('bodyPost'), cortes: cortesCrudos(c) };
}

/** Reescribe el body aplicando `fn` a sus listas y moviendo los cortes con `mover(i) → i`. */
export function cambiarBody(cid, fn, mover = (i) => i) {
    const a = actual(cid);
    const listas = { bloques: a.bloques, estructura: a.estructura, acting: a.acting, post: a.post };
    fn(listas);
    const cortes = [...new Set(a.cortes.map(mover))].filter((k) => k >= 0 && k <= listas.bloques.length - 2).sort((x, y) => x - y);
    ponerBloques(cid, { ...listas, cortes });
}

/** Un bloque nuevo al final de un tramo (con lo que traiga: texto, papel y notas). */
export function agregarBloque(cid, tramo, { texto = '', papel = null, acting = null, post = null } = {}) {
    const c = docDe('creativos', cid);
    const vacio = !bloquesCrudos(c).length;
    const { hasta } = tramosCrudos(c)[tramo] || {};
    const i = vacio || hasta == null ? 0 : hasta + 1;
    cambiarBody(cid, (l) => { l.bloques.splice(i, 0, texto); l.estructura.splice(i, 0, papel); l.acting.splice(i, 0, acting); l.post.splice(i, 0, post); },
        (k) => (k >= i - 1 ? k + 1 : k));
}
export function duplicarBloque(cid, i) {
    cambiarBody(cid, (l) => Object.values(l).forEach((x) => x.splice(i + 1, 0, x[i])), (k) => (k >= i ? k + 1 : k));
}
const ctas = (cid) => lista(coleccionDe('piezas')).filter((p) => p.creativoId === cid && p.tipo === 'cta');
const correrCtas = (cid, desde, paso) => ctas(cid).filter((p) => (p.tramo || 0) >= desde)
    .forEach((p) => actualizar('piezas', p.id, { tramo: (p.tramo || 0) + paso }));

export function borrarBloque(cid, i) {
    sacarFoto(cid, true);
    const t = tramosCrudos(docDe('creativos', cid)).find((x) => i >= x.desde && i <= x.hasta);
    // El último bloque de un tramo se lleva el tramo: sus CTA quedan en el de al lado.
    const solo = t && t.desde === t.hasta && cortesCrudos(docDe('creativos', cid)).length > 0;
    if (solo) correrCtas(cid, Math.max(1, t.i), -1);
    const corte = solo ? (t.i ? t.desde - 1 : t.hasta) : null;
    if (corte != null) actualizar('creativos', cid, { cortes: cortesCrudos(docDe('creativos', cid)).filter((k) => k !== corte) });
    cambiarBody(cid, (l) => Object.values(l).forEach((x) => x.splice(i, 1)), (k) => (k >= i ? k - 1 : k));
}
/** Mueve un bloque; los cortes quedan donde están. */
export function moverBloque(cid, i, hasta) {
    sacarFoto(cid, true);
    cambiarBody(cid, (l) => Object.values(l).forEach((x) => x.splice(hasta, 0, ...x.splice(i, 1))));
}

/** Corta el body después del bloque `i`: las CTA que cerraban el guion siguen cerrándolo y el tramo de antes espera la suya. */
export function cortarEn(cid, i) {
    sacarFoto(cid, true);
    const c = docDe('creativos', cid);
    const cortes = cortesCrudos(c);
    if (cortes.includes(i)) return;
    const t = tramosCrudos(c).findIndex((x) => i >= x.desde && i <= x.hasta);
    correrCtas(cid, t, 1);
    actualizar('creativos', cid, { cortes: [...cortes, i].sort((a, b) => a - b) });
    toast('Cortaste el guion: antes de seguir va una CTA', 'success', { label: 'Deshacer', onClick: () => unirTramo(cid, t + 1) });
}
/** Une un tramo con el de antes; las CTA de los dos quedan juntas. */
export function unirTramo(cid, tramo) {
    sacarFoto(cid, true);
    const cortes = cortesCrudos(docDe('creativos', cid));
    correrCtas(cid, tramo, -1);
    actualizar('creativos', cid, { cortes: cortes.filter((_, n) => n !== tramo - 1) });
}

/** Las piezas de otro creativo que se pueden traer a una columna. */
export function paraTraer(origen, piezas, tipo) {
    if (tipo !== 'body') return piezasDe(piezas, origen.id, tipo).filter((p) => String(p.texto || '').trim());
    return bloquesCrudos(origen).map((texto, i) => ({ id: `b${i}`, texto, papel: (origen.bodyEstructura || [])[i] ?? null,
        acting: (origen.bodyActing || [])[i] ?? null, post: (origen.bodyPost || [])[i] ?? null })).filter((b) => b.texto.trim());
}
