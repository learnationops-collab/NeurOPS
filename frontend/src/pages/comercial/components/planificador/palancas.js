import { tocada } from './modelo';

/**
 * Las palancas de la Simulación y cómo se agrupan. `unidad`: `pct` (una tasa, en %), `money`, `vol`
 * (por día hábil) o `num` (personas). `base(P)` es el valor de la base en esa unidad; `mes: true`
 * marca las que son un monto del mes entero (las cuotas). `mejor: false`: bajar es bueno (costos);
 * `mejor: null`: ni bueno ni malo (una inversión, cuánta gente).
 */
export const PALANCAS = {
    gasto_set: { label: 'Inversión', unidad: 'money', sufijo: '/día', mejor: null, tip: 'Gasto de Meta en los anuncios de Setting, por día hábil.',
        base: (P) => P.ritmo.gasto_set },
    cpl_set: { label: 'Costo por lead', unidad: 'money', dec: 2, mejor: false, tip: 'Inversión ÷ leads de Setting, como en Marketing.',
        base: (P) => P.cplSet },
    leads_set: { label: 'Mensajes entrantes', unidad: 'vol', sufijo: '/día', tip: 'Leads que entran por una palabra clave, por día hábil. Sin tocar, salen de la inversión y el costo por lead.',
        base: (P) => P.ritmo.leads_set, fluye: (d) => d.leadsSet },
    calif: { label: 'Calificados', unidad: 'pct', tip: 'De los leads que entran, cuántos califican. Con la inversión da el costo por lead calificado.',
        base: (P) => P.califRate * 100 },
    conv_set: { label: 'Agendan', unidad: 'pct', tip: 'De los calificados, cuántos agendan una llamada.',
        base: (P) => P.convSet * 100 },
    gasto_ws: { label: 'Inversión', unidad: 'money', sufijo: '/día', mejor: null, tip: 'Gasto de Meta en los anuncios de Workshop, por día hábil.',
        base: (P) => P.ritmo.gasto_ws },
    cpl_ws: { label: 'Costo por lead', unidad: 'money', dec: 2, mejor: false, tip: 'Inversión ÷ clics al grupo de WhatsApp del taller.',
        base: (P) => P.cplWs },
    leads_ws: { label: 'Leads', unidad: 'vol', sufijo: '/día', tip: 'Personas que entran al grupo del taller, por día hábil.',
        base: (P) => P.ritmo.leads_ws, fluye: (d) => d.leadsWs },
    conv_ws: { label: 'Agendan', unidad: 'pct', tip: 'De los leads del taller, cuántos agendan una llamada.',
        base: (P) => P.convWs * 100 },
    ag_otras: { label: 'Otras agendas', unidad: 'vol', sufijo: '/día', tip: 'Agendas que no son de Setting ni de Workshop: VSL, referidos, orgánico.',
        base: (P) => P.ritmo.ag_otras },
    agendas: { label: 'Agendas', unidad: 'vol', sufijo: '/día', tip: 'Llamadas de Closing por día hábil. Sin tocar, siguen a las agendas de las fuentes.',
        base: (P) => P.ritmo.agendas, fluye: (d) => d.agendas },
    show_up: { label: 'Show up', unidad: 'pct', tip: 'Se presentaron, sobre las llamadas que ya pasaron.',
        base: (P) => P.showUp * 100 },
    presentacion: { label: 'Presentación', unidad: 'pct', tip: 'De los que se presentaron, a cuántos se les presentó la oferta.',
        base: (P) => P.presRate * 100 },
    cierre: { label: 'Cierre', unidad: 'pct', tip: 'Ventas (pago completo o split) sobre las presentaciones.',
        base: (P) => P.cierre * 100 },
    senas: { label: 'Dejan seña', unidad: 'pct', tip: 'De los que se presentaron, cuántos dejan una seña sin comprar todavía.',
        base: (P) => P.senaRate * 100 },
    conv_senas: { label: 'Señas convertidas', unidad: 'pct', tip: 'De las señas ya resueltas, cuántas terminaron en venta.',
        base: (P) => P.convSenas * 100 },
    ticket: { label: 'Ticket promedio', unidad: 'money', tip: 'Lo cobrado por cada venta nueva, sin señas.',
        base: (P) => P.ticket },
    cuotas: { label: 'Cuotas cobradas', unidad: 'money', sufijo: '/mes', mes: true, tip: 'Lo que se cobra de cuotas en un mes. La base es el promedio de los últimos tres.',
        base: (P, sim) => sim.cuotas.total },
    closers: { label: 'Closers', unidad: 'num', mejor: null, tip: 'Closers que atienden llamadas.',
        base: (P) => P.closers },
    prod_closers: { label: 'Llamadas por closer', unidad: 'vol', sufijo: '/día', tip: 'Llamadas que atiende cada closer por día hábil.',
        base: (P) => P.agendasPorCloser },
};

export const GRUPOS = [
    { clave: 'setting', titulo: 'Setting', color: 'var(--brand-secondary)', palancas: ['gasto_set', 'cpl_set', 'leads_set', 'calif', 'conv_set'] },
    { clave: 'workshop', titulo: 'Workshop', color: 'var(--cat-2)', palancas: ['gasto_ws', 'cpl_ws', 'leads_ws', 'conv_ws', 'ag_otras'] },
    { clave: 'closing', titulo: 'Closing', color: 'var(--text-on-surface)', palancas: ['agendas', 'show_up', 'presentacion', 'cierre', 'ticket'] },
    { clave: 'cobranza', titulo: 'Cobranza', color: 'var(--cat-6)', palancas: ['senas', 'conv_senas', 'cuotas'] },
    { clave: 'equipo', titulo: 'Equipo', color: 'var(--cat-5)', palancas: ['closers', 'prod_closers'] },
];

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
    if (def.unidad === 'money') return def.dec ? 0.05 : base >= 2000 ? 50 : base >= 200 ? 5 : 1;
    return base >= 20 ? 1 : 0.1;
};

/** Los topes del control: tasas de 0 a 100, el resto de 0 al doble de la base. */
export const rangoDe = (def, base) => {
    if (def.unidad === 'pct') return [0, Math.max(100, Math.ceil(base))];
    return [0, Math.max(base * 2, def.unidad === 'num' ? 4 : 1)];
};

export const cuantasTocadas = (palancas, claves) => (claves || Object.keys(palancas)).filter(k => tocada(palancas[k])).length;
