// Los períodos de las métricas, como en el Administrador de anuncios, y contra qué se comparan.
export const RANGOS = [['hoy', 'Hoy'], ['ayer', 'Ayer'], ['3d', 'Últimos 3 días'], ['7d', 'Últimos 7 días'], ['14d', 'Últimos 14 días'], ['28d', 'Últimos 28 días'],
    ['30d', 'Últimos 30 días'], ['estaSem', 'Esta semana'], ['semPasada', 'La semana pasada'], ['esteMes', 'Este mes'], ['mesPasado', 'El mes pasado'], ['max', 'Máximo']];
export const COMPARAR = [['no', 'Nada', ''], ['anterior', 'Período anterior', 'vs período anterior'], ['ayer', 'Ayer', 'vs ayer'], ['semPasada', 'Semana pasada', 'vs mismo día de la semana pasada'],
    ['sem', 'Prom. 7 días', 'vs promedio 7 días'], ['mes', 'Prom. 30 días', 'vs promedio 30 días']];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export const dia = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
export const haceDias = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return dia(x); };
export const diasEntre = (desde, hasta) => Math.round((Date.parse(`${hasta}T12:00:00`) - Date.parse(`${desde}T12:00:00`)) / 864e5) + 1;

/** Desde y hasta de un período rápido (la semana empieza el lunes); `null` en Máximo. */
export function fechasDe({ rango, desde, hasta }) {
    const n = { hoy: 1, '3d': 3, '7d': 7, '14d': 14, '28d': 28, '30d': 30 }[rango];
    if (n) return { desde: haceDias(n - 1), hasta: haceDias(0) };
    const hoy = new Date(); const lunes = (hoy.getDay() + 6) % 7; const [a, m] = [hoy.getFullYear(), hoy.getMonth()];
    if (rango === 'ayer') return { desde: haceDias(1), hasta: haceDias(1) };
    if (rango === 'estaSem') return { desde: haceDias(lunes), hasta: haceDias(0) };
    if (rango === 'semPasada') return { desde: haceDias(lunes + 7), hasta: haceDias(lunes + 1) };
    if (rango === 'esteMes') return { desde: dia(new Date(a, m, 1)), hasta: haceDias(0) };
    if (rango === 'mesPasado') return { desde: dia(new Date(a, m - 1, 1)), hasta: dia(new Date(a, m, 0)) };
    if (rango === 'custom' && desde && hasta) return { desde, hasta: hasta > haceDias(0) ? haceDias(0) : hasta };
    return null;
}
/** El período que se lee. Máximo va desde el primer anuncio, con el tope de 400 días que acepta Work. */
export function periodoDe(elegido, ads) {
    let p = fechasDe(elegido);
    if (!p) {
        const hoy = haceDias(0); const tope = haceDias(399);
        const primero = ads.map((a) => String(a.creado || '').slice(0, 10)).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort()[0] || hoy;
        p = { desde: primero < tope ? tope : primero, hasta: hoy, max: true };
    }
    return { ...p, dias: diasEntre(p.desde, p.hasta) };
}
/** La ventana contra la que se compara, o `null`. */
export function periodoAnterior(per, comp) {
    if (comp === 'anterior') {
        if (per.max) return null;
        const x = new Date(`${per.desde}T12:00:00`);
        x.setDate(x.getDate() - 1); const hasta = dia(x);
        x.setDate(x.getDate() - (per.dias - 1));
        return { desde: dia(x), hasta, dias: per.dias };
    }
    const v = { ayer: [1, 1], semPasada: [7, 7], sem: [7, 1], mes: [30, 1] }[comp];
    return v ? { desde: haceDias(v[0]), hasta: haceDias(v[1]), dias: v[0] - v[1] + 1 } : null;
}

const corta = (f, conAnio) => { const p = f.split('-'); return `${+p[2]} ${MESES[+p[1] - 1]}${conAnio ? ` ${p[0]}` : ''}`; };
export function textoDe(desde, hasta) {
    const anio = String(new Date().getFullYear()); const otro = desde.slice(0, 4) !== anio || hasta.slice(0, 4) !== anio;
    return desde === hasta ? corta(desde, otro) : `${corta(desde, otro && desde.slice(0, 4) !== hasta.slice(0, 4))} – ${corta(hasta, otro)}`;
}
export const rotuloDe = (e) => (e.rango === 'custom' && e.desde ? textoDe(e.desde, e.hasta) : RANGOS.find(([id]) => id === e.rango)?.[1] || 'Máximo');
