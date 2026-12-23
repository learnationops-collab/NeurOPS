import { useEffect, useState } from 'react';
import { conector, entidadesDe, mensajeDe } from '../datos/api';
import { valoresDe } from '../datos/modelo';
import { cfgDe } from './metaPedidos';

// Los números de lo publicado, con las cuentas de Learnation Marketing: gasto y clics de Meta por anuncio; entrantes,
// calificados, agendas, ventas y cobrado de Work por campaña (de un anuncio suelto no se saben).
const MSJ = 'actions:onsite_conversion.messaging_conversation_started_7d';
const CAMPOS = ['id', 'name', 'effective_status', 'campaign_id', 'campaign_name', 'adset_id', 'adset_name', 'amount_spent', 'impressions', 'link_click', 'landing_page_view', 'lead', MSJ];
const FRESCO = 5 * 60 * 1000;
export const RANGOS = [['max', 'Máximo'], ['hoy', 'Hoy'], ['ayer', 'Ayer'], ['7d', '7 días'], ['30d', '30 días'], ['mes', 'Este mes']].map(([value, label]) => ({ value, label }));

const dia = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const haceDias = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return dia(x); };
export function periodoDe(rango, ads) {
    const hoy = haceDias(0);
    if (rango === 'hoy') return { desde: hoy, hasta: hoy };
    if (rango === 'ayer') return { desde: haceDias(1), hasta: haceDias(1) };
    if (rango === '7d') return { desde: haceDias(6), hasta: hoy };
    if (rango === '30d') return { desde: haceDias(29), hasta: hoy };
    if (rango === 'mes') return { desde: `${hoy.slice(0, 8)}01`, hasta: hoy };
    // Máximo: desde el primer anuncio, con el tope de 400 días que acepta Work.
    const primero = ads.map((a) => String(a.creado || '').slice(0, 10)).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort()[0] || hoy;
    const tope = haceDias(399);
    return { desde: primero < tope ? tope : primero, hasta: hoy, max: true };
}

const num = (v) => { const n = parseFloat(v && typeof v === 'object' ? v.value : v); return Number.isFinite(n) ? n : 0; };
async function leerMeta(cuenta, ids, per) {
    if (!cuenta) throw new Error('Falta la cuenta publicitaria en la conexión con Meta');
    const r = await conector('Meta Ads MCP', 'ads_get_ad_entities', { ad_account_id: cuenta, level: 'ad', object_ids: ids, fields: CAMPOS,
        ...(per.max ? { date_preset: 'maximum' } : { time_range: JSON.stringify({ since: per.desde, until: per.hasta }) }) });
    return Object.fromEntries(entidadesDe(r).map((x) => [String(x.id), x]));
}
const leerWork = (per) => conector('Learnation Work', 'metricas_publicacion', { desde: per.desde, hasta: per.hasta, zona: Intl.DateTimeFormat().resolvedOptions().timeZone });

const cache = new Map();
/** `{ meta, work, errores, cargando }` de esos anuncios en ese período. Si falla uno de los dos, el otro se muestra igual. */
export function useMetricas(cuenta, ads, rango) {
    const ids = ads.map((a) => String(a.metaId)).sort();
    const per = periodoDe(rango, ads);
    const clave = `${cuenta}|${per.max ? 'max' : ''}${per.desde}~${per.hasta}|${ids.join(',')}`;
    const [res, setRes] = useState({ clave: null });
    useEffect(() => {
        if (!ids.length) return undefined;
        let vivo = true;
        const guardada = cache.get(clave);
        const fresca = guardada && Date.now() - guardada.t < FRESCO;
        const leer = () => Promise.allSettled([leerMeta(cuenta, ids, per), leerWork(per)]).then(([m, w]) => {
            const dato = { t: Date.now(), meta: m.status === 'fulfilled' ? m.value : null, work: w.status === 'fulfilled' ? w.value : null,
                errores: [m.status === 'rejected' && `Meta: ${mensajeDe(m.reason, 'no respondió')}`, w.status === 'rejected' && `Work: ${mensajeDe(w.reason, 'no respondió')}`].filter(Boolean) };
            if (!dato.errores.length) cache.set(clave, dato);
            return dato;
        });
        (fresca ? Promise.resolve(guardada) : leer()).then((dato) => { if (vivo) setRes({ clave, ...dato }); });
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clave]);
    return { ...res, cargando: ids.length > 0 && res.clave !== clave };
}

