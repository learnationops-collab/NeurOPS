import api from '../../../../services/api';

/** Setting › Analizar (ADR-W486): el pedido, la lista de una cifra y las cuentas que comparten los paneles. */
export const pedirAnalizar = (desde, hasta, config = {}) =>
    api.get('/marketing/anuncios/setting/analizar', { params: { desde, hasta }, ...config }).then((r) => r.data);

export const pedirLista = (desde, hasta, { que, clave, valor }, config = {}) =>
    api.get('/marketing/anuncios/setting/analizar/lista', { params: { desde, hasta, que, clave, valor }, ...config })
        .then((r) => r.data);

/** «La apagué en Meta» (Mario, 22/12/2026): Work relee en Meta el estado de los anuncios activos de la palabra.
 *  Responde {antes, activos, siguen}: con `activos` en 0, la palabra ya no corre. */
export const avisarApagada = (clave) => api.post('/marketing/anuncios/meta/apagada', { clave }).then((r) => r.data);

/** Público de Meta (ADR-W494): gasto y resultados por `corte` ('edad' | 'pais'), pedidos a Meta al abrir. */
export const pedirAudiencia = (desde, hasta, corte, config = {}) =>
    api.get('/marketing/anuncios/setting/analizar/audiencia', { params: { desde, hasta, corte }, ...config }).then((r) => r.data);

export const num = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));
export const usd = (n) => (n == null || !Number.isFinite(n) ? '—'
    : `$${n.toLocaleString('en-US', { minimumFractionDigits: n < 100 ? 2 : 0, maximumFractionDigits: n < 100 ? 2 : 0 })}`);
export const pct = (a, b) => (b ? Math.round((100 * a) / b) : null);
export const pct1 = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : '—');
export const div = (a, b) => (b ? a / b : null);

// La señal de verificación contra Meta (o los setters), la misma de `app/services/verificacion_meta.py` (ADR-W489): igual (0% de
// diferencia) es robusto; menos de 5% de diferencia, validado; hasta 15%, a revisar; más, no coincide. Sin uno de los lados: gris.
// `margen`: en conteos chicos, hasta cuántas unidades de diferencia valen como validado (igual que `verificacion_meta.py`).
export const veredicto = (a, b, margen = 0) => {
    if (a == null || b == null) return 'gris';
    const r = (x) => Math.round(x * 1e4) / 1e4; // cuatro decimales: centavos en montos y 0,01% en proporciones
    if (r(a) === r(b)) return 'robusto';
    const d = Math.abs(a - b) / (Math.abs(b) || 1);
    return d < 0.05 || Math.abs(a - b) <= margen ? 'ok' : d <= 0.15 ? 'rev' : 'mal';
};
export const SELLO = { robusto: ['✓✓', 'Robusto'], ok: ['✓', 'Validado'], rev: ['!', 'Revisar'], mal: ['!', 'No coincide'], gris: ['–', 'Sin dato'] };
export const REGLA = 'Robusto: igual a Meta. Validado: menos de 5% de diferencia. Revisar: hasta 15%. No coincide: más de 15%.';
/** Robusto o validado: la cifra se puede usar sin revisarla. */
export const validado = (x) => x === 'robusto' || x === 'ok';
/** El peor veredicto de varios (para un renglón que resume muchos). */
const ORDEN = ['mal', 'rev', 'ok', 'robusto'];
export const peor = (lista) => ORDEN.find((x) => lista.includes(x)) || 'gris';

export const dia = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '—');

/** Lo que Meta gastó y Work no reparte por palabra: anuncios de Setting sin palabra clave. */
export const sinPalabra = (d) => d.meta.campanas.filter((c) => !c.clave);

/** Las campañas que gastan con una palabra y casi no traen DMs (landings): suben el costo de esa palabra. */
export const sinDms = (d) => d.meta.campanas.filter((c) => c.clave && c.gasto >= 5 && c.mensajes <= c.gasto / 15);

/** Una palabra clave coincide con Meta si las conversaciones que escribieron la palabra se parecen a los resultados que Meta
 *  le da a sus anuncios (clic + vista): lo que define el costo por resultado. */
export const metaDeClave = (c) => c.meta_mensajes;
export const veredictoDeClave = (c) => (metaDeClave(c) ? veredicto(c.conversaciones, metaDeClave(c), 2) : 'gris');

/** ROAS: el cash de las ventas nuevas sobre el gasto. Verde desde 3x, amarillo desde 1x (recupera lo gastado), rojo abajo. */
export const roas = (cash, gasto) => div(cash || 0, gasto);
export const veces = (x) => (x == null ? '—' : `${x.toFixed(1)}x`);
export const colorRoas = (x) => (x == null ? 'var(--text-muted)' : x >= 3 ? 'var(--success)' : x >= 1 ? 'var(--warning)' : 'var(--error)');

/** Banderas por código de país (el de `paises_lectura`). */
export const BANDERA = { AR: '🇦🇷', BO: '🇧🇴', CL: '🇨🇱', CO: '🇨🇴', CR: '🇨🇷', EC: '🇪🇨', ES: '🇪🇸', GT: '🇬🇹', HN: '🇭🇳', MX: '🇲🇽', PA: '🇵🇦',
    PE: '🇵🇪', PY: '🇵🇾', DO: '🇩🇴', SV: '🇸🇻', US: '🇺🇸', UY: '🇺🇾', VE: '🇻🇪', NI: '🇳🇮', CU: '🇨🇺', PR: '🇵🇷', BR: '🇧🇷', PT: '🇵🇹', IT: '🇮🇹' };

/** El funnel de una palabra (ADR-W501, del nombre de sus campañas): rótulo y color. */
export const FUNNEL = {
    lead_magnet: { rot: 'Lead magnet', color: 'var(--info)' },
    direct: { rot: 'Direct sale', color: 'var(--brand-secondary)' },
};
/** «Lead magnet · Gral», «Direct sale», … */
export const rotuloFunnel = (f) => [FUNNEL[f.funnel]?.rot, f.variante].filter(Boolean).join(' · ');

/** Lo que corre de una palabra en Meta: campañas, conjuntos y anuncios activos (de `anuncios_meta`). */
export const enMeta = (c) => {
    const lista = c.anuncios_meta || [];
    const activos = lista.filter((a) => a.activo);
    const unicos = (xs) => [...new Set(xs)];
    return {
        campanas: unicos(activos.map((a) => a.campana)),
        conjuntos: unicos(activos.map((a) => `${a.campana}␟${a.conjunto}`)).map((x) => x.split('␟')[1]),
        activos: activos.length,
        anuncios: c.anuncios || lista.length,
    };
};

/** El texto de un anuncio sin la copia repetida que a veces trae Meta (cuerpo + variantes iguales). */
export const sinRepetir = (texto) => {
    const lineas = (texto || '').trim().split('\n').map((l) => l.trimEnd());
    const m = Math.floor(lineas.length / 2);
    const a = lineas.slice(0, m).join('\n').trim();
    return m && a === lineas.slice(lineas.length - m).join('\n').trim() ? a : lineas.join('\n');
};
