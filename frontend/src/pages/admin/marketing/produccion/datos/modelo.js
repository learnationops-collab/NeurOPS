// Las reglas de Producción sobre los datos de Learnation Marketing (las mismas que `app/marketing_app/pagina.html`):
// estados, criterios de fábrica fusionados con los guardados, piezas, tramos del body, recorridos y combinaciones.

export const ESTADOS = [
    { id: 'idea', label: 'Idea', color: '#8A94A6' },
    { id: 'redaccion', label: 'Redacción', color: '#5B7CFF' },
    { id: 'optimizacion', label: 'Optimización', color: '#9B7BFF' },
    { id: 'grabacion', label: 'Grabación', color: '#C2CC57' },
    { id: 'edicion', label: 'Edición', color: '#2BB3C4' },
    { id: 'montaje', label: 'Montaje', color: '#2FBF8F' },
    { id: 'testeo', label: 'Testeo', color: '#E0A93F' },
    { id: 'escalado', label: 'Escalado', color: '#FF3FA4' },
    { id: 'apagado', label: 'Apagado', color: '#E85C4A' },
    { id: 'porpublicar', label: 'Por publicar', color: '#2FBF8F' },
    { id: 'publicado', label: 'Publicado', color: '#FF3FA4' },
];
export const estadoDe = (id) => ESTADOS.find((e) => e.id === (id === 'publicacion' ? 'montaje' : id)) || ESTADOS[0];

/** Las secciones del dock y los estados que muestra cada una. */
export const SECCIONES = [
    { id: 'guiones', label: 'Guiones', estados: ['idea', 'redaccion', 'optimizacion'] },
    { id: 'grabacion', label: 'Grabación', estados: ['grabacion'] },
    { id: 'edicion', label: 'Edición', estados: ['edicion'] },
    { id: 'publicacion', label: 'Publicación', estados: ['montaje', 'porpublicar'] },
];
export const seccionDeEstado = (estado) => SECCIONES.find((s) => s.estados.includes(estado))?.id || 'publicacion';

const CRITERIOS_BASE = [
    { id: 'pais', nombre: 'País', color: '#5B7CFF', orden: 10, valores: [
        ['general', 'General'], ['peru', 'Perú'], ['espana', 'España'], ['colombia', 'Colombia'], ['usa', 'USA'],
        ['mexico', 'México'], ['panama', 'Panamá'], ['ecuador', 'Ecuador']] },
    { id: 'gancho', nombre: 'Tipo de gancho', color: '#2BB3C4', orden: 20, valores: [
        ['visual', 'Visual'], ['auditivo', 'Auditivo'], ['pregunta', 'Pregunta'], ['dato', 'Dato impactante'],
        ['problema', 'Problema'], ['testimonio', 'Testimonio']] },
    { id: 'funnel', nombre: 'Funnel', color: '#E0A93F', orden: 30, varios: true, valores: [
        ['setting', 'Setting'], ['launch', 'Workshop'], ['social', 'Social'], ['retargeting', 'Retargeting']] },
    { id: 'canal', nombre: 'Canal', color: '#FF3FA4', orden: 40, valores: [['web', 'Web'], ['dm', 'DM']] },
    { id: 'recurso', nombre: 'Recurso', color: '#2FBF8F', orden: 50, valores: [
        ['lead-magnet', 'Lead magnet'], ['clase', 'Clase gratuita'], ['aplicacion', 'Aplicación']] },
    { id: 'finalidad', nombre: 'Finalidad', color: '#C2CC57', orden: 60, valores: [
        ['captacion', 'Captación'], ['conversion', 'Conversión'], ['remarketing', 'Remarketing']] },
    { id: 'formato', nombre: 'Formato', color: '#9AA6BF', orden: 70, valores: [
        ['reel', 'Reel'], ['pizarron', 'Pizarrón'], ['video', 'Video'], ['story', 'Story']] },
    { id: 'version', nombre: 'Versión', color: '#9B7BFF', orden: 75, deAd: true, valores: [
        ['pizarron-hablo', 'Le hablo al pizarrón', 'grabacion'], ['pizarron-apunto', 'Apunto al pizarrón', 'grabacion'],
        ['ipad', 'Apunto al iPad', 'grabacion'], ['freestyle', 'Freestyle', 'grabacion'],
        ['pro', 'Edición pro', 'edicion'], ['simple', 'Edición simple', 'edicion']] },
    { id: 'momento', nombre: 'Momento', color: '#F2994A', orden: 80, valores: [['cta-1', 'CTA 1'], ['cta-2', 'CTA 2']] },
    { id: 'campana', nombre: 'Campaña', color: '#FF3FA4', orden: 84, soloAd: true, varios: true, valores: [] },
    { id: 'conjunto', nombre: 'Conjunto', color: '#2FBF8F', orden: 85, soloAd: true, valores: [] },
];
const MULTIPLES = new Set(['angulo', 'funnel', 'campana']);

