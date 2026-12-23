import { useEffect, useState } from 'react';
import { conector, entidadesDe, mensajeDe } from '../datos/api';
import { valoresDe } from '../datos/modelo';
import { cfgDe } from './metaPedidos';

// Los números de lo publicado, con las cuentas de Learnation Marketing: gasto y clics de Meta por anuncio; entrantes,
// calificados, agendas, ventas y cobrado de Work por campaña (de un anuncio suelto no se saben).
const MSJ = 'actions:onsite_conversion.messaging_conversation_started_7d';
const CAMPOS = ['id', 'name', 'effective_status', 'campaign_id', 'campaign_name', 'adset_id', 'adset_name', 'amount_spent', 'impressions', 'link_click', 'landing_page_view', 'lead', MSJ];
const FRESCO = 5 * 60 * 1000;

export const num = (v) => { const n = parseFloat(v && typeof v === 'object' ? v.value : v); return Number.isFinite(n) ? n : 0; };
export async function leerMeta(cuenta, ids, per, campos = CAMPOS) {
    if (!cuenta) throw new Error('Falta la cuenta publicitaria en la conexión con Meta');
    const r = await conector('Meta Ads MCP', 'ads_get_ad_entities', { ad_account_id: cuenta, level: 'ad', object_ids: ids, fields: campos,
        ...(per.max ? { date_preset: 'maximum' } : { time_range: JSON.stringify({ since: per.desde, until: per.hasta }) }) });
    return Object.fromEntries(entidadesDe(r).map((x) => [String(x.id), x]));
}
/** El estado propio de cada campaña y conjunto: el del anuncio no lo dice todo. Si falla, se sigue sin ese dato. */
async function leerEstados(cuenta, filas) {
    const ids = (k) => [...new Set(filas.map((m) => m[k]).filter(Boolean).map(String))];
    const pedir = async (level, l) => (l.length ? entidadesDe(await conector('Meta Ads MCP', 'ads_get_ad_entities', { ad_account_id: cuenta, level, object_ids: l, fields: ['id', 'effective_status'] })) : []);
    const r = await Promise.allSettled([pedir('campaign', ids('campaign_id')), pedir('adset', ids('adset_id'))]);
    return Object.fromEntries(r.flatMap((x) => (x.status === 'fulfilled' ? x.value : [])).filter((x) => x.effective_status).map((x) => [String(x.id), String(x.effective_status).toUpperCase()]));
}
const leerWork = (per) => conector('Learnation Work', 'metricas_publicacion', { desde: per.desde, hasta: per.hasta, zona: Intl.DateTimeFormat().resolvedOptions().timeZone });

const cache = new Map();
/** `{ meta, estados, work, errores, cargando, releer }` de esos anuncios en ese período (`null`: no se lee). Si falla uno de los dos, el otro se muestra igual. */
export function useMetricas(cuenta, ads, per) {
    const ids = per ? ads.map((a) => String(a.metaId)).sort() : [];
    const clave = per ? `${cuenta}|${per.max ? 'max' : ''}${per.desde}~${per.hasta}|${ids.join(',')}` : '';
    const [res, setRes] = useState({ clave: null });
    const [vuelta, setVuelta] = useState(0);
    useEffect(() => {
        if (!ids.length) return undefined;
        let vivo = true;
        const guardada = cache.get(clave);
        const fresca = guardada && Date.now() - guardada.t < FRESCO;
        const leer = async () => {
            const [m, w] = await Promise.allSettled([leerMeta(cuenta, ids, per), leerWork(per)]);
            const meta = m.status === 'fulfilled' ? m.value : null;
            const dato = { t: Date.now(), meta, estados: meta ? await leerEstados(cuenta, Object.values(meta)) : {}, work: w.status === 'fulfilled' ? w.value : null,
                errores: [m.status === 'rejected' && `Meta: ${mensajeDe(m.reason, 'no respondió')}`, w.status === 'rejected' && `Work: ${mensajeDe(w.reason, 'no respondió')}`].filter(Boolean) };
            if (!dato.errores.length) cache.set(clave, dato);
            return dato;
        };
        (fresca ? Promise.resolve(guardada) : leer()).then((dato) => { if (vivo) setRes({ clave, ...dato }); });
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clave, vuelta]);
    const releer = () => { cache.clear(); setRes({ clave: null }); setVuelta((n) => n + 1); };
    if (res.clave !== clave) return { cargando: ids.length > 0, releer };
    return { ...res, cargando: false, releer };
}

// --- Las cuentas ---------------------------------------------------------------------------------------
const SUMA = ['gasto', 'impr', 'clics', 'lpv', 'leadsMeta', 'msj', 'visitas', 'wpp', 'leads'];
const DE_WORK = ['calif', 'agendas', 'ventas', 'cobrado'];
export const cero = () => ({ ...Object.fromEntries(SUMA.map((k) => [k, 0])), ...Object.fromEntries(DE_WORK.map((k) => [k, null])) });
export const sumar = (a, b) => {
    SUMA.forEach((k) => { a[k] += b[k] || 0; });
    DE_WORK.forEach((k) => { if (b[k] != null) a[k] = (a[k] || 0) + b[k]; });
};
const entre = (a, b) => (b ? a / b : null);
export function derivar(r) {
    const costo = (n) => (r.gasto && n != null ? entre(r.gasto, n) : null);
    return Object.assign(r, { ctr: entre(r.clics, r.impr), lpRate: entre(r.lpv, r.clics), cpLpv: costo(r.lpv), wppRate: r.visitas ? r.wpp / r.visitas : entre(r.leadsMeta, r.lpv),
        cpm: costo(r.msj), cpl: costo(r.leads), cpc: costo(r.calif), cpa: costo(r.agendas), cpv: costo(r.ventas), roas: r.gasto && r.cobrado != null ? r.cobrado / r.gasto : null });
}

