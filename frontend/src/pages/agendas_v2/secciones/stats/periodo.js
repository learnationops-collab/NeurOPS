// Período y filtros de Stats, sin React. Los días son de calendario en la zona de quien mira: «7 días»
// es hoy y los 6 anteriores desde la medianoche, y «Hoy» va desde las 00:00. Un período de un solo día
// se mira por hora. Lo de antes, para comparar, es el mismo largo justo antes.

import { buscar, colorVar, esTriage, ord } from '../../core/datos';
import { tipoFunnel } from '../../core/normalizar';
import { pad } from '../../core/util';

const DIA = 86400000, HORA = 3600000;
// Los leads viajan 180 días (VENTANA_STATS_DIAS): se puede mirar hasta ahí.
export const DIAS_ATRAS = 179;
export const TIPO_FUNNEL = { workshop: 'Workshop', setting: 'Setting', vsl: 'VSL', otro: 'Otro' };

export function medianoche(ts) { const f = new Date(ts); return new Date(f.getFullYear(), f.getMonth(), f.getDate()).getTime(); }
export function sumarDias(ts, n) { const f = new Date(ts); return new Date(f.getFullYear(), f.getMonth(), f.getDate() + n).getTime(); }
export function aIso(ts) { const f = new Date(ts); return f.getFullYear() + '-' + pad(f.getMonth() + 1) + '-' + pad(f.getDate()); }
export function deIso(iso) { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, m - 1, d).getTime(); }
function diaMes(ts) { const f = new Date(ts); return f.getDate() + '/' + (f.getMonth() + 1); }
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function fechaCorta(ts) { const f = new Date(ts); return f.getDate() + ' ' + MES[f.getMonth()]; }

/** {desde, hasta, dias, porHora, hoy, antDesde, comparado}. st.dias: 'hoy' | 7 | 30 | 90 | 'rango' (con st.desde/st.hasta ISO). */
export function rangoDe(st, ahora) {
    const hoy0 = medianoche(ahora);
    let desde, fin;
    if (st.dias === 'rango' && st.desde && st.hasta) {
        const a = Math.max(deIso(st.desde), sumarDias(hoy0, -DIAS_ATRAS)), b = Math.min(deIso(st.hasta), hoy0);
        desde = Math.min(a, b); fin = sumarDias(Math.max(a, b), 1);
    } else {
        const n = st.dias === 'hoy' ? 1 : Number(st.dias) || 30;
        desde = sumarDias(hoy0, -(n - 1)); fin = sumarDias(hoy0, 1);
    }
    const dias = Math.round((fin - desde) / DIA), hoy = fin > ahora;
    return {
        desde, hasta: Math.min(fin, ahora), fin, dias, porHora: dias === 1, hoy,
        antDesde: sumarDias(desde, -dias),
        comparado: dias === 1 ? 'vs el día anterior' : 'vs ' + dias + ' días antes',
    };
}

/** La serie del gráfico: por hora (un día) o por día. Lo de antes, alineado casillero por casillero. */
export function serieDe(agendas, r) {
    const paso = r.porHora ? HORA : DIA, corrido = r.desde - r.antDesde;
    // Hoy por hora se corta en la hora actual: las que faltan no son ceros.
    const n = r.porHora ? (r.hoy ? Math.floor((r.hasta - r.desde) / HORA) + 1 : 24) : r.dias;
    const serie = new Array(n).fill(0), serieAnt = new Array(n).fill(0);
    const casillero = (t) => (r.porHora ? Math.floor((t - r.desde) / HORA) : Math.round((medianoche(t) - r.desde) / DIA));
    agendas.forEach(l => {
        if (l.t >= r.desde && l.t < r.hasta) { const i = casillero(l.t); if (i >= 0 && i < n) serie[i]++; }
        else if (l.t >= r.antDesde && l.t < r.desde) { const i = casillero(l.t + corrido); if (i >= 0 && i < n) serieAnt[i]++; }
    });
    const etiquetas = serie.map((_, i) => (r.porHora ? pad(i) + ':00' : diaMes(r.desde + i * paso + (paso / 2))));
    return { serie, serieAnt, etiquetas, ultimo: r.hoy ? (r.porHora ? 'ahora' : 'hoy') : '' };
}

/** Las opciones del filtro de funnel: primero los tipos que hay (Workshop, Setting…), después cada funnel. */
export function opcionesFunnel(d) {
    const fs = ord(d, 'funnels'), tipos = [...new Set(fs.map(f => tipoFunnel(f)))];
    return [
        { v: '', n: 'Todos los funnels' },
        ...Object.keys(TIPO_FUNNEL).filter(t => tipos.includes(t)).map(t => ({ v: 't:' + t, n: 'Tipo ' + TIPO_FUNNEL[t], icono: 'capas' })),
        ...fs.map(f => ({ v: f.id, n: f.nombre, icono: 'funnel', color: colorVar(f.color) })),
    ];
}

/** ¿El evento entra en el filtro de funnel? val: '' · 't:<tipo>' · id de funnel. */
export function enFunnel(d, val, evId) {
    if (!val) return true;
    const e = buscar(d, 'eventos', evId), f = e && buscar(d, 'funnels', e.funnel);
    if (!f) return false;
    return val.startsWith('t:') ? tipoFunnel(f) === val.slice(2) : f.id === val;
}

/** Las agendas de cada closer, separadas en Setting (closers) y Triage (las personas con rol de triage). */
export function porCloser(d, agendas) {
    const m = { setting: {}, triage: {} };
    agendas.forEach(l => {
        const p = buscar(d, 'personas', l.closer), lado = p && esTriage(d, p) ? 'triage' : 'setting', k = l.closer || '-';
        m[lado][k] = (m[lado][k] || 0) + 1;
    });
    const lista = (o) => Object.keys(o).map(k => [k, o[k]]).sort((a, b) => b[1] - a[1]);
    return { setting: lista(m.setting), triage: lista(m.triage), hayTriage: ord(d, 'personas').some(p => esTriage(d, p)) };
}

/** Procedencia legible: el tipo del funnel y el link («Setting · Katerine», «Workshop · free», «Workshop»). */
export function porProcedencia(d, agendas) {
    const m = new Map();
    agendas.forEach(l => {
        const e = buscar(d, 'eventos', l.ev), f = e && buscar(d, 'funnels', e.funnel);
        const tipo = f ? TIPO_FUNNEL[tipoFunnel(f)] : 'Sin funnel';
        const link = l.origen && l.origen !== 'Directo' ? l.origen : '';
        const k = (f ? f.id : '-') + '|' + link;
        if (!m.has(k)) {
            const sub = f && f.nombre.trim().toLowerCase() !== tipo.toLowerCase() ? f.nombre : '';
            m.set(k, { k: link ? tipo + ' · ' + link : tipo, sub: link ? sub : (sub ? sub + ' · directo' : 'directo'), v: 0, c: f ? colorVar(f.color) : 'var(--idle)' });
        }
        m.get(k).v++;
    });
    return [...m.values()].sort((a, b) => b.v - a.v);
}