const ESTRUCTURA = [
    ['hook', 'Hook', '#2BB3C4'], ['problema', 'Problema', '#E85C4A'], ['old', 'Old vehicle', '#8A94A6'],
    ['new', 'New vehicle', '#5B7CFF'], ['solucion', 'Solución', '#2FBF8F'], ['prueba', 'Prueba social', '#E0A93F'],
    ['autoridad', 'Autoridad', '#9B7BFF'], ['transformacion', 'Transformación', '#FF3FA4'],
];

const ordenarValores = (vals, orden) => {
    if (!orden?.length) return vals;
    const pos = Object.fromEntries(orden.map((id, i) => [id, i]));
    return vals.map((v, i) => [v, pos[v.id] ?? 1e6 + i]).sort((a, b) => a[1] - b[1]).map(([v]) => v);
};
const retocar = (vals, ret, ocultos) => vals.filter((v) => !(ocultos || []).includes(v.id))
    .map((v) => (ret?.[v.id] ? { ...v, ...ret[v.id] } : v));

/** Los criterios: los de fábrica con lo guardado encima (renombres, ocultos, orden) y los creados. */
export function criteriosDe(docs) {
    const out = CRITERIOS_BASE.map((c) => ({ ...c, base: true, valores: c.valores.map(([id, label, grupo]) => ({ id, label, ...(grupo ? { grupo } : {}) })) }));
    Object.entries(docs || {}).forEach(([id, d]) => {
        if (id.startsWith('@') || !d) return;
        const base = out.find((c) => c.id === id);
        const propios = d.valores || [];
        if (base) {
            Object.assign(base, d.nombre ? { nombre: d.nombre } : {}, d.color ? { color: d.color } : {},
                typeof d.varios === 'boolean' ? { varios: d.varios } : {});
            const todos = [...base.valores, ...propios.filter((v) => !base.valores.some((b) => b.id === v.id))];
            base.valores = ordenarValores(retocar(todos, d.vRetoques, d.vOcultos), d.ordenValores);
        } else {
            out.push({ id, nombre: d.nombre || id, color: d.color || '#9AA6BF', orden: typeof d.orden === 'number' ? d.orden : 100,
                varios: d.varios, valores: ordenarValores(retocar(propios, d.vRetoques, d.vOcultos), d.ordenValores) });
        }
    });
    return out.map((c) => ({ ...c, varios: c.varios ?? MULTIPLES.has(c.id) })).sort((a, b) => (a.orden || 0) - (b.orden || 0));
}

/** Los papeles de cada bloque del body (la fórmula del guion), con los de `@estructura`. */
export function estructurasDe(docs) {
    const doc = docs?.['@estructura'] || {};
    const out = ESTRUCTURA.map(([id, label, color]) => ({ id, label, color }));
    (doc.valores || []).forEach((v) => { if (!out.some((e) => e.id === v.id)) out.push({ id: v.id, label: v.label || v.id, color: v.color || '#9AA6BF' }); });
    return retocar(out, doc.vRetoques, doc.vOcultos);
}

