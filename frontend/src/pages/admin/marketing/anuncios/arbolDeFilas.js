import { agruparFilas, claveDeAnuncio, claveDeCampana, claveDeConjunto, ordenar } from './metricas';

/**
 * La tabla de Rendimiento como árbol (ADR-W457): campaña › conjunto › palabra clave, y cada rama se abre
 * en el lugar en vez de cambiar de nivel. Las cifras de campañas y conjuntos son las de `agruparFilas`
 * (con el gasto y lo atribuido repartidos por conjunto); las de cada palabra clave, las de toda ella.
 */

export const AGRUPAR = [
    { key: 'campanas', label: 'Por campaña' },
    { key: 'no', label: 'Sin agrupar' },
];

// Una palabra clave cuelga de su conjunto y de los conjuntos a los que Meta le reparte gasto o atribución.
const conjuntosDe = (f) => {
    const ids = new Set([claveDeConjunto(f.campana, f.conjunto)]);
    [...(f.gasto_por_grupo || []), ...(f.atribuido_por_grupo || [])].forEach(([c, j]) => ids.add(claveDeConjunto(c, j)));
    return [...ids];
};

/** Nodos `{ tipo, id, padre, fila, hijos, claves }`, ordenados por `orden` dentro de cada nivel. */
export const armarArbol = (filas, orden) => {
    // Ordena nodos por su fila, con el mismo criterio que la tabla plana.
    const ordenarNodos = (nodos) => {
        const lugar = new Map(ordenar(nodos.map((n) => n.fila), orden.clave, orden.dir).map((f, i) => [f, i]));
        return [...nodos].sort((a, b) => lugar.get(a.fila) - lugar.get(b.fila));
    };
    const palabras = new Map();
    filas.forEach((f) => {
        const ids = conjuntosDe(f);
        ids.forEach((id) => {
            if (!palabras.has(id)) palabras.set(id, []);
            palabras.get(id).push({ f, enVarios: ids.length > 1 ? ids.length : 0 });
        });
    });
    const conjuntos = new Map();
    agruparFilas(filas, 'conjuntos').forEach((g) => {
        const padre = `c:${claveDeCampana(g.campana)}`;
        const id = `j:${g.id}`;
        const hijos = ordenarNodos((palabras.get(g.id) || []).map(({ f, enVarios }) => ({
            tipo: 'anuncio', id: `${id}›${claveDeAnuncio(f)}`, padre: id, fila: f, clave: claveDeAnuncio(f),
            enVarios, hijos: [], claves: [claveDeAnuncio(f)],
        })));
        if (!conjuntos.has(padre)) conjuntos.set(padre, []);
        conjuntos.get(padre).push({ tipo: 'conjunto', id, padre, fila: g, hijos, claves: [...new Set(hijos.map((h) => h.clave))] });
    });
    return ordenarNodos(agruparFilas(filas, 'campanas').map((g) => {
        const id = `c:${g.id}`;
        const hijos = ordenarNodos(conjuntos.get(id) || []);
        return { tipo: 'campana', id, padre: null, fila: g, hijos, claves: [...new Set(hijos.flatMap((h) => h.claves))] };
    }));
};

/** Las filas que se ven: cada nodo con su profundidad, y los hijos solo si su rama está abierta. */
export const aplanar = (nodos, abierto, prof = 0, out = []) => {
    nodos.forEach((n) => {
        out.push({ nodo: n, prof });
        if (n.hijos.length && abierto(n)) aplanar(n.hijos, abierto, prof + 1, out);
    });
    return out;
};

/** Los ids de todas las ramas que se pueden abrir (campañas y conjuntos). */
export const ramasDe = (raices) => raices.flatMap((c) => [c.id, ...c.hijos.map((j) => j.id)]);

/** 'si', 'no' o 'parte': cuántas de `claves` están elegidas. */
export const estadoDe = (claves, elegidas) => {
    const n = claves.filter((k) => elegidas.has(k)).length;
    if (!n) return 'no';
    return n === claves.length ? 'si' : 'parte';
};
