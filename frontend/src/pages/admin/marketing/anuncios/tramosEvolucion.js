/**
 * Las cuentas de «Evolución» (Mario, 31/12/2026, ADR-W720): los días del período juntados por semana, quincena o mes, y qué tan
 * juntas se mueven dos métricas. Los costos y el ROAS se calculan sobre la suma de cada tramo, nunca promediando días.
 */
import { diasDelRango } from './metricas';
import { num, usd, veces } from '../setting-analizar/cuentas';

// En el orden del recorrido: la causa va antes que el efecto, y la primera elegida son las barras.
export const METRICAS = [
    { k: 'gasto', rot: 'Inversión', f: usd, color: 'var(--cat-3)', suma: true },
    { k: 'leads', rot: 'Leads', f: num, color: 'var(--cat-5)', suma: true },
    { k: 'agendas', rot: 'Agendas', f: num, color: 'var(--cat-2)', suma: true },
    { k: 'ventas', rot: 'Ventas', f: num, color: 'var(--cat-1)', suma: true },
    { k: 'cash', rot: 'Cash', f: usd, color: 'var(--cat-6)', suma: true },
    { k: 'costo_agenda', rot: 'Costo por agenda', f: usd, color: 'var(--cat-4)' },
    { k: 'roas', rot: 'ROAS', f: veces, color: 'var(--text-on-surface)' },
];
export const GRANOS = [['dia', 'Día'], ['semana', 'Semana'], ['quincena', 'Quincena'], ['mes', 'Mes']];
export const NOMBRE_GRANO = { dia: ['día', 'días'], semana: ['semana', 'semanas'], quincena: ['quincena', 'quincenas'], mes: ['mes', 'meses'] };
export const MAXIMO = 3;

const CEROS = { gasto: 0, leads: 0, agendas: 0, ventas: 0, new_cash: 0, cash: 0 };
const p2 = (n) => String(n).padStart(2, '0');
const isoDe = (f) => `${f.getFullYear()}-${p2(f.getMonth() + 1)}-${p2(f.getDate())}`;
const fechaDe = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };

/** Un renglón por día del período con lo de la fuente: gasto de Meta, leads, agendas (por alta) y cobros. Sin los días que faltan. */
export const diasDeFuente = ({ embudos, fuente, leads }, desde, hasta, hoy = isoDe(new Date())) => {
    const gasto = (embudos || []).find((e) => e.embudo === fuente.key)?.dias || {};
    return diasDelRango(desde, hasta, CEROS).filter((x) => x.dia <= hoy).map((x) => {
        const c = fuente.cobros_dias?.[x.dia] || {};
        return { dia: x.dia, gasto: gasto[x.dia] || 0, leads: leads?.[x.dia] || 0, agendas: fuente.agendas_dias?.[x.dia] || 0,
            ventas: c.ventas || 0, new_cash: c.new_cash || 0, cash: c.cash || 0 };
    });
};

/** Dónde empieza y termina el tramo de un día: la semana va de lunes a domingo; la quincena, del 1 al 15 y del 16 al último. */
const tramoDe = (iso, grano) => {
    const f = fechaDe(iso);
    const [a, m, d] = [f.getFullYear(), f.getMonth(), f.getDate()];
    if (grano === 'semana') { const lunes = new Date(a, m, d - ((f.getDay() + 6) % 7)); return [lunes, new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6)]; }
    if (grano === 'quincena') return d <= 15 ? [new Date(a, m, 1), new Date(a, m, 15)] : [new Date(a, m, 16), new Date(a, m + 1, 0)];
    if (grano === 'mes') return [new Date(a, m, 1), new Date(a, m + 1, 0)];
    return [f, f];
};

const tasas = (t) => ({ ...t, costo_agenda: t.agendas && t.gasto ? t.gasto / t.agendas : null, roas: t.gasto ? t.new_cash / t.gasto : null });
/** Todo el período en un solo renglón. */
export const sumar = (dias) => tasas(dias.reduce((s, x) => Object.fromEntries(Object.keys(CEROS).map((k) => [k, s[k] + x[k]])), CEROS));

/** Los días juntados. `entero`: el tramo está completo en el período; los del borde pueden traer menos días. */
export const juntar = (dias, grano) => {
    const tramos = new Map();
    dias.forEach((x) => {
        const [ini, fin] = tramoDe(x.dia, grano).map(isoDe);
        const t = tramos.get(ini) || { ...CEROS, ini, fin, desde: x.dia };
        Object.keys(CEROS).forEach((k) => { t[k] += x[k]; });
        t.hasta = x.dia;
        tramos.set(ini, t);
    });
    return [...tramos.values()].map((t) => tasas({ ...t, entero: t.desde === t.ini && t.hasta === t.fin }));
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const corto = (iso) => `${Number(iso.slice(8))} ${MESES[Number(iso.slice(5, 7)) - 1]}`;
export const rotuloDe = (t, grano) => {
    if (t.desde === t.hasta) return corto(t.desde);
    if (grano === 'mes') return `${MESES[Number(t.ini.slice(5, 7)) - 1]} ${t.ini.slice(0, 4)}`;
    return t.desde.slice(0, 7) === t.hasta.slice(0, 7) ? `${Number(t.desde.slice(8))}–${corto(t.hasta)}` : `${corto(t.desde)} – ${corto(t.hasta)}`;
};

/** Correlación de Pearson, o null si una de las dos no varía. */
const correlacion = (pares) => {
    const media = (i) => pares.reduce((s, p) => s + p[i], 0) / pares.length;
    const [ma, mb] = [media(0), media(1)];
    const [ab, aa, bb] = pares.reduce(([x, y, z], [a, b]) => [x + (a - ma) * (b - mb), y + (a - ma) ** 2, z + (b - mb) ** 2], [0, 0, 0]);
    return aa && bb ? ab / Math.sqrt(aa * bb) : null;
};

const MINIMO = 4;
/** Qué tan juntas van dos métricas, en palabras. Solo compara tramos enteros; con pocos, no dice nada. */
export const lecturaJuntas = (tramos, [a, b], grano) => {
    const pares = tramos.filter((t) => t.entero && t[a.k] != null && t[b.k] != null).map((t) => [t[a.k], t[b.k]]);
    const [uno, varios] = NOMBRE_GRANO[grano];
    if (pares.length < MINIMO) return { fuerte: 'Faltan tramos para comparar.', resto: `Hay ${pares.length} ${pares.length === 1 ? `${uno} con dato` : `${varios} con dato`}: elegí un período más largo o mirá por ${grano === 'dia' ? 'semana' : 'día'}.` };
    const r = correlacion(pares);
    const [x, y] = [a.rot, b.rot].map((s) => (s === 'ROAS' ? s : s.toLowerCase()));
    if (r == null) return { fuerte: `No se puede comparar: ${x} o ${y} no cambia entre ${varios}.`, resto: '' };
    const base = `Sobre ${pares.length} ${varios}${pares.length < 8 ? ', son pocos: es una pista' : ''}. Que vayan juntas no prueba que una cause la otra.`;
    if (Math.abs(r) < 0.3) return { fuerte: `${a.rot} y ${y} no se mueven juntas.`, resto: base };
    const fuerza = Math.abs(r) >= 0.6 ? 'Casi siempre' : 'A veces';
    return { fuerte: `${fuerza}, cuando sube ${x}, ${r > 0 ? 'sube' : 'baja'} ${y}.`, resto: base };
};
