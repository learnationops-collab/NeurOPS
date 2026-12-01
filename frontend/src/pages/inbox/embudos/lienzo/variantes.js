// Variantes del lienzo (ADR-W313): cajas casi iguales que salen del mismo paso se ven como una sola caja con
// pestañas, como en el mockup. Dos casos:
//   · una condición cuyas dos salidas llevan a cajas parecidas («Saludo según setter» → el saludo de Paula y el del
//     resto): la condición desaparece y queda una caja con una pestaña por rama;
//   · un paso con varias salidas que llevan a cajas parecidas (un botón por síntoma → una clase por síntoma): queda
//     el paso y una caja con una pestaña por botón.
// «Parecidas» = mismo tipo y mismas salidas (por rótulo), y nadie más entra a ellas. Solo cambia cómo se ve: el
// grafo guardado no se toca. Lógica pura.
import { rotuloSalida, salidas } from '../../editor/grafoFlujo';

const firma = (n) => `${n.tipo}|${salidas(n).map((s) => rotuloSalida(n, s)).join('·')}`;

function rotuloRama(padre, salida) {
    if (padre.tipo !== 'condicion') return rotuloSalida(padre, salida);
    const [r] = padre.reglas || [];
    const valor = (padre.reglas || []).length === 1 && r?.valor ? String(r.valor) : null;
    if (salida === 'si') return valor || 'Sí';
    return valor ? 'Resto' : 'No';
}

/** Mapa salida-de-la-variante → salida-de-la-caja (la de la primera variante), por rótulo y, si no, por orden. */
function mapaSalidas(base, otra) {
    const sb = salidas(base), so = salidas(otra);
    return Object.fromEntries(so.map((s, i) => {
        const igual = sb.find((x) => rotuloSalida(base, x) === rotuloSalida(otra, s));
        return [s, igual || sb[i] || s];
    }));
}

function unaPasada(grafo, alias) {
    const nodos = grafo.nodos || [];
    const porId = Object.fromEntries(nodos.map((n) => [n.id, n]));
    const con = grafo.conexiones || [];
    const entran = {};
    con.forEach((c) => { (entran[c.hacia] ||= new Set()).add(c.desde); });
    for (const padre of nodos) {
        const sale = con.filter((c) => c.desde === padre.id && c.salida !== 'sin_respuesta');
        const hijos = [...new Set(sale.map((c) => c.hacia))].map((id) => porId[id]).filter(Boolean);
        if (hijos.length < 2 || hijos.some((h) => h.variantes || h.id === padre.id)) continue;
        if (new Set(hijos.map(firma)).size !== 1) continue;
        if (hijos.some((h) => entran[h.id]?.size !== 1)) continue;
        const condicion = padre.tipo === 'condicion' && sale.length === 2 && hijos.length === 2;
        const [base] = hijos;
        const variantes = hijos.map((h) => ({
            nodo: h,
            rotulo: sale.filter((c) => c.hacia === h.id).map((c) => rotuloRama(padre, c.salida)).join(' · '),
            salidas: mapaSalidas(base, h),
        }));
        const caja = { ...base, nombre: base.nombre, variantes, condicion: condicion ? padre : null };
        const fuera = new Set(hijos.map((h) => h.id));
        if (condicion) fuera.add(padre.id);
        fuera.forEach((id) => { alias[id] = base.id; });
        // Lo que salía de cada variante sale ahora de la caja, por la salida equivalente; sin repetir.
        const vistas = new Set();
        const nuevas = [];
        con.forEach((c) => {
            let { desde, salida, hacia } = c;
            if (fuera.has(desde) && desde !== padre.id) {
                salida = variantes.find((v) => v.nodo.id === desde).salidas[salida] || salida;
                desde = base.id;
            }
            if (condicion && desde === padre.id) return;
            if (fuera.has(hacia)) hacia = base.id;
            const k = `${desde}|${salida}|${hacia}`;
            if (!vistas.has(k)) { vistas.add(k); nuevas.push({ ...c, desde, salida, hacia }); }
        });
        const quedan = nodos.filter((n) => !fuera.has(n.id) || n.id === base.id).map((n) => (n.id === base.id ? caja : n));
        const inicio = condicion && grafo.inicio === padre.id ? base.id : grafo.inicio;
        return { ...grafo, inicio, nodos: quedan, conexiones: nuevas };
    }
    return null;
}

/** El grafo que dibuja el lienzo y `alias` (id de un nodo que quedó dentro de otra caja → id de esa caja). */
export function agruparVariantes(grafo) {
    const alias = {};
    if (!grafo) return { grafo, alias };
    let g = grafo;
    for (let i = 0; i < 50; i += 1) {
        const siguiente = unaPasada(g, alias);
        if (!siguiente) break;
        g = siguiente;
    }
    // Un alias puede apuntar a una caja que después quedó dentro de otra.
    Object.keys(alias).forEach((k) => { let v = alias[k]; while (alias[v] && alias[v] !== v) v = alias[v]; alias[k] = v; });
    return { grafo: g, alias };
}