/** Los valores elegidos de un criterio en un objeto (siempre lista). */
export const valoresDe = (obj, critId) => {
    const v = obj?.criterios?.[critId];
    return v == null || v === '' ? [] : Array.isArray(v) ? v : [v];
};

// --- Ids y orden -----------------------------------------------------------------------------------
export const nuevoId = (prefijo) => prefijo + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const porOrden = (a, b) => (a.orden || 0) - (b.orden || 0) || String(a.id).localeCompare(String(b.id));
export const ordenFinal = (lista) => (lista.length ? (Math.max(...lista.map((x) => x.orden || 0)) + 1000) : 1000);
export const ordenEntre = (a, b) => (a == null && b == null ? 1000 : a == null ? b - 1000 : b == null ? a + 1000 : (a + b) / 2);

/** Una colección `{id: data}` como lista, con su id adentro y sin lo borrado. */
export const lista = (col, conBorrados = false) => Object.entries(col || {})
    .map(([id, d]) => ({ ...d, id }))
    .filter((d) => conBorrados || !d.borrado);

export const piezasDe = (piezas, cid, tipo) => piezas.filter((p) => p.creativoId === cid && p.tipo === tipo).sort(porOrden);

// --- Texto y duración ------------------------------------------------------------------------------
export const sinEtiquetas = (t) => String(t ?? '').replace(/<(br|\/div|\/p)[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
export const palabras = (t) => { const x = sinEtiquetas(t).trim(); return x ? x.split(/\s+/).length : 0; };
export const PPM = 150;
export const duracion = (n, ppm = PPM) => {
    const s = Math.round((n / ppm) * 60);
    return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Los bloques del body: `bodyBloques` o, en lo viejo, el texto partido por línea en blanco. */
export function bloquesDe(c) {
    if (Array.isArray(c?.bodyBloques)) {
        const a = c.bodyBloques.map((x) => String(x ?? '').trim()).filter(Boolean);
        if (a.length) return a;
    }
    return String(c?.body || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
}

/** Los bloques tal cual, con los vacíos (para editar: uno recién agregado todavía no tiene texto). */
export const bloquesCrudos = (c) => (Array.isArray(c?.bodyBloques) && c.bodyBloques.length ? c.bodyBloques.map((x) => String(x ?? '')) : bloquesDe(c));

// --- Variables según el hook ({1}, {2}…) -----------------------------------------------------------
export const HUECO = /\{([^{}\n]+)\}/g;
const valorPropio = (h, k) => String((h?.vars || []).find((x) => x?.k === k)?.v || '');
export function valorHueco(h, k, hooks = []) {
    const v = valorPropio(h, k).trim();
    if (v) return v;
    if (!/^\d+$/.test(k)) return k;
    for (const x of hooks) { const o = valorPropio(x, k).trim(); if (o) return o; }
    return '';
}
export const conHook = (txt, h, hooks) => String(txt || '').replace(HUECO, (m, k) => valorHueco(h, k.trim(), hooks));

// --- Tramos, recorridos y combinaciones -------------------------------------------------------------
export function cortesDe(c) {
    const n = bloquesDe(c).length;
    if (n < 2) return [];
    return [...new Set((c?.cortes || []).filter((k) => typeof k === 'number' && k >= 0 && k <= n - 2))].sort((a, b) => a - b);
}
export function tramosDe(c) {
    const n = bloquesDe(c).length;
    const out = [];
    let desde = 0;
    cortesDe(c).forEach((k) => { out.push({ desde, hasta: k }); desde = k + 1; });
    out.push({ desde, hasta: Math.max(n - 1, desde) });
    return out.map((t, i) => ({ ...t, i }));
}
export const ctasDeTramo = (piezas, cid, i) => piezasDe(piezas, cid, 'cta').filter((p) => (p.tramo || 0) === i);
export const recorridosDe = (c, piezas) => Math.max(0, ...tramosDe(c).map((t) => ctasDeTramo(piezas, c.id, t.i).length));
export function ctaDeRecorrido(c, piezas, i, r) {
    const l = ctasDeTramo(piezas, c.id, i);
    if (!l.length) return null;
    const elegida = (c.pares || {})[`${i}:${r}`];
    return l.find((p) => p.id === elegida) || l[Math.min(r, l.length - 1)];
}
export const ctasDeRecorrido = (c, piezas, r) => tramosDe(c).map((t) => ctaDeRecorrido(c, piezas, t.i, r)).filter(Boolean);
export const claveCombo = (hid, ids) => `${hid}--${(ids || []).join('-')}`;

/** Cada video a editar: un hook por un recorrido de CTAs. */
export function combosDe(c, piezas) {
    if (!c) return [];
    const R = recorridosDe(c, piezas);
    const out = [];
    piezasDe(piezas, c.id, 'hook').forEach((h, i) => {
        for (let r = 0; r < R; r++) {
            const ids = ctasDeRecorrido(c, piezas, r).map((p) => p.id);
            if (ids.length) out.push({ h: i + 1, r: r + 1, hid: h.id, ids, clave: claveCombo(h.id, ids) });
        }
    });
    return out;
}

/** Palabras promedio de un creativo: el body es fijo; hooks y CTAs se promedian. */
export function palabrasPromedio(c, piezas) {
    const prom = (l) => (l.length ? l.reduce((a, p) => a + palabras(p.texto), 0) / l.length : 0);
    return Math.round(prom(piezasDe(piezas, c.id, 'hook')) + palabras(bloquesDe(c).join(' ')) + prom(piezasDe(piezas, c.id, 'cta')));
}

// --- Códigos de anuncio (como Learnation Marketing) -----------------------------------------------
/** «Selfie + Pizarra + iPad» → SPI; una sola palabra → sus tres primeras letras. */
export function sigla(txt) {
    const ps = String(txt || '').trim().split(/[\s+\-–·/]+/).filter(Boolean);
    if (!ps.length) return '';
    return ps.length === 1 ? ps[0].slice(0, 3).toUpperCase() : ps.map((w) => w[0]).join('').toUpperCase().slice(0, 4);
}
/** La sigla del primer criterio puesto en una pieza (en el orden de los criterios). */
const primerCriterio = (p, crits) => {
    for (const k of crits) {
        const v = valoresDe(p, k.id)[0];
        if (v) return sigla(k.valores.find((x) => x.id === v)?.label || v);
    }
    return '';
};
/** Nombre (16) · criterio del hook · criterio de la CTA · versiones. */
export function codigoDe(c, hook, cta, versiones, crits) {
    const vers = crits.find((k) => k.id === 'version')?.valores || [];
    return [String(c.nombre || 'Creativo').trim().slice(0, 16), primerCriterio(hook, crits), primerCriterio(cta, crits),
        ...(versiones || []).map((id) => sigla(vers.find((v) => v.id === id)?.label))].filter(Boolean).join(' · ');
}
/** «H01 · C01» (o R01 si el body tiene tramos): desempata dos anuncios con el mismo código. */
export const etiquetaCombo = (c, k) => `H${String(k.h).padStart(2, '0')} · ${tramosDe(c).length > 1 ? 'R' : 'C'}${String(k.r).padStart(2, '0')}`;

/** Los pares de versiones (cómo se grabó × cómo se editó); sin ninguna, un par vacío. */
export function paresDeVersion(ids, crits) {
    const vals = (crits.find((k) => k.id === 'version')?.valores || []).filter((v) => (ids || []).includes(v.id));
    const g = vals.filter((v) => v.grupo === 'grabacion').map((v) => v.id);
    const e = vals.filter((v) => v.grupo === 'edicion').map((v) => v.id);
    if (!g.length && !e.length) return [[]];
    if (!e.length) return g.map((x) => [x]);
    if (!g.length) return e.map((x) => [x]);
    return g.flatMap((x) => e.map((y) => [x, y]));
}
