/**
 * Qué compara cada persona en Analizar › Comparativas (ADR-W447, Mario 08/12/2026).
 *
 * Es de CADA persona (se guarda en su navegador, ver `useRankingConfig`) y solo cambia lo que esa persona ve: el
 * backend manda todas las métricas y todas las filas. Sin nada guardado se ven las métricas marcadas `base` en el
 * catálogo, con todo el equipo. Lo que quedó: qué columnas (`metricas`), una meta opcional por columna, quién
 * entra (se elige en la píldora de personas de arriba) y el ancho de cada columna. Pesos, puntaje compuesto,
 * mínimos, métrica inicial y sentido del orden se fueron: el orden es siempre de mayor a menor.
 *
 * Toda la lógica vive acá (funciones puras) para que el panel y la tabla solo dibujen.
 */

export const CONFIG_BASE = {
    metricas: null, // keys prendidas, en el orden de las columnas; null = las `base` del catálogo
    metas: {},      // key -> meta a alcanzar
    excluidos: [],  // ids de personas fuera de la tabla
    anchos: {},     // key de columna -> ancho en px
};

export const ANCHO_MIN = 64;
export const ANCHO_MAX = 480;

const numeroONulo = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

const mapaNumerico = (raw, limpiar = (n) => (n >= 0 ? n : null)) => {
    const salida = {};
    if (raw && typeof raw === 'object') {
        Object.entries(raw).forEach(([k, v]) => {
            const n = numeroONulo(v);
            const limpio = n === null ? null : limpiar(n);
            if (limpio !== null) salida[k] = limpio;
        });
    }
    return salida;
};

export const acotarAncho = (n) => Math.round(Math.min(ANCHO_MAX, Math.max(ANCHO_MIN, n)));

/** Lo guardado puede venir tocado a mano: se deja solo lo que sirve. */
export const normalizar = (raw) => {
    const r = raw && typeof raw === 'object' ? raw : {};
    const lista = (v) => (Array.isArray(v) ? v.filter(x => x !== null && x !== undefined) : []);
    return {
        metricas: Array.isArray(r.metricas) ? lista(r.metricas).map(String) : null,
        metas: mapaNumerico(r.metas),
        excluidos: lista(r.excluidos),
        anchos: mapaNumerico(r.anchos, acotarAncho),
    };
};

/** Si hay algo distinto de lo de siempre (habilita «Restablecer»). */
export const hayCambios = (c) => c.metricas !== null || Object.keys(c.metas).length > 0
    || c.excluidos.length > 0 || Object.keys(c.anchos).length > 0;

/** Las keys prendidas: las elegidas o, sin elegir, las `base` del catálogo. */
export const keysPrendidas = (catalogo, config) => config.metricas ?? catalogo.filter(m => m.base).map(m => m.key);

/** Las columnas de la tabla, en el orden en que las dejó quien mira (arrastrando encabezados, ADR-W448); sin elegir
 *  nada, en el del catálogo. Siempre queda al menos una. */
export const columnasVisibles = (catalogo, config) => {
    const porKey = new Map(catalogo.map(m => [m.key, m]));
    const salida = keysPrendidas(catalogo, config).map(k => porKey.get(k)).filter(Boolean);
    return salida.length ? salida : catalogo.slice(0, 1);
};

/** Las keys con `key` movida al lado (`izq`/`der`) de `destino`. */
export const moverKey = (keys, key, destino, lado) => {
    if (key === destino) return keys;
    const sin = keys.filter(k => k !== key);
    const i = sin.indexOf(destino);
    if (i < 0) return keys;
    sin.splice(lado === 'izq' ? i : i + 1, 0, key);
    return sin;
};

/** El catálogo partido en sus secciones (`grupo`), en el orden en que llegan. */
export const gruposDe = (catalogo) => {
    const grupos = [];
    catalogo.forEach(m => {
        const nombre = m.grupo || 'Métricas';
        let g = grupos.find(x => x.nombre === nombre);
        if (!g) grupos.push(g = { nombre, metricas: [] });
        g.metricas.push(m);
    });
    return grupos;
};

/** Quién entra: todos menos los que se sacaron en la píldora de personas. */
export const filtrarFilas = (filas, config) => filas.filter(f => !config.excluidos.includes(f.id));

/** De mayor a menor por la columna; sin dato siempre al final. Empate: por nombre. */
export const ordenar = (filas, key) => [...filas].sort((a, b) => {
    const va = a[key], vb = b[key];
    const faltaA = va === null || va === undefined || Number.isNaN(va);
    const faltaB = vb === null || vb === undefined || Number.isNaN(vb);
    if (faltaA || faltaB) return faltaA === faltaB ? a.nombre.localeCompare(b.nombre) : (faltaA ? 1 : -1);
    return vb - va || a.nombre.localeCompare(b.nombre);
});

/** `true` si llega a la meta, `false` si no, `null` si la métrica no tiene meta. */
export const cumpleMeta = (valor, meta) => {
    if (meta === null || meta === undefined) return null;
    return valor !== null && valor !== undefined && valor >= meta;
};
