/**
 * Mi cartera por LEAD (ADR-W424, Mario 08/12/2026): la 1ª llamada, la 2ª y el seguimiento de una
 * persona son varias agendas pero un solo lead, y lo que se viene a leer es en qué terminó.
 *
 * Un lead entra si ALGUNA de sus agendas pasa el filtro; su fila lleva TODAS sus llamadas del período
 * (`_llamadas`, también las descartadas), así el recorrido y la tira cuentan lo mismo que el dashboard.
 * El estado final: venta, si no seña, si no el resultado de su última llamada.
 */
export const quienEs = (f) => (f.person_uuid ? `p:${f.person_uuid}` : (f.client_id ? `c:${f.client_id}` : `a:${f.id}`));

const VENTA = { key: 'venta', label: 'Venta', tone: 'success' };
const SENA = { key: 'sena', label: 'Seña', tone: 'warning' };

export const estadoFinalDe = (llamadas) => {
    if (llamadas.some(f => f.con_venta)) return VENTA;
    if (llamadas.some(f => f.con_sena)) return SENA;
    return llamadas[llamadas.length - 1].post_call || null;
};

/**
 * Qué llamada es dentro del recorrido (Mario, 12/12/2026): en closing, «1ª call» o «2ª call»; la de triage es su
 * «1ª call», aparte, y el closing que sigue arranca su propia cuenta.
 */
export const rotuloLlamada = (f) => (f.es_triage ? 'Triage · 1ª call' : (f.tipo_llamada === 'segunda' ? '2ª call' : '1ª call'));

/** Las llamadas que cuentan en el recorrido: las de seguimiento (2ª de seguimiento, ADR-W420) y las Momentum, no. */
export const cuentaEnRecorrido = (f) => f.es_triage || (f.tipo_llamada !== 'momentum' && f.segunda_de !== 'seguimiento');

export const leadsDe = (todas, mostradas) => {
    const entran = new Set(mostradas.map(quienEs));
    const mapa = new Map();
    todas.forEach(f => {
        const k = quienEs(f);
        if (!entran.has(k)) return;
        if (!mapa.has(k)) mapa.set(k, []);
        mapa.get(k).push(f);
    });
    return [...mapa.values()].map(grupo => {
        const llamadas = [...grupo].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
        const ultima = llamadas[llamadas.length - 1];
        return { ...ultima, _lead: true, _llamadas: llamadas, estado_final: estadoFinalDe(llamadas) };
    });
};

const FUERA = new Set(['triage', 'pre_call', 'closing']);
const RECORRIDO = { key: 'recorrido', header: 'Recorrido', width: '2fr', min: 170, orden: (f) => f._llamadas.filter(cuentaEnRecorrido).length,
    ordenLabel: 'Cantidad de llamadas', ordenTipo: 'numero',
    ordenTextos: { desc: 'Más llamadas primero', asc: 'Menos llamadas primero', corto: { desc: 'Más', asc: 'Menos' } }, ayuda: 'Las llamadas del lead en el período, en orden: 1ª o 2ª call de closing y la de triage, con su resultado. Los seguimientos no cuentan.' };
// Ventas, después señas y después el resultado de la última llamada (por nombre).
const RANGO_FINAL = { venta: '0', sena: '1' };
const ESTADO_FINAL = { key: 'estado_final', header: 'Estado final', width: '1.1fr',
    orden: (f) => (f.estado_final ? `${RANGO_FINAL[f.estado_final.key] || '2'} ${f.estado_final.label}` : null),
    ordenTipo: 'texto', ordenGrupo: 'Estado',
    ordenTextos: { asc: 'Ventas y señas primero', desc: 'Ventas y señas al final', corto: { asc: 'Ventas primero', desc: 'Ventas al final' } },
    ayuda: 'En qué terminó el lead: venta, seña o el resultado de su última llamada.' };

/** ¿La tabla se puede leer por lead? Solo Agendas con resultado por llamada (no las del setter). */
export const admiteLeads = (tabla, def) => tabla === 'agendas' && !def.pistaDelTotal
    && def.cols.some(c => c.key === 'post_call');

/** La definición de Agendas leída por lead: mismas facetas y filtros, otras columnas. */
export const defDeLeads = (def) => ({
    ...def,
    cols: def.cols.filter(c => !FUERA.has(c.key)).flatMap(c => {
        if (c.key === 'fecha') return [{ ...c, header: 'Última llamada', ordenLabel: 'Última llamada' }];
        if (c.key === 'cliente') return [{ ...c, header: 'Lead' }];
        if (c.key === 'post_call') return [RECORRIDO, ESTADO_FINAL];
        return [c];
    }),
    agrupables: (def.agrupables || []).filter(d => d.key !== 'persona')
        .map(d => (d.key === 'estado' ? { key: 'estado', label: 'Estado final', de: (f) => f.estado_final?.label } : d)),
});
