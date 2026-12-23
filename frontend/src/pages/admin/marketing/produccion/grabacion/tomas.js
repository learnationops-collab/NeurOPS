import { actualizar, docDe } from '../datos/store';
import { HUECO, bloquesDe, conHook, ctasDeTramo, piezasDe, tramosDe } from '../datos/modelo';

const marcasDelTexto = (t) => [...String(t || '').matchAll(HUECO)].map((m) => m[1].trim()).filter((k) => /^\d+$/.test(k));

/**
 * Las páginas del teleprompter, en el orden en que se graban: los hooks, y cada tramo del body seguido de sus CTA.
 * Un bloque con partes que cambian según el hook se graba una vez por hook (con su texto puesto).
 * Cada página: `{ key, parte, texto, nota, grabada, marcar() }`.
 */
export function tomasDe(c, piezas) {
    const hooks = piezasDe(piezas, c.id, 'hook');
    const bloques = bloquesDe(c);
    const hechos = new Set(c.bloquesGrabados || []);
    const vars = new Set(c.varsGrabadas || []);
    const out = [];
    hooks.forEach((h, i) => out.push({
        key: h.id, parte: `Hook ${i + 1}`, texto: h.texto || '', nota: h.acting || '', grabada: !!h.grabado,
        marcar: (v) => actualizar('piezas', h.id, { grabado: v }),
    }));
    tramosDe(c).forEach((t) => {
        for (let b = t.desde; b <= t.hasta && b < bloques.length; b++) {
            const nota = (c.bodyActing || [])[b] || '';
            const marcas = marcasDelTexto(bloques[b]);
            if (marcas.length && hooks.length > 1) {
                hooks.forEach((h, i) => {
                    const claves = marcas.map((k) => `${k}|${h.id}`);
                    out.push({
                        key: `b${b}:${h.id}`, parte: `Body ${b + 1} · hook ${i + 1}`, texto: conHook(bloques[b], h, hooks), nota,
                        grabada: claves.every((k) => vars.has(k)), marcar: (v) => marcarVariante(c.id, b, claves, v, hooks, marcas),
                    });
                });
            } else {
                out.push({
                    key: `b${b}`, parte: `Body ${b + 1}`, texto: conHook(bloques[b], hooks[0], hooks), nota, grabada: hechos.has(b),
                    marcar: (v) => marcarBloque(c.id, b, v),
                });
            }
        }
        ctasDeTramo(piezas, c.id, t.i).forEach((p, i) => out.push({
            key: p.id, parte: `CTA ${i + 1}${t.i ? ` · tramo ${t.i + 1}` : ''}`, texto: conHook(p.texto, hooks[0], hooks), nota: p.acting || '',
            grabada: !!p.grabado, marcar: (v) => actualizar('piezas', p.id, { grabado: v }),
        }));
    });
    return out;
}

function cerrarBody(c, hechos) {
    const total = bloquesDe(c).length;
    return { bloquesGrabados: [...hechos].sort((a, b) => a - b), bodyGrabado: total > 0 && hechos.size >= total };
}

export function marcarBloque(cid, b, v) {
    const c = docDe('creativos', cid);
    const hechos = new Set(c.bloquesGrabados || []);
    if (v) hechos.add(b); else hechos.delete(b);
    actualizar('creativos', cid, cerrarBody(c, hechos));
}

/** Una variante de un bloque (el de un hook): cuando están todas, el bloque cuenta como grabado. */
function marcarVariante(cid, b, claves, v, hooks, marcas) {
    const c = docDe('creativos', cid);
    const vars = new Set(c.varsGrabadas || []);
    claves.forEach((k) => (v ? vars.add(k) : vars.delete(k)));
    const hechos = new Set(c.bloquesGrabados || []);
    const completo = hooks.every((h) => marcas.every((k) => vars.has(`${k}|${h.id}`)));
    if (completo) hechos.add(b); else hechos.delete(b);
    actualizar('creativos', cid, { varsGrabadas: [...vars], ...cerrarBody(c, hechos) });
}

/** Cuánto se grabó: `{ hechas, total, pct }`. */
export function avanceDe(c, piezas) {
    const t = tomasDe(c, piezas);
    const hechas = t.filter((x) => x.grabada).length;
    return { hechas, total: t.length, pct: t.length ? Math.round((hechas / t.length) * 100) : 0 };
}
