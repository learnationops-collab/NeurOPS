import { fijarCriterio } from '../datos/acciones';
import { lista, nuevoId, porOrden, valoresDe } from '../datos/modelo';
import { actualizar, coleccionDe, docDe, guardar } from '../datos/store';
import { CAMP_DEF, cfgDe, cfgDeConjunto } from './metaPedidos';
import { ponerValor } from './publicar';

// Montaje como árbol: campaña → conjunto → anuncio. Dónde va cada anuncio se guarda en sus criterios Campaña y Conjunto,
// los mismos que usa Learnation Marketing.

export const kwDe = (v) => (v?.nuevoEnMontaje && !v.kw ? '' : String(v?.kw || String(v?.label || '').split(/[·|]/)[0]).trim().toUpperCase());
const valores = (criterios, id) => criterios?.[id]?.valores || [];

/** `{ campanas: [{ v, cfg, conjuntos: [{ v, kw, cfg, ads }] }], sueltos: [[creativoId, ads]] }` con lo que está en Montaje. */
export function arbolDe(datos) {
    const camps = valores(datos.criterios, 'campana');
    const conjs = valores(datos.criterios, 'conjunto');
    const ads = lista(datos.ads).filter((a) => a.estado === 'montaje' || a.estado === 'publicacion').sort(porOrden);
    const porCampana = new Map();
    const sueltos = new Map();
    ads.forEach((a) => {
        const camp = camps.find((v) => v.id === valoresDe(a, 'campana')[0]);
        if (!camp) { sueltos.set(a.creativoId, [...(sueltos.get(a.creativoId) || []), a]); return; }
        // Un conjunto de otra campaña no cuenta: el anuncio saldría en la que no es.
        const conj = conjs.find((v) => v.id === valoresDe(a, 'conjunto')[0] && (!v.campana || v.campana === camp.id)) || null;
        if (!porCampana.has(camp.id)) porCampana.set(camp.id, new Map());
        const m = porCampana.get(camp.id);
        const k = conj?.id || '';
        if (!m.has(k)) m.set(k, { v: conj, kw: conj ? kwDe(conj) : '', ads: [] });
        m.get(k).ads.push(a);
    });
    // También las recién creadas, que todavía no tienen anuncios.
    camps.filter((v) => v.nuevaEnMontaje && !v.metaId && !porCampana.has(v.id)).forEach((v) => porCampana.set(v.id, new Map()));
    // Un conjunto recién creado se ve aunque todavía no tenga anuncios.
    conjs.filter((v) => v.nuevoEnMontaje && !v.metaId).forEach((v) => { const m = porCampana.get(v.campana); if (m && !m.has(v.id)) m.set(v.id, { v, kw: kwDe(v), ads: [] }); });
    return {
        campanas: camps.filter((v) => porCampana.has(v.id)).map((v) => ({ v, cfg: cfgDe(v), conjuntos: [...porCampana.get(v.id).values()].map((j) => ({ ...j, cfg: cfgDeConjunto(v, j.v) })) })),
        sueltos: [...sueltos.entries()],
    };
}

export function crearCampana(label) {
    const id = nuevoId('camp');
    const doc = docDe('criterios', 'campana') || { nombre: 'Campaña', valores: [] };
    guardar('criterios', 'campana', { ...doc, valores: [...(doc.valores || []), { id, label, cfg: { ...CAMP_DEF }, nuevaEnMontaje: true }] });
    return id;
}
function crearConjunto(campana, kw, nombre) {
    const id = nuevoId('conj');
    ponerValor('conjunto', id, {}, { label: `${kw || nombre} · ${campana.label}`, campana: campana.id, kw });
    return id;
}
/** Un conjunto vacío, para llevarle anuncios después. */
export function nuevoConjunto(campana) {
    const id = nuevoId('conj');
    ponerValor('conjunto', id, {}, { label: `Conjunto nuevo · ${campana.label}`, campana: campana.id, kw: '', nuevoEnMontaje: true });
    return id;
}
const ubicar = (a, campanaId, conjuntoId) => actualizar('ads', a.id, { criterios: { campana: campanaId, conjunto: conjuntoId } });

/** Lleva anuncios a una campaña, con un conjunto por creativo, por anuncio o uno para todos. `sugerir(nombre)` → keyword o ''. */
export function llevar(ads, campana, reparto, sugerir) {
    const creativos = coleccionDe('creativos');
    const grupos = new Map();
    ads.forEach((a) => {
        const k = reparto === 'uno' ? 'todos' : reparto === 'anuncio' ? a.id : a.creativoId;
        grupos.set(k, [...(grupos.get(k) || []), a]);
    });
    grupos.forEach((l) => {
        const nombre = creativos[l[0].creativoId]?.nombre || 'Conjunto';
        const conj = crearConjunto(campana, sugerir(nombre), nombre);
        l.forEach((a) => ubicar(a, campana.id, conj));
    });
}
export const moverAConjunto = (ads, campanaId, conjuntoId) => ads.forEach((a) => ubicar(a, campanaId, conjuntoId));
export function sacarDeCampana(ads) {
    ads.forEach((a) => { fijarCriterio('ads', a.id, 'conjunto', null); fijarCriterio('ads', a.id, 'campana', null); });
}
/** La keyword de un conjunto que todavía no está en Meta. Si los anuncios no tenían conjunto, se crea. */
export function ponerKeyword(campana, conjunto, kw) {
    if (conjunto.v) ponerValor('conjunto', conjunto.v.id, { kw, label: `${kw} · ${campana.label}` });
    else {
        const id = crearConjunto(campana, kw, kw);
        conjunto.ads.forEach((a) => ubicar(a, campana.id, id));
    }
}
/** Los dólares por día que suma lo que se va a crear (lo que ya está en Meta no se cuenta de nuevo). */
export function presupuestoDe(campana, cfg, conjuntos) {
    if (cfg.nivel === 'campana') return campana.metaId ? 0 : Number(cfg.presupuesto) || 0;
    return conjuntos.filter((j) => !j.v?.metaId).reduce((n, j) => n + (Number((j.cfg || cfg).presupuesto) || 0), 0);
}
/** Los dólares por día de la campaña entera, con lo que ya corre. */
export const porDiaDe = (cfg, conjuntos) => (cfg.nivel === 'campana' ? Number(cfg.presupuesto) || 0 : conjuntos.reduce((n, j) => n + (Number(j.cfg.presupuesto) || 0), 0));
