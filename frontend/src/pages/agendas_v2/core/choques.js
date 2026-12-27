// Choques entre reglas de la segmentación y cómo se corrigen (ADR-W676). Dos reglas chocan si un mismo lead cumple las
// dos y mandan a lugares distintos: hoy gana la de arriba. Corregir es sacarle a una lo que ya toma la otra; cuando
// ninguna choca, el orden deja de importar.
//
// Cada regla se mira como una caja: por pregunta, las respuestas que acepta (sin la pregunta, cualquiera).

import { conOpciones } from './catalogos';
import { preguntasRuteo } from './formulario';
import { uid } from './util';

/** Tope de reglas de un formulario (el mismo que app/agendas_v2/nucleo/normalizar.py). */
export const MAX_REGLAS = 80;

/** A dónde manda una regla: la página, o la estrategia con su sesión. */
export const destinoDe = (r) => (r.url ? 'url:' + r.url : r.grupo + '|' + (r.evento || ''));

// {id de pregunta: [respuestas que puede elegir un lead que llega al ruteo]}
function dominioDe(fo) {
    const dom = {};
    preguntasRuteo(fo).forEach(q => {
        if (conOpciones(q.tipo)) dom[q.id] = (q.opciones || []).filter(o => o.texto.trim() && !o.descalifica).map(o => o.id);
    });
    return dom;
}

// La caja de una regla; null si nunca se cumple (sin condiciones completas o con algo que ya no existe).
function cajaDe(r, dom) {
    const conds = r.cond.filter(c => c.q && c.ops.length);
    if (!conds.length) return null;
    const caja = {};
    for (const c of conds) {
        if (!dom[c.q]) return null;
        caja[c.q] = (caja[c.q] || dom[c.q]).filter(o => c.ops.includes(o));
        if (!caja[c.q].length) return null;
    }
    return caja;
}

function cruce(a, b) {
    const x = { ...a };
    for (const q of Object.keys(b)) {
        x[q] = x[q] ? x[q].filter(o => b[q].includes(o)) : b[q];
        if (!x[q].length) return null;
    }
    return x;
}

// a sin lo que toma b, en partes. `sueltas`: las partes no se repiten entre sí (para contar); si no, cada parte cambia
// una sola pregunta de `a` (reglas más cortas; que se repitan no molesta: van al mismo lugar).
function resta(a, b, dom, sueltas = false) {
    if (!cruce(a, b)) return [a];
    const partes = [];
    let base = a;
    for (const q of Object.keys(b)) {
        const tiene = base[q] || dom[q], fuera = tiene.filter(o => !b[q].includes(o));
        if (fuera.length) partes.push({ ...base, [q]: fuera });
        if (sueltas) base = { ...base, [q]: tiene.filter(o => b[q].includes(o)) };
    }
    return partes;
}
const restaTodas = (caja, otras, dom, sueltas) => otras.reduce((ps, o) => ps.flatMap(p => resta(p, o, dom, sueltas)), [caja]);

const dentro = (a, b, dom) => Object.keys(b).every(q => (a[q] || dom[q]).every(o => b[q].includes(o)));
const sinRepetir = (ps, dom) => ps.filter((p, i) => !ps.some((x, j) => i !== j && dentro(p, x, dom) && (!dentro(x, p, dom) || j < i)));

/**
 * {choques: [{a, b, casos, difiere}], nunca: [i]}. a y b son posiciones en fo.reglas y a gana hoy (está arriba).
 * difiere: [{q, ops}], lo que tiene que responder un lead de b para que también lo tome a; vacío si a los toma a todos.
 * casos: combinaciones de respuestas en juego. nunca: las que no deciden nada porque las de arriba ya toman todo lo suyo.
 */
export function choquesDe(fo) {
    const dom = dominioDe(fo), reglas = (fo && fo.reglas) || [], cajas = reglas.map(r => cajaDe(r, dom));
    const usadas = [...new Set(cajas.flatMap(c => (c ? Object.keys(c) : [])))];
    const casosDe = (c) => usadas.reduce((n, q) => n * (c[q] || dom[q]).length, 1);
    const choques = [], nunca = [];
    cajas.forEach((cb, b) => {
        if (!cb) return;
        const arriba = cajas.slice(0, b).filter(Boolean);
        if (!restaTodas(cb, arriba, dom, true).length) nunca.push(b);
        cajas.slice(0, b).forEach((ca, a) => {
            if (!ca || destinoDe(reglas[a]) === destinoDe(reglas[b])) return;
            const x = cruce(cb, ca);
            // Solo lo que hoy decide a: si otra de más arriba ya toma esos casos, el choque es con esa.
            const vivos = x ? restaTodas(x, cajas.slice(0, a).filter(Boolean), dom, true) : [];
            if (!vivos.length) return;
            choques.push({
                a, b, casos: vivos.reduce((n, c) => n + casosDe(c), 0),
                difiere: Object.keys(x).filter(q => x[q].length < (cb[q] || dom[q]).length).map(q => ({ q, ops: x[q] })),
            });
        });
    });
    return { choques, nunca };
}

// La regla r reescrita para que tome solo `partes`. La primera conserva su id.
const reescribir = (r, partes) => partes.map((p, i) => {
    const x = { ...r, id: i ? uid('r') : r.id, cond: r.cond.map(c => (p[c.q] && c.ops.length ? { q: c.q, ops: c.ops.filter(o => p[c.q].includes(o)) } : { ...c })) };
    Object.keys(p).filter(q => !r.cond.some(c => c.q === q && c.ops.length)).forEach(q => x.cond.push({ q, ops: [...p[q]] }));
    return x;
});

/**
 * Las reglas con un choque corregido: a la que pierde (`pierde`) se le saca lo que ya toma la otra (`gana`).
 * Puede quedar partida en varias o, si no le queda nada, irse.
 */
export function corregirChoque(fo, gana, pierde) {
    const dom = dominioDe(fo), cg = cajaDe(fo.reglas[gana], dom), cp = cajaDe(fo.reglas[pierde], dom);
    if (!cg || !cp) return fo.reglas;
    return fo.reglas.flatMap((r, i) => (i === pierde ? reescribir(r, sinRepetir(resta(cp, cg, dom), dom)) : [r]));
}

/** Todas corregidas sin mover a nadie: cada lead sigue yendo a donde va hoy. */
export function corregirTodos(fo) {
    const dom = dominioDe(fo), cajas = fo.reglas.map(r => cajaDe(r, dom)), { choques, nunca } = choquesDe(fo);
    return fo.reglas.flatMap((r, b) => {
        const con = choques.filter(c => c.b === b).map(c => cajas[c.a]);
        if (!con.length) return [r];
        return nunca.includes(b) ? [] : reescribir(r, sinRepetir(restaTodas(cajas[b], con, dom), dom));
    });
}
