// Los porcentajes de una estrategia Distribuida, siempre sumando 100. Sin React, para poder probarlo.

import { pesoDe } from '../../core/asignacion';

/** Lleva una lista de números a enteros que suman `total`, en la misma proporción (todo en 0: partes iguales). */
export function ajustar(vs, total = 100) {
    if (!vs.length) return [];
    const s = vs.reduce((a, v) => a + v, 0), ex = vs.map(v => (s ? v / s : 1 / vs.length) * total), out = ex.map(Math.floor);
    let falta = total - out.reduce((a, v) => a + v, 0);
    ex.map((v, i) => [v - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => { if (falta > 0) { out[i]++; falta--; } });
    return out;
}
/** Lo que se ve: los pesos guardados (o partes iguales) llevados a 100, que es como reparte el servidor. */
export function porcentajes(g, ids) { return ajustar(ids.map(id => pesoDe(g, id, ids.length))); }
/** Uno pasa a valer `v` y los demás se reparten el resto como venían. */
export function fijarUno(ps, i, v) {
    if (ps.length < 2) return [100];
    v = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
    const resto = ajustar(ps.filter((_, j) => j !== i), 100 - v);
    return ps.map((_, j) => (j === i ? v : resto[j < i ? j : j - 1]));
}
/** Mueve la división entre i e i+1: lo que gana uno lo pierde el otro. Va de a 5. */
export function moverDivision(ps, i, delta) {
    const junto = ps[i] + ps[i + 1], v = Math.max(0, Math.min(junto, Math.round((ps[i] + delta) / 5) * 5));
    return ps.map((p, j) => (j === i ? v : j === i + 1 ? junto - v : p));
}
export const aPesos = (ids, ps) => Object.fromEntries(ids.map((id, i) => [id, ps[i]]));
/** Al sumar o quitar a alguien: el que entra lleva la parte pareja y el resto se acomoda. {} si nunca se tocaron. */
export function pesosTras(g, ids) {
    if (!Object.keys(g.pesos || {}).length) return {};
    const viejos = ids.filter(id => g.miembros.includes(id)), nuevos = ids.length - viejos.length;
    const parte = Math.round(100 / Math.max(1, ids.length)), ps = ajustar(viejos.map(id => pesoDe(g, id, g.miembros.length)), 100 - parte * nuevos);
    return aPesos(ids, ids.map(id => (viejos.includes(id) ? ps[viejos.indexOf(id)] : parte)));
}
