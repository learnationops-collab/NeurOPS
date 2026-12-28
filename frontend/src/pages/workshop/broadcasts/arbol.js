// El mapa de un flujo (ADR-W688): de qué salida cuelga cada mensaje y a quién le llega por eso. Una salida es «sig» (sigue
// a los mismos), «no» (los que no respondieron) o el id de un botón de respuesta (los que lo tocaron). El servidor hace la
// misma cuenta al guardar (`app/whatsapp/flujo_arbol.py`): si cambia una, cambia la otra.
export const SIG = 'sig';
export const NO = 'no';

export const respuestas = (p) => p.bt.filter((b) => b.tipo === 'resp');
export const cuelga = (pasos, id, b) => pasos.find((q) => q.de?.p === id && q.de.b === b);
export const raiz = (pasos) => pasos.find((p) => !p.de);
export const nuevoId = (letra = 'p') => `${letra}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Un mensaje y todos los que vienen después de él. */
export function rama(pasos, id, junto = new Set()) {
    junto.add(id);
    pasos.forEach((q) => { if (q.de?.p === id && !junto.has(q.id)) rama(pasos, q.id, junto); });
    return junto;
}

function limpiar(pasos) {
    pasos.forEach((p) => {
        if (!p.de) return;
        const padre = pasos.find((q) => q.id === p.de.p);
        if (!padre || padre === p) p.de = null;
        else if (![SIG, NO].includes(p.de.b) ? !respuestas(padre).some((b) => b.id === p.de.b) : p.de.b === NO && !respuestas(padre).length) p.de = { p: padre.id, b: SIG };
    });
}

/** Una salida lleva a un solo mensaje y hay un solo primero: lo que sobra va al final de esa cadena. */
function unaPorSalida(pasos) {
    const toma = {};
    const cola = (p) => { let q = p; while (toma[`${q.id}|${SIG}`] && toma[`${q.id}|${SIG}`] !== q) q = toma[`${q.id}|${SIG}`]; return q; };
    pasos.forEach((p) => {
        const clave = p.de ? `${p.de.p}|${p.de.b}` : 'ini';
        if (!toma[clave]) { toma[clave] = p; return; }
        const ultimo = cola(toma[clave]);
        if (ultimo === p) return;
        p.de = { p: ultimo.id, b: SIG };
        toma[`${ultimo.id}|${SIG}`] = p;
    });
    if (!toma.ini && pasos.length) { pasos[0].de = null; return pasos[0]; }
    return toma.ini;
}

/** Deja el mapa sin sueltos ni vueltas, y en cada paso a quién le llega (`a`, `av`). Uno `fijo` conserva lo suyo. */
export function normalizar(pasos) {
    limpiar(pasos);
    const primero = unaPorSalida(pasos);
    const vistos = new Set();
    const bajar = (desde, a0, av0) => {
        let [p, a, av] = [desde, a0, av0];
        while (p && !vistos.has(p.id)) {
            vistos.add(p.id);
            if (p.fijo) [a, av] = [p.a || 'todos', p.av || ''];
            [p.a, p.av] = [a, av];
            const este = p;
            respuestas(este).forEach((b) => bajar(cuelga(pasos, este.id, b.id), 'tocaron', b.t || ''));
            bajar(cuelga(pasos, este.id, NO), 'no', '');
            p = cuelga(pasos, este.id, SIG);
        }
    };
    bajar(primero, 'todos', '');
    pasos.forEach((p) => {
        if (vistos.has(p.id)) return;
        let ultimo = primero;
        for (let x = cuelga(pasos, ultimo.id, SIG); x && vistos.has(x.id) && x !== ultimo; x = cuelga(pasos, ultimo.id, SIG)) ultimo = x;
        p.de = { p: ultimo.id, b: SIG };
        bajar(p, ultimo.a, ultimo.av);
    });
    return pasos;
}

/** Cuelga `p` de esa salida; el que estaba ahí pasa a seguirlo. */
export function meter(pasos, p, sal) {
    const estaba = sal ? cuelga(pasos, sal.p, sal.b) : raiz(pasos);
    p.de = sal ? { ...sal } : null;
    if (estaba && estaba !== p) estaba.de = { p: p.id, b: SIG };
    pasos.push(p);
}

/** Lo quita; los que colgaban de él pasan a donde colgaba él, primero el que lo seguía. */
export function sacar(pasos, id) {
    const de = pasos.find((p) => p.id === id)?.de;
    const hijos = pasos.filter((p) => p.de?.p === id).sort((a, b) => (b.de.b === SIG) - (a.de.b === SIG));
    hijos.forEach((h) => { h.de = de ? { ...de } : null; });
    return [...pasos.filter((p) => p.id !== id && !hijos.includes(p)), ...hijos];
}

/** Lleva un mensaje, con lo que lo sigue, a otra salida. */
export function mudar(pasos, id, sal) {
    const p = pasos.find((x) => x.id === id);
    const estaba = pasos.find((x) => x.id !== id && x.de?.p === sal.p && x.de.b === sal.b);
    if (estaba) estaba.de = { p: [...rama(pasos, id)].pop(), b: SIG };
    p.de = { ...sal };
    p.fijo = false;
    p.xy = null;
}
