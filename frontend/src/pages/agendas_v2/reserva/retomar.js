// Las respuestas del lead quedan en su navegador por un día: si se va o recarga, vuelve a donde estaba. Solo en el
// link público. Se borran al agendar o si no califica.

const VIGENCIA = 24 * 3600000;
const CAMPOS = ['idx', 'resp', 'pais', 'tz', 'tel', 'visto', 'guardados', 'tapados', 'siYaTiene', 'previas', 'usaPrevias', 'mas'];
const clave = (ctx) => 'thalamus-reserva-' + ctx.eventoId;
// Si el formulario cambió, lo guardado no vale.
const firma = (ctx) => JSON.stringify(ctx.preguntas.map(q => [q.id, q.tipo, q.opciones.map(o => o.id)]));

/** Lo guardado de este evento, para sumar al estado inicial, o null. */
export function leerGuardado(ctx) {
    try {
        const x = JSON.parse(localStorage.getItem(clave(ctx)) || 'null');
        if (!x || x.firma !== firma(ctx) || !(Date.now() - x.en < VIGENCIA) || !x.s || !x.s.idx || typeof x.s.resp !== 'object') return null;
        const s = { retomado: true };
        CAMPOS.forEach(c => { if (x.s[c] !== undefined) s[c] = x.s[c]; });
        if (ctx.tzFija) s.tz = ctx.tzFija;
        return { ...s, idx: Math.min(s.idx, ctx.preguntas.length) };
    } catch { return null; }
}

export function guardar(ctx, s) {
    try {
        const out = {};
        CAMPOS.forEach(c => { out[c] = s[c]; });
        localStorage.setItem(clave(ctx), JSON.stringify({ firma: firma(ctx), en: Date.now(), s: out }));
    } catch { /* sin almacenamiento no se guarda */ }
}

export function borrarGuardado(ctx) {
    try { localStorage.removeItem(clave(ctx)); } catch { /* nada que borrar */ }
}
