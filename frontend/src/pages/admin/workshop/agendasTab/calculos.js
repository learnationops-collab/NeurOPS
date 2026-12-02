/**
 * Las cuentas de la pestaña Agendas (ADR-W326), sobre las filas ya filtradas. Mismas reglas que Revisar y el panel
 * Cierre de la Dirección comercial: show up = asistieron ÷ las que ya debían ocurrir (`base_show_up`), cierre =
 * ventas (pago completo o split) ÷ asistieron, sin señas (ver `comercial_agendas.filas_de_citas`).
 */
export const pct = (a, b) => (b ? a / b : null);

// Las filas de la hoja sin cita (`sin_cita`) no traen `base_show_up`: cuentan si ya tienen resultado.
const enBase = (f) => (f.base_show_up ?? f.realizada) === true;
const esVenta = (f) => f.con_venta === true;
const esSena = (f) => f.con_sena === true && !f.con_venta;
const pendiente = (f) => f.post_call?.key === 'pendiente';

/** Qué filas suma cada KPI: la misma función arma la cifra y la lista que se abre al tocarla. */
export const KPIS = {
    agendas: { titulo: 'Agendas', de: () => true },
    asistieron: { titulo: 'Asistieron', de: (f) => f.asistio === true },
    base: { titulo: 'Debían ocurrir', de: enBase },
    ventas: { titulo: 'Ventas', de: esVenta },
    senas: { titulo: 'Señas', de: esSena },
    pendientes: { titulo: 'Sin resultado', de: pendiente },
    descartadas: { titulo: 'Descartadas', de: (f) => f.descartada === true },
};

export const contar = (filas) => {
    const n = Object.fromEntries(Object.keys(KPIS).map((k) => [k, 0]));
    filas.forEach((f) => Object.entries(KPIS).forEach(([k, kpi]) => { if (kpi.de(f)) n[k] += 1; }));
    return { ...n, showUp: pct(n.asistieron, n.base), cierre: pct(n.ventas, n.asistieron) };
};

const MAX_GRUPOS = 7;
export const OTROS = 'Otros';

const siguiente = (iso) => {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
};

/**
 * Las agendas de cada día según la base (`base.dia`), partidas por `color.de`. Los días sin agendas entre el primero
 * y el último también van (en cero), así el ritmo se lee bien. Los grupos más chicos pasan a «Otros».
 * La base Taller no rellena: cada columna es un taller.
 */
export const porDia = (filas, base, color) => {
    const totales = new Map();
    const tonos = new Map();
    filas.forEach((f) => {
        const g = color.de(f);
        totales.set(g, (totales.get(g) || 0) + 1);
        if (color.tono && !tonos.has(g)) tonos.set(g, color.tono(f));
    });
    const orden = [...totales.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g);
    const principales = new Set(orden.length > MAX_GRUPOS ? orden.slice(0, MAX_GRUPOS - 1) : orden);
    const grupoDe = (f) => (principales.has(color.de(f)) ? color.de(f) : OTROS);

    const dias = new Map();
    let sinFecha = 0;
    filas.forEach((f) => {
        const dia = base.dia(f);
        if (!dia) { sinFecha += 1; return; }
        const fila = dias.get(dia) || { dia, total: 0, grupos: {}, filas: [] };
        const g = grupoDe(f);
        fila.grupos[g] = (fila.grupos[g] || 0) + 1;
        fila.total += 1;
        fila.filas.push(f);
        dias.set(dia, fila);
    });
    const claves = [...dias.keys()].sort();
    if (base.value !== 'taller' && claves.length > 1) {
        for (let d = claves[0]; d < claves[claves.length - 1]; d = siguiente(d)) {
            if (!dias.has(d)) dias.set(d, { dia: d, total: 0, grupos: {}, filas: [] });
        }
    }
    const grupos = [...principales].map((g) => ({ key: g, n: totales.get(g), tono: tonos.get(g) || null }));
    const otros = filas.length - grupos.reduce((s, g) => s + g.n, 0);
    if (otros > 0) grupos.push({ key: OTROS, n: otros, tono: null });
    return { dias: [...dias.values()].sort((a, b) => a.dia.localeCompare(b.dia)), grupos, sinFecha };
};

/** Una fila por closer con sus agendas, asistencias, show up, ventas, cierre, señas y las que siguen sin resultado. */
export const porCloser = (filas) => {
    const grupos = new Map();
    filas.forEach((f) => {
        const k = f.closer || 'Sin closer';
        grupos.set(k, [...(grupos.get(k) || []), f]);
    });
    return [...grupos.entries()]
        .map(([closer, propias]) => ({ closer, filas: propias, ...contar(propias) }))
        .sort((a, b) => b.agendas - a.agendas || a.closer.localeCompare(b.closer));
};
