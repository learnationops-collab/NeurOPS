export const SIN_FILTROS = { camp: 'todos', conj: 'todos', ad: 'todos', gasto: false, q: '' };
export const cuantosFiltros = (f) => ['camp', 'conj', 'ad'].filter((k) => f[k] !== 'todos').length + (f.gasto ? 1 : 0) + (f.q ? 1 : 0);
const norma = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** El estado en Meta de la campaña, el conjunto o el anuncio de `m`; `null` si no se sabe. */
export function estadoEn(nivel, m, estados) {
    const ad = String(m.effective_status || '').toUpperCase();
    if (nivel === 'ad') return ad || null;
    const propio = estados?.[String((nivel === 'camp' ? m.campaign_id : m.adset_id) || '')];
    if (propio) return propio;
    if (ad === 'ACTIVE') return 'ACTIVE';
    if (ad === 'CAMPAIGN_PAUSED') return nivel === 'camp' ? 'PAUSED' : null;
    if (ad === 'ADSET_PAUSED') return nivel === 'conj' ? 'PAUSED' : 'ACTIVE';
    return null;
}
/** Si el anuncio pasa los filtros. Los de estado no cuentan en Apagado, y esperan a que Meta conteste. */
export function pasaFiltros(a, f, { meta, estados }, { apagado, nombres }) {
    const m = meta?.[String(a.metaId)] || {};
    if (meta && !apagado && !['camp', 'conj', 'ad'].every((k) => {
        const e = f[k] === 'todos' ? null : estadoEn(k, m, estados);
        return !e || (f[k] === 'activos') === (e === 'ACTIVE');
    })) return false;
    if (meta && f.gasto && !(parseFloat(m.amount_spent?.value ?? m.amount_spent) > 0)) return false;
    const texto = norma([m.name, m.campaign_name, m.adset_name, a.codigo, nombres].join(' '));
    return norma(f.q).split(/\s+/).filter(Boolean).every((w) => texto.includes(w));
}
