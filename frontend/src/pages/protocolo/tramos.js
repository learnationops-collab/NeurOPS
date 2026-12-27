// El período del protocolo: atajos (última semana, 30 días, 2 meses…) o un rango a mano. Se guarda como
// {k} o {k: 'rango', desde, hasta} (días ISO) y se lee como un tramo en milisegundos.
import { deIso, medianoche, sumarDias, textoTramo } from '../agendas_v2/secciones/stats/periodo';

export const ATAJOS = [['u7', 'Última semana'], ['u30', 'Últimos 30 días'], ['u60', 'Últimos 2 meses'], ['u180', 'Últimos 6 meses'], ['u365', 'Último año'], ['todo', 'Todo']];
const DIAS = { u7: 7, u30: 30, u60: 60, u180: 180, u365: 365 };
const esRango = (p) => p?.k === 'rango' && p.desde && p.hasta;

/** {desde, fin}: `fin` es exclusivo; null = sin límite. */
export function tramoDe(p) {
    if (esRango(p)) return { desde: deIso(p.desde), fin: sumarDias(deIso(p.hasta), 1) };
    const d = DIAS[p?.k];
    return d ? { desde: sumarDias(medianoche(Date.now()), -(d - 1)), fin: null } : { desde: null, fin: null };
}
export function textoDe(p) {
    if (esRango(p)) return textoTramo(deIso(p.desde), sumarDias(deIso(p.hasta), 1));
    return (ATAJOS.find(([k]) => k === p?.k) || ATAJOS[ATAJOS.length - 1])[1];
}
/** Los meses que hay que pedirle al servidor para cubrir el tramo: 12 alcanza casi siempre; 0 = desde siempre. */
export const mesesPara = (tramo) => (tramo.desde != null && tramo.desde >= sumarDias(medianoche(Date.now()), -365) ? 12 : 0);
