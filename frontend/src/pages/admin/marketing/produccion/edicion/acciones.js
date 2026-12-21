import { toast } from '../../../../../components/standard';
import { actualizar, coleccionDe, docDe, guardar } from '../datos/store';
import { cambiarEstado } from '../datos/acciones';
import { codigoDe, combosDe, criteriosDe, etiquetaCombo, lista, nuevoId, ordenFinal, paresDeVersion, piezasDe } from '../datos/modelo';

const ahora = () => new Date().toISOString();

/** El video de una combinación: `{u, n, id}` o null. */
export const videoDe = (c, clave) => (c?.linksCombo?.[clave]?.u ? c.linksCombo[clave] : null);
/** La revisión vale solo para el video que se revisó: si se sube otro, vuelve a «sin revisar». */
export function revisionDe(c, clave) {
    const r = c?.revVer?.[clave];
    const v = videoDe(c, clave);
    return r && v && r.u === v.u ? r : null;
}

export function ponerVideo(cid, clave, video) {
    const c = docDe('creativos', cid);
    const links = { ...(c.linksCombo || {}) };
    if (video?.u) links[clave] = video; else delete links[clave];
    const { id: _id, ...resto } = c;
    guardar('creativos', cid, { ...resto, linksCombo: links });
}

/** Aprobado o para corregir (con texto y/o Loom), atado al video de ahora. */
export function revisar(cid, clave, e, { nota = '', loom = '' } = {}) {
    const c = docDe('creativos', cid);
    const v = videoDe(c, clave);
    if (!v) return;
    actualizar('creativos', cid, { revVer: { [clave]: { e, n: nota, loom, u: v.u, t: ahora() } } });
}

function cerrarRonda(c, extra = {}) {
    const rondas = [...(c.edRondas || [])];
    if (rondas.length && !rondas[rondas.length - 1].fin) rondas[rondas.length - 1] = { ...rondas[rondas.length - 1], fin: ahora(), ...extra };
    return rondas;
}

/** El editor terminó: pasa a revisión y cierra su ronda. */
export function mandarARevisar(cid) {
    const c = docDe('creativos', cid);
    actualizar('creativos', cid, { edPaso: 'revisar', edFechas: { revisar: ahora() }, edRondas: cerrarRonda(c) });
}

/** Vuelve al editor con lo que hay que corregir (lo marcado «para corregir» más lo que se escriba). */
export function pedirCorreccion(cid, { texto = '', loom = '' }) {
    const c = docDe('creativos', cid);
    const rondas = cerrarRonda(c);
    if (rondas.length) rondas[rondas.length - 1] = { ...rondas[rondas.length - 1], corr: true, fb: { texto, loom, t: ahora() } };
    rondas.push({ ed: c.editor || '', ini: ahora() });
    actualizar('creativos', cid, { edPaso: 'editar', edFechas: { editar: ahora() }, edRondas: rondas });
}

/**
 * Aprobado: crea un anuncio por cada combinación aprobada y cada par de versiones (los que ya existen se dejan) y
 * pasa el creativo a Montaje, que es donde Publicación lo toma. Devuelve cuántos anuncios nuevos salieron.
 */
export function aprobarYSubir(cid) {
    const c = { ...docDe('creativos', cid), id: cid };
    const piezas = lista(coleccionDe('piezas'));
    const crits = criteriosDe(coleccionDe('criterios'));
    const ads = lista(coleccionDe('ads'));
    const propios = ads.filter((a) => a.creativoId === cid);
    const aprobados = combosDe(c, piezas).filter((k) => revisionDe(c, k.clave)?.e === 'ok');
    if (!aprobados.length) { toast('Aprobá al menos un video antes de subir', 'error'); return 0; }
    const firma = (hid, ids, vs) => `${hid}|${ids.join('-')}|${[...vs].sort().join(',')}`;
    const ya = new Set(propios.map((a) => firma(a.hookId, a.ctaIds?.length ? a.ctaIds : [a.ctaId], a.versiones || [])));
    const usados = new Set(ads.map((a) => a.codigo));
    let orden = ordenFinal(ads);
    let nuevos = 0;
    aprobados.forEach((k) => {
        const hook = piezas.find((p) => p.id === k.hid);
        const cta = piezas.find((p) => p.id === k.ids[0]);
        paresDeVersion(c.versiones, crits).forEach((vs) => {
            if (ya.has(firma(k.hid, k.ids, vs))) return;
            let codigo = codigoDe(c, hook, cta, vs, crits);
            if (usados.has(codigo)) codigo = `${codigo} · ${etiquetaCombo(c, k)}`;
            usados.add(codigo);
            guardar('ads', nuevoId('a'), {
                creativoId: cid, hookId: k.hid, ctaId: k.ids[0], ctaIds: k.ids, versiones: vs, codigo, estado: 'montaje',
                orden, creado: ahora(), criterios: vs.length ? { version: vs[0] } : {},
            });
            orden += 1000;
            nuevos += 1;
        });
    });
    propios.filter((a) => a.estado === 'edicion').forEach((a) => actualizar('ads', a.id, { estado: 'montaje' }));
    cambiarEstado(cid, 'montaje', { edPaso: 'subir', edFechas: { ...(c.edFechas || {}), subir: ahora() }, edRondas: cerrarRonda(c) });
    return nuevos;
}

/** Cuántos videos tiene y cuántos se aprobaron: `{ total, conVideo, ok, mal }`. */
export function estadoVideos(c, piezas) {
    const combos = combosDe(c, piezas);
    const out = { total: combos.length, conVideo: 0, ok: 0, mal: 0 };
    combos.forEach((k) => {
        if (videoDe(c, k.clave)) out.conVideo += 1;
        const r = revisionDe(c, k.clave);
        if (r?.e === 'ok') out.ok += 1;
        if (r?.e === 'mal') out.mal += 1;
    });
    return out;
}
export const hooksDe = (piezas, cid) => piezasDe(piezas, cid, 'hook');
