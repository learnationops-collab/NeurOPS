// El período del protocolo: atajos (mes actual, mes pasado, 30 días…) o un rango a mano. Se guarda como
// {k} o {k: 'rango', desde, hasta} (días ISO) y se lee como un tramo en milisegundos.
import { deIso, medianoche, sumarDias, textoTramo } from '../agendas_v2/secciones/stats/periodo';

const ATAJOS = [['mes', 'Mes actual'], ['mesAnt', 'Mes pasado'], ['u15', 'Últimos 15 días'], ['u30', 'Últimos 30 días'], ['u90', 'Últimos 90 días'], ['todo', 'Todo']];
const DIAS = { u15: 15, u30: 30, u90: 90 };
/** Los atajos que ofrece una lista. `dias`: llega hasta ahí para atrás, así que «Todo» son esos días. */
export const atajosDe = (dias = null) => (dias ? ATAJOS.filter(([k]) => !(DIAS[k] >= dias)).map(([k, n]) => [k, k === 'todo' ? `Últimos ${dias} días` : n]) : ATAJOS);
/** El primer día que se puede elegir, en milisegundos; null = cualquiera. */
export const primerDia = (dias) => (dias ? sumarDias(medianoche(Date.now()), -dias) : null);
const mes = (n) => { const h = new Date(); return new Date(h.getFullYear(), h.getMonth() + n, 1).getTime(); };
const esRango = (p) => p?.k === 'rango' && p.desde && p.hasta;

/** {desde, fin}: `fin` es exclusivo; null = sin límite. */
export function tramoDe(p) {
    if (esRango(p)) return { desde: deIso(p.desde), fin: sumarDias(deIso(p.hasta), 1) };
    if (p?.k === 'mes') return { desde: mes(0), fin: null };
    if (p?.k === 'mesAnt') return { desde: mes(-1), fin: mes(0) };
    const d = DIAS[p?.k];
    return d ? { desde: sumarDias(medianoche(Date.now()), -(d - 1)), fin: null } : { desde: null, fin: null };
}
export function textoDe(p, dias = null) {
    if (esRango(p)) return textoTramo(deIso(p.desde), sumarDias(deIso(p.hasta), 1));
    const atajos = atajosDe(dias);
    return (atajos.find(([k]) => k === p?.k) || atajos[atajos.length - 1])[1];
}
