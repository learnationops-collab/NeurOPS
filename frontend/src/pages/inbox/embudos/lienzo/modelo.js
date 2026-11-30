// El modelo del lienzo por macroetapas (ADR-W299): de los datos que ya existen (embudo con sus grupos, la Guía en
// borrador y el flujo del bot elegido) a columnas, cajas y cables. Lógica pura: la pantalla solo dibuja.
//   · columnas: una por etapa; la etapa donde arranca el bot se abre en sub-columnas (el disparador y cada nivel del
//     grafo, contado desde el inicio).
//   · cajas: 'disp' (el disparador), 'n:<nodo>' (un paso del bot) y 'f:<fase>' (lo que manda el setter en esa etapa).
//   · cables: [desde, salida, hacia, tipo] con tipo 'eje' (el camino principal), 'rama' u 'sin' (si no contesta).
import { salidas } from '../../editor/grafoFlujo';
import { SALIDAS } from '../useEmbudos';

const PREFERIDAS = ['siguiente', 'respuesta', 'si'];

/** Nivel de cada nodo (camino más corto desde el inicio) y el orden en que se descubrió. */
function niveles(grafo) {
    const nivel = {}, orden = [];
    const hijos = {};
    (grafo.conexiones || []).forEach((c) => { (hijos[c.desde] ||= []).push(c.hacia); });
    const cola = grafo.inicio ? [grafo.inicio] : [];
    if (grafo.inicio) nivel[grafo.inicio] = 0;
    while (cola.length) {
        const id = cola.shift();
        orden.push(id);
        (hijos[id] || []).forEach((h) => { if (nivel[h] == null) { nivel[h] = nivel[id] + 1; cola.push(h); } });
    }
    // Lo que no se alcanza desde el inicio queda al final, en una columna aparte.
    const max = Math.max(0, ...Object.values(nivel));
    (grafo.nodos || []).forEach((n) => { if (nivel[n.id] == null) { nivel[n.id] = max + 1; orden.push(n.id); } });
    return { nivel, orden };
}

/** El camino principal: desde el inicio, la salida preferida de cada paso (siguiente, respuesta, sí o el primer botón). */
function caminoPrincipal(grafo) {
    const porId = Object.fromEntries((grafo.nodos || []).map((n) => [n.id, n]));
    const de = (id, s) => (grafo.conexiones || []).find((c) => c.desde === id && c.salida === s)?.hacia;
    const camino = [], aristas = new Set();
    let id = grafo.inicio;
    while (id && porId[id] && !camino.includes(id)) {
        camino.push(id);
        const lista = salidas(porId[id]).filter((s) => s !== 'sin_respuesta');
        const s = PREFERIDAS.find((p) => lista.includes(p) && de(id, p)) || lista.find((x) => de(id, x));
        if (!s) break;
        aristas.add(`${id}|${s}`);
        id = de(id, s);
    }
    return { camino, aristas };
}

