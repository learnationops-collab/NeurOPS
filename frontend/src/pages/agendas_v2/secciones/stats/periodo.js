// Período y comparación de Stats y Agendas, sin React. Los días son de calendario en la zona de quien mira.
// Un período de un solo día se mira por hora. La comparación toma el mismo tramo ya transcurrido: con el
// mes a la mitad se compara contra la misma mitad, no contra el mes entero.

import { pad } from '../../core/util';

const DIA = 86400000, HORA = 3600000;
// Los leads viajan 180 días (VENTANA_STATS_DIAS): se puede mirar hasta ahí.
export const DIAS_ATRAS = 179;

export function medianoche(ts) { const f = new Date(ts); return new Date(f.getFullYear(), f.getMonth(), f.getDate()).getTime(); }
export function sumarDias(ts, n) { const f = new Date(ts); return new Date(f.getFullYear(), f.getMonth(), f.getDate() + n).getTime(); }
export function aIso(ts) { const f = new Date(ts); return f.getFullYear() + '-' + pad(f.getMonth() + 1) + '-' + pad(f.getDate()); }
export function deIso(iso) { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, m - 1, d).getTime(); }
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const SEM = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
export function fechaCorta(ts) { const f = new Date(ts); return f.getDate() + ' ' + MES[f.getMonth()]; }
function diaMes(ts) { const f = new Date(ts); return f.getDate() + '/' + (f.getMonth() + 1); }
/** «vie 27/12 18:30» */
export function diaHora(ts) { const f = new Date(ts); return SEM[f.getDay()] + ' ' + diaMes(ts) + ' ' + pad(f.getHours()) + ':' + pad(f.getMinutes()); }
export function horaDe(ts) { const f = new Date(ts); return pad(f.getHours()) + ':' + pad(f.getMinutes()); }
export const mesCorto = (ts) => new Date(ts).toLocaleDateString('es', { month: 'short' }).replace('.', '').slice(0, 3);
/** «hoy», «mañana», «ayer» o el día de la semana. */
export function diaCorto(ts, ahora) {
    const n = Math.round((medianoche(ts) - medianoche(ahora)) / 86400000);
    return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : SEM[new Date(ts).getDay()];
}
/** «27 dic», «1 – 27 dic», «28 nov – 27 dic». `fin` es exclusivo. */
export function textoTramo(desde, fin) {
    const u = sumarDias(medianoche(fin - 1), 0);
    if (medianoche(desde) === u) return fechaCorta(desde);
    const a = new Date(desde), b = new Date(u);
    return (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear() ? a.getDate() : fechaCorta(desde)) + ' – ' + fechaCorta(u);
}

const mes0 = (ts, n = 0) => { const f = new Date(ts); return new Date(f.getFullYear(), f.getMonth() + n, 1).getTime(); };
const lunesDe = (ts) => sumarDias(ts, -((new Date(ts).getDay() + 6) % 7));
// El mismo día n meses antes; el 31 cae en el último día del mes más corto.
function restarMes(ts) {
    const f = new Date(ts), ultimo = new Date(f.getFullYear(), f.getMonth(), 0).getDate();
    return new Date(f.getFullYear(), f.getMonth() - 1, Math.min(f.getDate(), ultimo)).getTime();
}

// Los períodos rápidos van en la barra; el resto, dentro de «Personalizado».
export const RAPIDOS = [['hoy', 'Hoy'], ['ayer', 'Ayer'], ['semana', 'Esta semana'], ['mes', 'Este mes']];
export const OTROS = [['u7', 'Últimos 7 días'], ['u15', 'Últimos 15 días'], ['u30', 'Últimos 30 días'], ['u90', 'Últimos 90 días'], ['semanaAnt', 'Semana pasada'], ['mesAnt', 'Mes pasado']];
export const PERIODO_DEF = 'mes';

const TRAMOS = {
    hoy: (h) => [h, sumarDias(h, 1)],
    ayer: (h) => [sumarDias(h, -1), h],
    semana: (h) => [lunesDe(h), sumarDias(h, 1)],
    mes: (h) => [mes0(h), sumarDias(h, 1)],
    semanaAnt: (h) => [sumarDias(lunesDe(h), -7), lunesDe(h)],
    mesAnt: (h) => [mes0(h, -1), mes0(h)],
    u7: (h) => [sumarDias(h, -6), sumarDias(h, 1)],
    u15: (h) => [sumarDias(h, -14), sumarDias(h, 1)],
    u30: (h) => [sumarDias(h, -29), sumarDias(h, 1)],
    u90: (h) => [sumarDias(h, -89), sumarDias(h, 1)],
};

/** {k, desde, fin, hasta, dias, porHora, hoy}: `fin` es exclusivo y `hasta`, lo transcurrido. */
export function rangoDe(st, ahora) {
    const hoy0 = medianoche(ahora);
    let k = st.periodo, desde, fin;
    if (k === 'rango' && st.desde && st.hasta) {
        const a = Math.max(deIso(st.desde), sumarDias(hoy0, -DIAS_ATRAS)), b = Math.min(deIso(st.hasta), hoy0);
        desde = Math.min(a, b); fin = sumarDias(Math.max(a, b), 1);
    } else {
        if (!TRAMOS[k]) k = PERIODO_DEF;
        [desde, fin] = TRAMOS[k](hoy0);
    }
    const dias = Math.round((fin - desde) / DIA);
    return { k, desde, fin, hasta: Math.min(fin, ahora), dias, porHora: dias === 1, hoy: fin > ahora };
}

