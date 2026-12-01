import { salidas } from '../../editor/grafoFlujo';

// Seguimientos del bot en el lienzo (ADR-W313): un mensaje al que solo se llega por «si no contesta» es un
// seguimiento, no un paso. Se pliega en el pie «Si no contesta» de la caja de la que sale (como en el mockup): la
// caja guarda `seguimientos: [{nodo, minutos}]` (la cadena, en orden) y lo que salía del seguimiento sale de su
// pie, salvo que repita una salida de la caja. Solo cambia cómo se ve: el grafo guardado no se toca. Lógica pura.

/** Los ids de los mensajes a los que solo se entra por «si no contesta». */
function idsDeSeguimiento(grafo) {
    const entran = {};
    (grafo.conexiones || []).forEach((c) => { (entran[c.hacia] ||= []).push(c); });
    return new Set((grafo.nodos || [])
        .filter((n) => n.tipo === 'mensaje' && n.id !== grafo.inicio && entran[n.id]?.length && entran[n.id].every((c) => c.salida === 'sin_respuesta'))
        .map((n) => n.id));
}

/** El grafo que dibuja el lienzo, sin los seguimientos como cajas, y `alias` (seguimiento → caja que lo lleva). */
export function plegarSeguimientos(grafo) {
    const alias = {};
    if (!grafo) return { grafo, alias };
    const seg = idsDeSeguimiento(grafo);
    if (!seg.size) return { grafo, alias };
    const porId = Object.fromEntries((grafo.nodos || []).map((n) => [n.id, n]));
    const con = grafo.conexiones || [];
    const sale = (id) => con.filter((c) => c.desde === id);
    const nuevas = con.filter((c) => !seg.has(c.desde) && !seg.has(c.hacia));
    const vistas = new Set(nuevas.map((c) => `${c.desde}|${c.salida}|${c.hacia}`));
    const sumar = (c) => { const k = `${c.desde}|${c.salida}|${c.hacia}`; if (!vistas.has(k)) { vistas.add(k); nuevas.push(c); } };

    const nodos = (grafo.nodos || []).filter((n) => !seg.has(n.id)).map((n) => {
        let id = sale(n.id).find((c) => c.salida === 'sin_respuesta' && seg.has(c.hacia))?.hacia;
        if (!id) return n;
        const cadena = [];
        let previo = n;
        while (id && seg.has(id) && !cadena.some((s) => s.nodo.id === id)) {
            const s = porId[id];
            cadena.push({ nodo: s, minutos: previo.sin_respuesta?.minutos ?? null });
            alias[id] = n.id;
            previo = s;
            id = sale(s.id).find((c) => c.salida === 'sin_respuesta')?.hacia;
        }
        // Lo que sale de cada seguimiento: si ya sale igual de la caja, sobra; si no, sale del pie.
        const propias = new Set(sale(n.id).map((c) => `${c.salida}|${c.hacia}`));
        cadena.forEach(({ nodo: s }) => sale(s.id).forEach((c) => {
            if (seg.has(c.hacia) || propias.has(`${c.salida}|${c.hacia}`)) return;
            sumar({ ...c, desde: n.id, salida: 'sin_respuesta' });
        }));
        return { ...n, seguimientos: cadena };
    });
    return { grafo: { ...grafo, nodos, conexiones: nuevas }, alias };
}

/** Un «fin» no manda nada: no es caja. La salida que llevaba a él queda marcada en su caja (`fines`) como «sigue el
 *  setter», sin cable; igual que una salida suelta. Un «fin» con acciones o contenido se deja como caja. */
export function plegarFines(grafo) {
    const alias = {};
    if (!grafo) return { grafo, alias };
    const vacio = (n) => n.tipo === 'fin' && !(n.acciones || []).length && !(n.contenido || []).length && n.id !== grafo.inicio;
    const fin = new Set((grafo.nodos || []).filter(vacio).map((n) => n.id));
    const fines = {};
    (grafo.conexiones || []).forEach((c) => {
        if (!fin.has(c.hacia)) return;
        (fines[c.desde] ||= []).push(c.salida);
        alias[c.hacia] = c.desde;
    });
    // Una salida sin cable también termina el flujo (lo dice el motor): se marca igual.
    (grafo.nodos || []).forEach((n) => {
        if (fin.has(n.id)) return;
        salidas(n).filter((x) => x !== 'sin_respuesta' && !(grafo.conexiones || []).some((c) => c.desde === n.id && c.salida === x))
            .forEach((x) => { if (!(fines[n.id] || []).includes(x)) (fines[n.id] ||= []).push(x); });
    });
    const nodos = (grafo.nodos || []).filter((n) => !fin.has(n.id)).map((n) => (fines[n.id] ? { ...n, fines: fines[n.id] } : n));
    return { grafo: { ...grafo, nodos, conexiones: (grafo.conexiones || []).filter((c) => !fin.has(c.hacia) && !fin.has(c.desde)) }, alias };
}