// --- Las cuentas ---------------------------------------------------------------------------------------
const SUMA = ['gasto', 'impr', 'clics', 'lpv', 'leadsMeta', 'msj', 'visitas', 'wpp', 'leads'];
const DE_WORK = ['calif', 'agendas', 'ventas', 'cobrado'];
const cero = () => ({ ...Object.fromEntries(SUMA.map((k) => [k, 0])), ...Object.fromEntries(DE_WORK.map((k) => [k, null])) });
const sumar = (a, b) => {
    SUMA.forEach((k) => { a[k] += b[k] || 0; });
    DE_WORK.forEach((k) => { if (b[k] != null) a[k] = (a[k] || 0) + b[k]; });
};
const entre = (a, b) => (b ? a / b : null);
function derivar(r) {
    const costo = (n) => (r.gasto && n != null ? entre(r.gasto, n) : null);
    return Object.assign(r, { ctr: entre(r.clics, r.impr), lpRate: entre(r.lpv, r.clics), wppRate: r.visitas ? r.wpp / r.visitas : entre(r.leadsMeta, r.lpv),
        cpm: costo(r.msj), cpl: costo(r.leads), cpc: costo(r.calif), cpa: costo(r.agendas), cpv: costo(r.ventas), roas: r.gasto && r.cobrado != null ? r.cobrado / r.gasto : null });
}

/**
 * Campaña → conjunto → anuncio con sus números, separado por embudo: `{ setting: { campanas, total }, workshop: {…} }`.
 * Cada fila: `{ id, nombre, r, estado?, hijos? }`; las de anuncio llevan `ad`.
 */
export function arbolDeMetricas(ads, { meta, work }, criterios) {
    const camps = criterios.campana?.valores || [];
    const conjs = criterios.conjunto?.valores || [];
    const porCamp = new Map();
    ads.forEach((a) => {
        const m = meta?.[String(a.metaId)] || {};
        const v = camps.find((x) => x.id === valoresDe(a, 'campana')[0]);
        const j = conjs.find((x) => x.id === valoresDe(a, 'conjunto')[0]);
        const ck = String(m.campaign_id || v?.metaId || v?.id || 'sin');
        const jk = String(m.adset_id || j?.metaId || j?.id || 'sin');
        if (!porCamp.has(ck)) {
            const destino = v?.cfg ? cfgDe(v).destino : null;
            const web = destino ? destino === 'web' : /WORKSHOP/i.test(m.campaign_name || '');
            porCamp.set(ck, { id: ck, nombre: v?.label || m.campaign_name || 'Sin campaña', enMeta: m.campaign_name || '', embudo: web ? 'workshop' : 'setting', r: cero(), hijos: new Map() });
        }
        const c = porCamp.get(ck);
        if (m.campaign_name) c.enMeta = m.campaign_name;
        if (!c.hijos.has(jk)) c.hijos.set(jk, { id: `${ck}/${jk}`, nombre: m.adset_name || j?.label || a.kw || 'Sin conjunto', r: cero(), hijos: [] });
        const w = work?.anuncios?.[String(a.metaId)] || {};
        const r = { ...cero(), gasto: num(m.amount_spent), impr: num(m.impressions), clics: num(m.link_click), lpv: num(m.landing_page_view),
            leadsMeta: num(m.lead), msj: num(m[MSJ]), visitas: w.visitas || 0, wpp: w.clics_whatsapp || 0 };
        // En workshop el lead es el clic al grupo; en setting, el mensaje.
        r.leads = c.embudo === 'workshop' ? (r.visitas || r.wpp ? r.wpp : r.leadsMeta) : r.msj;
        c.hijos.get(jk).hijos.push({ id: a.id, nombre: m.name || a.codigo || 'Anuncio', estado: String(m.effective_status || '').toUpperCase(), ad: a, r: derivar(r) });
    });
    const out = { setting: { campanas: [], total: cero() }, workshop: { campanas: [], total: cero() } };
    const porGasto = (a, b) => b.r.gasto - a.r.gasto;
    porCamp.forEach((c) => {
        c.hijos = [...c.hijos.values()];
        c.hijos.forEach((j) => { j.hijos.forEach((x) => sumar(j.r, x.r)); derivar(j.r); j.hijos.sort(porGasto); sumar(c.r, j.r); });
        c.hijos.sort(porGasto);
        out[c.embudo].campanas.push(c);
    });
    out.setting.campanas.forEach((c) => {
        if (!work) return;
        const dm = work.campanas_dm?.[c.enMeta] || {};
        if (dm.entrantes != null) c.r.leads = dm.entrantes;
        Object.assign(c.r, { calif: dm.calificados || 0, agendas: dm.agendas || 0, ventas: dm.ventas || 0, cobrado: dm.cobrado || 0 });
    });
    // Agendas y ventas de workshop son del embudo entero: con varias campañas no se pueden repartir, van solo al total.
    const deWs = work?.workshop && { agendas: work.workshop.agendas, ventas: work.workshop.ventas, cobrado: work.workshop.cobrado };
    if (deWs && out.workshop.campanas.length === 1) Object.assign(out.workshop.campanas[0].r, deWs);
    Object.values(out).forEach((b) => {
        b.campanas.forEach((c) => { sumar(b.total, c.r); derivar(c.r); });
        b.campanas.sort(porGasto);
    });
    if (deWs && out.workshop.campanas.length > 1) Object.assign(out.workshop.total, deWs);
    Object.values(out).forEach((b) => derivar(b.total));
    return out;
}