/** Un total llevado a otra cantidad de días, para comparar: las sumas se escalan; las tasas y los costos, no. */
export function escalar(t, f) {
    const r = cero();
    SUMA.forEach((k) => { r[k] = t[k] * f; });
    DE_WORK.forEach((k) => { r[k] = t[k] == null ? null : t[k] * f; });
    return derivar(r);
}

/**
 * Campaña → conjunto → anuncio con sus números, separado por embudo: `{ setting: { campanas, total }, workshop: {…} }`.
 * Cada fila: `{ id, nombre, r, estado?, hijos? }`; las de anuncio llevan `ad`. Un conjunto con varios creativos los abre en
 * filas propias; con uno solo, el conjunto es el creativo y lleva `cid`.
 */
export function arbolDeMetricas(ads, { meta, work, estados }, criterios, creativos) {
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
            porCamp.set(ck, { id: ck, nombre: v?.label || m.campaign_name || 'Sin campaña', enMeta: m.campaign_name || '', embudo: web ? 'workshop' : 'setting', estado: estados?.[String(m.campaign_id)], r: cero(), hijos: new Map() });
        }
        const c = porCamp.get(ck);
        if (m.campaign_name) c.enMeta = m.campaign_name;
        if (!c.hijos.has(jk)) c.hijos.set(jk, { id: `${ck}/${jk}`, nombre: m.adset_name || j?.label || a.kw || 'Sin conjunto', estado: estados?.[String(m.adset_id)], r: cero(), hijos: [] });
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
        c.hijos.forEach((j) => { j.hijos.forEach((x) => sumar(j.r, x.r)); derivar(j.r); j.hijos.sort(porGasto); sumar(c.r, j.r); porCreativo(j, creativos); });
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

function porCreativo(j, creativos) {
    const grupos = new Map();
    j.hijos.forEach((x) => { const cid = x.ad.creativoId || ''; if (!grupos.has(cid)) grupos.set(cid, []); grupos.get(cid).push(x); });
    j.ads = j.hijos;
    if (grupos.size < 2) { j.cid = [...grupos.keys()][0]; return; }
    j.hijos = [...grupos].map(([cid, l]) => {
        const r = cero(); l.forEach((x) => sumar(r, x.r));
        return { id: `${j.id}/${cid}`, cid, nombre: creativos?.[cid]?.nombre || 'Sin creativo', r: derivar(r), ads: l, hijos: l };
    });
}

const plata = (v) => `$${v.toLocaleString('es-AR', { maximumFractionDigits: v >= 100 ? 0 : 2, minimumFractionDigits: v >= 100 ? 0 : 2 })}`;
export function formato(v, f) {
    if (v == null || !Number.isFinite(v)) return '—';
    if (f === 'usd') return plata(v);
    if (f === 'pct') return `${(v * 100).toLocaleString('es-AR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
    if (f === 'x') return `${v.toLocaleString('es-AR', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}x`;
    return Math.round(v).toLocaleString('es-AR');
}
const COMUNES = [['gasto', 'Gasto', 'usd'], ['impr', 'Impr.', 'int'], ['ctr', 'Clic rate', 'pct']];
const FINALES = [['agendas', 'Agendas', 'int', 1], ['cpa', 'C/agenda', 'usd', 1], ['ventas', 'Ventas', 'int', 1], ['cpv', 'C/venta', 'usd', 1], ['roas', 'ROAS', 'x', 1]];
/** Columnas `[clave, rótulo, formato, deWork]` y tarjetas de cada embudo. */
export const EMBUDOS = {
    setting: { label: 'Setting', color: '#FF3FA4', cols: [...COMUNES, ['msj', 'Mensajes', 'int'], ['cpm', 'C/mensaje', 'usd'], ['leads', 'Entrantes', 'int', 1], ['cpl', 'C/entrante', 'usd', 1],
        ['calif', 'Calificados', 'int', 1], ['cpc', 'C/calificado', 'usd', 1], ...FINALES], cifras: ['gasto', 'msj', 'cpm', 'calif', 'agendas', 'roas'] },
    workshop: { label: 'Workshop', color: '#5B7CFF', cols: [...COMUNES, ['lpv', 'LP views', 'int'], ['lpRate', 'LP rate', 'pct'], ['cpLpv', 'CP-LPV', 'usd'], ['wppRate', 'WPP rate', 'pct'], ['leads', 'Leads', 'int'],
        ['cpl', 'CPL', 'usd'], ...FINALES], cifras: ['gasto', 'leads', 'cpl', 'wppRate', 'agendas', 'roas'] },
};