/** Contra qué se puede comparar ese período: [valor, rótulo]. */
export function opcionesComparar(r) {
    const mesEntero = r.k === 'mes' || r.k === 'mesAnt', semEntera = r.k === 'semana' || r.k === 'semanaAnt';
    return [
        ['antes', r.k === 'hoy' ? 'vs ayer' : r.porHora ? 'vs día anterior' : mesEntero ? 'vs mes anterior' : semEntera ? 'vs semana pasada' : 'vs ' + r.dias + ' días antes'],
        r.dias < 7 && !semEntera ? ['semana', 'vs semana pasada'] : null,
        !mesEntero && r.dias <= 31 ? ['mes', 'vs mes pasado'] : null,
        ['rango', 'Desde una fecha'],
        ['no', 'Sin comparar'],
    ].filter(Boolean);
}

/** El tramo de comparación {desde, hasta, fin, texto} o null (sin comparar, o más atrás de lo que hay). */
export function comparacionDe(st, r, ahora) {
    const largo = r.hasta - r.desde;
    let v = st.comp || 'antes', desde, fin = null;
    if (!opcionesComparar(r).some(o => o[0] === v)) v = 'antes';
    if (v === 'no') return null;
    if (v === 'rango') desde = st.compDesde ? deIso(st.compDesde) : sumarDias(r.desde, -r.dias);
    else if (v === 'semana') desde = sumarDias(r.desde, -7);
    else if (v === 'mes') desde = restarMes(r.desde);
    else if (r.k === 'mes') desde = restarMes(r.desde);
    else if (r.k === 'mesAnt') { desde = mes0(r.desde, -1); fin = r.desde; }
    else if (r.k === 'semana' || r.k === 'semanaAnt') desde = sumarDias(r.desde, -7);
    else desde = sumarDias(r.desde, -r.dias);
    if (desde < sumarDias(medianoche(ahora), -DIAS_ATRAS)) return null;
    // El mismo tramo transcurrido; en el mes en curso no se pasa del mes anterior (el 31 contra febrero).
    let hasta = fin || desde + largo;
    if (r.k === 'mes' && v === 'antes') hasta = Math.min(hasta, r.desde);
    return { desde, hasta, fin: fin || sumarDias(desde, r.dias), texto: 'vs ' + textoTramo(desde, hasta) };
}

/** Los cortes posibles del gráfico para ese período: [valor, rótulo]. */
export function cortesDe(r) {
    if (r.porHora) return [['hora', 'Hora']];
    return [['dia', 'Día'], r.dias > 7 ? ['semana', 'Semana'] : null, r.dias > 31 ? ['mes', 'Mes'] : null].filter(Boolean);
}
export function corteDe(ver, r) {
    const cs = cortesDe(r).map(c => c[0]);
    return cs.includes(ver) ? ver : r.dias > 100 && cs.includes('semana') ? 'semana' : cs[0];
}

/** Los casilleros del gráfico: [{ini, fin, eje, nombre}]. Los que todavía no llegaron no se dibujan. */
export function casilleros(r, corte) {
    const out = [];
    if (corte === 'hora') {
        for (let t = r.desde, i = 0; i < 24 && t < r.hasta; i++, t += HORA) out.push({ ini: t, fin: t + HORA, eje: pad(i) + ' h', nombre: pad(i) + ':00 a ' + pad(i + 1) + ':00' });
        return out;
    }
    let t = r.desde;
    while (t < r.hasta) {
        const sig = Math.min(r.fin, corte === 'dia' ? sumarDias(t, 1) : corte === 'semana' ? sumarDias(lunesDe(t), 7) : mes0(t, 1));
        out.push(corte === 'dia'
            ? { ini: t, fin: sig, eje: diaMes(t), nombre: SEM[new Date(t).getDay()] + ' ' + fechaCorta(t) }
            : { ini: t, fin: sig, eje: corte === 'mes' ? MES[new Date(t).getMonth()] : diaMes(t), nombre: textoTramo(t, sig) });
        t = sig;
    }
    return out;
}

const indice = (cs, t) => cs.findIndex(c => t >= c.ini && t < c.fin);
/** Cuántas agendas caen en cada casillero. */
export function serieDe(agendas, cs) {
    const s = new Array(cs.length).fill(0);
    agendas.forEach(l => { const i = indice(cs, l.t); if (i >= 0) s[i]++; });
    return s;
}
/** Las de la comparación, corridas al período que se mira para dibujarlas casillero por casillero. */
export function serieComparada(agendas, cs, r, comp) {
    if (!comp) return null;
    return serieDe(agendas.map(l => {
        // Por día de calendario, para que un cambio de hora no corra un día.
        const dia = Math.round((medianoche(l.t) - comp.desde) / DIA);
        return { t: sumarDias(r.desde, dia) + (l.t - medianoche(l.t)) };
    }), cs);
}
export const acumular = (s) => { let n = 0; return s.map(v => (n += v)); };