/** Las etapas con lo que el setter tiene cargado (pasos y seguimientos) más las salidas que tengan algo. */
export function armarModelo({ embudo, etapas, flujo, faseBot }) {
    const columnas = [], cajas = [], cables = [];
    const grafo = flujo?.grafo;
    const ids = embudo.fases.map((f) => f.id);
    const nombre = Object.fromEntries([...embudo.fases, ...SALIDAS].map((f) => [f.id, f.nombre]));
    const tramo = Object.fromEntries(embudo.fases.map((f) => [f.id, f.tramo]));
    const grupoDe = {};
    (embudo.grupos || []).forEach((g) => g.fases.forEach((f) => { grupoDe[f] = g.id; }));
    let terminal = null;

    const sumarFase = (fase, grupo, sub = false) => {
        const col = columnas.length;
        columnas.push({ key: fase, fase, grupo, titulo: nombre[fase], tramo: tramo[fase] || 'salida', sub });
        cajas.push({ id: `f:${fase}`, tipo: 'setter', col, fila: 0, fase, etapa: etapas[fase] || { pasos: [], seguimientos: [] } });
        return col;
    };

    ids.forEach((fase, i) => {
        const grupo = grupoDe[fase];
        if (grafo && fase === faseBot) {
            const { nivel, orden } = niveles(grafo);
            const { camino, aristas } = caminoPrincipal(grafo);
            const base = columnas.length;
            const maxNivel = Math.max(0, ...Object.values(nivel));
            columnas.push({ key: `${fase}:disp`, fase, grupo, titulo: nombre[fase], tramo: tramo[fase], sub: false, bot: true });
            for (let k = 0; k <= maxNivel; k += 1) columnas.push({ key: `${fase}:${k}`, fase, grupo, titulo: nombre[fase], tramo: tramo[fase], sub: true, bot: true });
            cajas.push({ id: 'disp', tipo: 'disparador', col: base, fila: 0 });
            const filaEn = {};
            const ordenados = [...camino, ...orden.filter((id) => !camino.includes(id))];
            (grafo.nodos || []).slice().sort((a, b) => ordenados.indexOf(a.id) - ordenados.indexOf(b.id)).forEach((n) => {
                const col = base + 1 + nivel[n.id];
                filaEn[col] = (filaEn[col] ?? -1) + 1;
                cajas.push({ id: `n:${n.id}`, tipo: 'bot', col, fila: camino.includes(n.id) ? 0 : Math.max(1, filaEn[col]), nodo: n });
            });
            if (grafo.inicio) cables.push(['disp', 'arranca', `n:${grafo.inicio}`, 'eje']);
            (grafo.conexiones || []).forEach((c) => {
                const tipo = aristas.has(`${c.desde}|${c.salida}`) ? 'eje' : c.salida === 'sin_respuesta' ? 'sin' : 'rama';
                cables.push([`n:${c.desde}`, c.salida, `n:${c.hacia}`, tipo]);
            });
            terminal = camino.length ? [`n:${camino[camino.length - 1]}`, '_fin'] : null;
            // Lo que manda el setter en la etapa del bot (si el bot no salió) va en su propia sub-columna.
            if ((etapas[fase]?.pasos || []).length) sumarFase(fase, grupo, true);
        } else {
            sumarFase(fase, grupo);
            if (terminal) { cables.push([...terminal, `f:${fase}`, 'eje']); terminal = null; }
            const siguiente = ids[i + 1];
            if (siguiente && siguiente !== faseBot) cables.push([`f:${fase}`, 'sig', `f:${siguiente}`, 'eje']);
        }
    });
    // Las salidas del embudo (No lead, In-abrible) en una columna aparte, solo si tienen pasos.
    const conPasos = SALIDAS.filter((s) => (etapas[s.id]?.pasos || []).length);
    if (conPasos.length) {
        const col = columnas.length;
        columnas.push({ key: 'salidas', fase: null, grupo: '_salidas', titulo: 'Salidas', tramo: 'salida', sub: false });
        conPasos.forEach((s, i) => cajas.push({ id: `f:${s.id}`, tipo: 'setter', col, fila: i, fase: s.id, salida: true, etapa: etapas[s.id] }));
    }
    return { columnas, cajas, cables, nombre };
}

/** Las macroetapas visibles: todas o la elegida (con las salidas solo en «todo»). */
export function columnasVisibles(columnas, grupoVer) {
    return columnas.map((c, i) => ({ ...c, i })).filter((c) => !grupoVer || c.grupo === grupoVer);
}

// Qué resalta cada opción de «Resaltar».
export const RESALTAR = {
    bot: { label: 'Lo manda el bot', es: (c) => c.tipo === 'bot' || c.tipo === 'disparador' },
    setter: { label: 'Lo manda el setter', es: (c) => c.tipo === 'setter' },
    seg: { label: 'Con seguimiento', es: (c) => (c.tipo === 'setter' && (c.etapa?.seguimientos || []).length > 0) || !!c.nodo?.sin_respuesta },
};
