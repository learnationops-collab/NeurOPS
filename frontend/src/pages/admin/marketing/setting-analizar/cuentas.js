import api from '../../../../services/api';

/** Setting › Analizar (ADR-W486): el pedido, la lista de una cifra y las cuentas que comparten los paneles. */
export const pedirAnalizar = (desde, hasta, config = {}) =>
    api.get('/marketing/anuncios/setting/analizar', { params: { desde, hasta }, ...config }).then((r) => r.data);

export const pedirLista = (desde, hasta, { que, clave, valor }, config = {}) =>
    api.get('/marketing/anuncios/setting/analizar/lista', { params: { desde, hasta, que, clave, valor }, ...config })
        .then((r) => r.data);

export const num = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));
export const usd = (n) => (n == null || !Number.isFinite(n) ? '—'
    : `$${n.toLocaleString('en-US', { minimumFractionDigits: n < 100 ? 2 : 0, maximumFractionDigits: n < 100 ? 2 : 0 })}`);
export const pct = (a, b) => (b ? Math.round((100 * a) / b) : null);
export const pct1 = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : '—');
export const div = (a, b) => (b ? a / b : null);

// Coincide hasta 5% de diferencia; hasta 15% hay que revisarla; más, no coincide. Sin uno de los lados: gris.
export const veredicto = (a, b) => {
    if (a == null || b == null) return 'gris';
    const d = Math.abs(a - b) / (b || 1);
    return d <= 0.05 ? 'ok' : d <= 0.15 ? 'rev' : 'mal';
};
export const SELLO = { ok: ['✓', 'Coincide'], rev: ['!', 'Revisar'], mal: ['!', 'No coincide'], gris: ['–', 'Sin dato'] };

export const dia = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '—');

/** Lo que Meta gastó y Work no reparte por palabra: anuncios de Setting sin palabra clave. */
export const sinPalabra = (d) => d.meta.campanas.filter((c) => !c.clave);

/** Las campañas que gastan con una palabra y casi no traen DMs (landings): suben el costo de esa palabra. */
export const sinDms = (d) => d.meta.campanas.filter((c) => c.clave && c.gasto >= 5 && c.mensajes <= c.gasto / 15);

/** Una palabra clave coincide con Meta si las conversaciones que escribieron la palabra se parecen a las que Meta cuenta
 *  por clic (o, sin el reparto, al total de Meta). */
export const metaDeClave = (c) => (c.meta_clic != null ? c.meta_clic : c.meta_mensajes);
export const veredictoDeClave = (c) => (metaDeClave(c) ? veredicto(c.conversaciones, metaDeClave(c)) : 'gris');
