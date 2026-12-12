import { tocada } from './modelo';

/**
 * Las palancas de la Simulación, en el orden de la cadena (pedido de Mario, 11/12/2026). `unidad`:
 * `pct` (una tasa, en %), `money`, `vol` (agendas) o `num`. `base(P, sim)` es el valor de la base en esa
 * unidad y `fluye(d)` lo que vale sin tocarla cuando sigue a otra (las agendas a la inversión), con `d`
 * el día del escenario. `mejor: false`: bajar es bueno (costos); `mejor: null`: ni bueno ni malo.
 */
export const PALANCAS = {
    inversion: { label: 'Inversión total', unidad: 'money', sufijo: '/mes', mejor: null,
        tip: 'Lo que se invierte en anuncios en el mes, sumando Setting y Workshop.',
        base: (P, sim) => sim.dia.base.inversion },
    split_set: { label: 'Reparto', unidad: 'pct', base: (P, sim) => sim.dia.base.split * 100 },
    cpl_set: { label: 'Costo por lead', unidad: 'money', dec: 2, mejor: false, tip: 'Inversión de Setting ÷ mensajes entrantes.',
        base: (P) => P.cplSet },
    conv_set: { label: 'Conversión a agenda', unidad: 'pct', tip: 'De los mensajes entrantes, qué % agenda una llamada.',
        base: (P) => P.convSet * 100, fluye: (d) => (d.leadsSet > 0 ? (d.agSet / d.leadsSet) * 100 : null) },
    ag_set: { label: 'Agendas por día', unidad: 'vol', tip: 'Llamadas que agenda Setting por día hábil: mensajes × conversión. También podés escribirlas directo.',
        base: (P, sim) => sim.dia.base.agSet, fluye: (d) => d.agSet },
    cpl_ws: { label: 'Costo por lead', unidad: 'money', dec: 2, mejor: false, tip: 'Inversión de Workshop ÷ personas que entran al grupo del taller.',
        base: (P) => P.cplWs },
    conv_ws: { label: 'Conversión a agenda', unidad: 'pct', tip: 'De los leads del taller, qué % agenda una llamada.',
        base: (P) => P.convWs * 100, fluye: (d) => (d.leadsWs > 0 ? (d.agWs / d.leadsWs) * 100 : null) },
    ag_ws: { label: 'Agendas por semana', unidad: 'vol', tip: 'Llamadas que agenda Workshop por semana: leads × conversión. También podés escribirlas directo.',
        base: (P, sim) => sim.dia.base.agWs * 5, fluye: (d) => d.agWs * 5 },
    ag_otras: { label: 'Otras fuentes por día', unidad: 'vol', tip: 'Agendas que no son de Setting ni de Workshop: VSL, referidos, orgánico.',
        base: (P, sim) => sim.dia.base.agOtras },
    show_up: { label: 'Show up', unidad: 'pct', tip: 'Se presentaron, sobre las llamadas que ya pasaron.',
        base: (P) => P.showUp * 100 },
    presentacion: { label: 'Presentación', unidad: 'pct', tip: 'De los que se presentaron, a cuántos se les presentó la oferta.',
        base: (P) => P.presRate * 100 },
    cierre: { label: 'Cierre', unidad: 'pct', tip: 'Ventas (pago completo o split) sobre las presentaciones.',
        base: (P) => P.cierre * 100,
        // Con un objetivo de ventas por semana, el cierre es el que da.
        fluye: (d, pal) => (tocada(pal.ventas_sem) && d.pres > 0 ? (d.ventas / d.pres) * 100 : null) },
    ticket: { label: 'Ticket promedio', unidad: 'money', tip: 'Lo cobrado por cada venta nueva, sin señas.',
        base: (P) => P.ticket },
    senas: { label: 'Dejan seña', unidad: 'pct', tip: 'De los que se presentaron, cuántos dejan una seña sin comprar todavía.',
        base: (P) => P.senaRate * 100 },
    conv_senas: { label: 'Señas convertidas', unidad: 'pct', tip: 'De las señas ya resueltas, cuántas terminan en venta.',
        base: (P) => P.convSenas * 100 },
    cuotas: { label: 'Cuotas cobradas', unidad: 'money', sufijo: '/mes', mes: true, refe: 'Prom. 3 meses', tip: 'Lo que se cobra de cuotas en un mes. La base es el promedio de los últimos tres.',
        base: (P, sim) => sim.cuotas.total },
};

/**
 * Los «¿Y si…?» de la Proyección (ADR-W550), sobre lo que falta del mes. `base(proy)` es el número de
 * hoy (de la ventana elegida). `fuente`: solo con agendas por fuente; `sinFuente`: solo sin ellas.
 */