const plata = (v) => `$${v.toLocaleString('es-AR', { maximumFractionDigits: v >= 100 ? 0 : 2, minimumFractionDigits: v >= 100 ? 0 : 2 })}`;
export function formato(v, f) {
    if (v == null || !Number.isFinite(v)) return '—';
    if (f === 'usd') return plata(v);
    if (f === 'pct') return `${(v * 100).toLocaleString('es-AR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
    if (f === 'x') return `${v.toLocaleString('es-AR', { maximumFractionDigits: 1 })}x`;
    return Math.round(v).toLocaleString('es-AR');
}
const COMUNES = [['gasto', 'Gasto', 'usd'], ['impr', 'Impr.', 'int'], ['ctr', 'Clic rate', 'pct']];
const FINALES = [['agendas', 'Agendas', 'int', 1], ['cpa', 'C/agenda', 'usd', 1], ['ventas', 'Ventas', 'int', 1], ['cpv', 'C/venta', 'usd', 1], ['roas', 'ROAS', 'x', 1]];
/** Columnas `[clave, rótulo, formato, deWork]` y tarjetas de cada embudo. */
export const EMBUDOS = {
    setting: { label: 'Setting', cols: [...COMUNES, ['msj', 'Mensajes', 'int'], ['cpm', 'C/mensaje', 'usd'], ['leads', 'Entrantes', 'int', 1], ['cpl', 'C/entrante', 'usd', 1],
        ['calif', 'Calificados', 'int', 1], ['cpc', 'C/calificado', 'usd', 1], ...FINALES], cifras: ['gasto', 'msj', 'cpm', 'calif', 'agendas', 'roas'] },
    workshop: { label: 'Workshop', cols: [...COMUNES, ['lpv', 'LP views', 'int'], ['lpRate', 'LP rate', 'pct'], ['wppRate', 'WPP rate', 'pct'], ['leads', 'Leads', 'int'],
        ['cpl', 'CPL', 'usd'], ...FINALES], cifras: ['gasto', 'leads', 'cpl', 'wppRate', 'agendas', 'roas'] },
};