export const AJUSTES = {
    mensajes_set: { label: 'Mensajes por día', unidad: 'vol', fuente: true,
        tip: 'Mensajes que entran a Setting por día hábil.', base: (proy) => proy.perfil.ritmo.leads_set },
    conv_set: { label: 'Conversión a agenda', unidad: 'pct', fuente: true,
        tip: 'De los mensajes entrantes, qué % agenda una llamada.', base: (proy) => proy.perfil.convSet * 100 },
    // Con calificados (ADR-W563): Marketing trae mensajes y su % que califica; Setting agenda calificados.
    calif_set: { label: 'Calificación', unidad: 'pct', fuente: true,
        tip: 'De los mensajes que entran, qué % es un lead calificado.', base: (proy) => proy.perfil.califRate * 100 },
    conv_calif: { label: 'Conversión a agenda', unidad: 'pct', fuente: true,
        tip: 'De los leads calificados, qué % agenda una llamada.', base: (proy) => proy.perfil.convCalif * 100 },
    leads_ws: { label: 'Leads por semana', unidad: 'vol', fuente: true,
        tip: 'Personas que entran a los grupos del taller por semana.', base: (proy) => proy.perfil.ritmo.leads_ws * 5 },
    conv_ws: { label: 'Conversión a agenda', unidad: 'pct', fuente: true,
        tip: 'De los leads del taller, qué % agenda una llamada.', base: (proy) => proy.perfil.convWs * 100 },
    agendas: { label: 'Agendas que faltan', unidad: 'vol', sinFuente: true,
        tip: 'Llamadas de Closing de hoy a fin de mes. La base ya cuenta las que están en el calendario.',
        base: (proy) => proy.resto.agendas },
    show_up: { label: 'Show up', unidad: 'pct', tip: 'Se presentaron, sobre las llamadas que ya pasaron.',
        base: (proy) => proy.perfil.showUp * 100 },
    close_rate: { label: 'Close rate', unidad: 'pct', tip: 'Ventas sobre las personas que se presentaron.',
        base: (proy) => proy.perfil.closeRate * 100 },
    ticket: { label: 'Ticket promedio', unidad: 'money', tip: 'Lo cobrado por cada venta nueva, sin señas.',
        base: (proy) => proy.perfil.ticket },
    cuotas: { label: 'Cuotas por cobrar', unidad: 'money', refe: 'Prom. 3 meses',
        tip: 'Cuotas que faltan cobrar este mes. La base es el promedio de los últimos tres meses en estos mismos días.',
        base: (proy) => proy.resto.cuotas },
};

/** Fijar las agendas de una fuente reemplaza su % que agenda, y al revés. */
export const EXCLUYE = { ag_set: 'conv_set', conv_set: 'ag_set', ag_ws: 'conv_ws', conv_ws: 'ag_ws' };

/** Un número en la unidad de la palanca: `12.4`, `63.2%`, `$1,450`. */
export const textoDe = (def, v) => {
    if (v === null || v === undefined || !Number.isFinite(v)) return '—';
    if (def.unidad === 'pct') return `${v.toFixed(1)}%`;
    if (def.unidad === 'money') {
        return def.dec ? `$${v.toFixed(def.dec)}` : `$${Math.round(v).toLocaleString('en-US')}`;
    }
    if (def.unidad === 'num') return Number.isInteger(v) ? String(v) : v.toFixed(1);
    return v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1);
};

/** Cuánto salta el control según la unidad y el tamaño de la base. */
export const pasoDe = (def, base) => {
    if (def.unidad === 'pct') return 0.5;
    if (def.unidad === 'num') return 1;
    if (def.unidad === 'money') return def.dec ? 0.05 : base >= 20000 ? 500 : base >= 2000 ? 50 : base >= 200 ? 5 : 1;
    return base >= 20 ? 1 : 0.1;
};

/** Los topes del control: tasas de 0 a 100, el resto de 0 al doble de la base. */
export const rangoDe = (def, base) => {
    if (def.unidad === 'pct') return [0, Math.max(100, Math.ceil(base))];
    return [0, Math.max(base * 2, def.unidad === 'num' ? 4 : 1)];
};

/** Cómo se llama el valor de partida de cada base: el promedio de qué período. */
export const REFE = { mes: 'Este mes', 30: 'Prom. 30 días', 90: 'Prom. 90 días', tendencia: 'Prom. 30 días' };

export const cuantasTocadas = (palancas, claves) => (claves || Object.keys(palancas)).filter(k => tocada(palancas[k])).length;
