// Asignación: qué horarios ve el lead y a qué closer va cada uno.
// Orden: respuestas → regla → prioridad → estrategia de la prioridad → closer por horario.

import { TZ_DEF } from './catalogos';
import { buscar, closers, esCloser, esTriage, horasSemana, ord, sesionDe } from './datos';
import { GENERICA, agendaOpt, slotsPersona } from './disponibilidad';
import { calificar, grupoPorReglas } from './formulario';

const DIA = 86400000;
// "Llenar en orden": un closer está lleno cuando no le queda ningún horario libre en esta ventana.
// Mientras tenga lugar en los próximos 7 días, el lead ve solo su agenda.
export const VENTANA_LLENAR_DIAS = 7;

export function miembrosValidos(d, g) {
    // El triage atiende las llamadas del grupo donde lo ponen (esTriage), aunque su rol no sea de closer.
    return g ? g.miembros.map(id => buscar(d, 'personas', id)).filter(p => p && (esCloser(d, p) || esTriage(d, p)) && horasSemana(p) > 0) : [];
}

// El porcentaje de un closer en una estrategia Distribuida; sin cargar, parte pareja.
export function pesoDe(g, pid, n) {
    const pesos = (g && g.pesos) || {};
    return pid in pesos ? pesos[pid] : 100 / n;
}

function porEstrategia(estrategia, miembros, slotsDe, { ahora, cargaDe }, g = null) {
    if (estrategia === 'llenar') {
        const limite = ahora + VENTANA_LLENAR_DIAS * DIA;
        let elegido = null, idx = -1;
        for (let i = 0; i < miembros.length; i++) {
            const s = slotsDe(miembros[i]);
            if (s.some(t => t < limite)) { elegido = miembros[i]; idx = i; break; }
            if (!elegido && s.length) { elegido = miembros[i]; idx = i; }
        }
        if (!elegido) return { slots: [], regla: '' };
        return {
            slots: slotsDe(elegido).map(t => ({ t, p: elegido.id })),
            regla: elegido.nombre + (idx ? ' (los anteriores están llenos)' : ' hasta llenarse'),
        };
    }
    const mapa = new Map();
    if (estrategia === 'horario') {
        // Máxima disponibilidad: el lead ve todos los horarios del grupo; cada uno va al primero de la
        // lista que esté libre.
        miembros.forEach(p => slotsDe(p).forEach(t => { if (!mapa.has(t)) mapa.set(t, p.id); }));
    } else {
        // Distribuida: cada horario va a quien está más lejos de su porcentaje (agendas por delante
        // / porcentaje); con 0% solo recibe si nadie más está libre. A igual, a quien tiene más lugar
        // libre; después, el orden de la lista. Sin porcentajes es parejo.
        const carga = {}, libres = {}, pos = {}, w = {};
        miembros.forEach((p, i) => { carga[p.id] = cargaDe(p.id); libres[p.id] = slotsDe(p).length; pos[p.id] = i; w[p.id] = pesoDe(g, p.id, miembros.length); });
        const mejor = (a, b) => {
            const za = w[a] <= 0, zb = w[b] <= 0;
            if (za !== zb) return za ? 1 : -1;
            return (za ? carga[a] - carga[b] : carga[a] * w[b] - carga[b] * w[a]) || libres[b] - libres[a] || pos[a] - pos[b];
        };
        miembros.forEach(p => slotsDe(p).forEach(t => { const x = mapa.get(t); if (!x || mejor(p.id, x) < 0) mapa.set(t, p.id); }));
    }
    const slots = [...mapa.keys()].sort((a, b) => a - b).map(t => ({ t, p: mapa.get(t) }));
    const nombres = miembros.map(p => p.nombre);
    return { slots, regla: estrategia === 'horario' ? 'Máxima disponibilidad: ' + nombres.join(' → ') : 'Distribuida entre ' + miembros.length };
}

// Mínimo diario (Santi, 14/11/2026): g.minimo = {ps, n}. Los días en que uno de esos closers tiene menos de n
// agendas, sus horarios se suman a los de la estrategia (a igual hora, gana él; entre dos del mínimo, el primero
// de la lista) y se agendan con el evento que abrió el lead. Espejo de con_minimo (ADR-W198).
export function conMinimo(d, g, x, slotsBase, enDia, conBase) {
    const m = g.minimo || {}, n = m.n || 0;
    if (n <= 0) return x;
    const mapa = new Map(x.slots.map(s => [s.t, s])), tomados = new Set(), nombres = [];
    for (const pid of m.ps || []) {
        const p = buscar(d, 'personas', pid);
        if (!p || !(esCloser(d, p) || esTriage(d, p)) || horasSemana(p) <= 0) continue;
        const tz = p.tz || TZ_DEF;
        const suyos = slotsBase(p).filter(t => !tomados.has(t) && enDia(p.id, t, tz) < n);
        if (!suyos.length) continue;
        nombres.push(p.nombre);
        suyos.forEach(t => { mapa.set(t, { t, p: p.id, ...(conBase ? { base: true } : {}) }); tomados.add(t); });
    }
    if (!nombres.length) return x;
    const regla = (x.regla ? x.regla + ' + ' : '') + nombres.join(' y ') + ' hasta ' + n + ' por día';
    return { slots: [...mapa.keys()].sort((a, b) => a - b).map(t => mapa.get(t)), regla };
}

// Las personas de respaldo de la estrategia que pueden recibir: atienden llamadas y tienen horario.
export function deRespaldo(d, g) {
    return ((g && g.respaldo && g.respaldo.ps) || []).map(id => buscar(d, 'personas', id))
        .filter(p => p && (esCloser(d, p) || esTriage(d, p)) && horasSemana(p) > 0);
}

// «Si ningún horario le sirve» (ADR-W370): g.respaldo = {ps}. Sus horarios que no ofrece la estrategia se suman
// recién con `mas` (el lead tocó «Ningún horario me sirve») o si la estrategia no tiene ninguno; van con `extra`.
// Guardados, `hayMas` le dice a la página que muestre el link. Espejo de con_respaldo.
export function conRespaldo(d, g, x, slotsDe, mas) {
    const ps = deRespaldo(d, g);
    if (!ps.length) return x;
    const mapa = new Map(x.slots.map(s => [s.t, s])), extra = new Map(), nombres = [];
    for (const p of ps) {
        const suyos = slotsDe(p).filter(t => !mapa.has(t) && !extra.has(t));
        if (!suyos.length) continue;
        nombres.push(p.nombre);
        suyos.forEach(t => extra.set(t, { t, p: p.id, extra: true }));
    }
    if (!extra.size) return x;
    if (!mas && x.slots.length) return { ...x, hayMas: true };
    extra.forEach((s, t) => mapa.set(t, s));
    const regla = (x.regla ? x.regla + ' + ' : '') + nombres.join(' y ') + ' (ningún horario le sirve)';
    return { slots: [...mapa.keys()].sort((a, b) => a - b).map(t => mapa.get(t)), regla };
}

// Si en los días del evento no queda ningún horario, se suma un día por vez hasta encontrar uno: el lead
// nunca se queda sin agendar porque la ventana se llenó. Tope de días agregados.
export const DIAS_EXTRA_MAX = 14;
// Como asignar(), con la ventana «N días» exacta: se ofrecen solo esos días aunque tengan pocos horarios
// (ADR-W148). Si el grupo del lead no tiene ningún horario en ellos, se abre un día más (y otro, hasta
// DIAS_EXTRA_MAX) antes de pasar a otro grupo; recién si no hay nada en todos esos días, desborda (y si
// tampoco hay nadie, sigue abriendo días). `diasExtra` dice cuántos se abrieron.
// Un evento de persona fija no desborda: su ventana es la que eligió esa persona, sin días extra (ADR-W147).
export function asignacion(ctx, d, opts = {}) {
    const ag = ctx.ag;
    if (!ag || !ag.reservas || ag.reservas.modo !== 'dias' || ctx.persona) return asignar(ctx, d, opts);
    const n = ag.reservas.n || 0;
    const con = (extra, mas = {}) => {
        const r = asignar(extra ? { ...ctx, ag: { ...ag, reservas: { ...ag.reservas, n: n + extra } } } : ctx, d, { ...opts, ...mas });
        return extra ? { ...r, diasExtra: extra } : r;
    };
    // Quien está de respaldo no tiene nada libre en esos días: se le abre un día más (y otro), como al grupo
    // (ADR-W671). Así «Ningún horario me sirve» llega a esa persona aunque la ventana sea corta.
    const conDiasDeRespaldo = (r, extra, mas = {}) => {
        const sumo = (x) => x.hayMas || x.slots.some(s => s.extra);
        if (!r.slots.length || sumo(r) || !deRespaldo(d, r.grupo).length) return r;
        for (let dias = extra + 1; dias <= DIAS_EXTRA_MAX; dias++) {
            const x = con(extra, { ...mas, diasRespaldo: dias - extra });
            if (sumo(x)) return x;
        }
        return r;
    };
    for (let extra = 0; extra <= DIAS_EXTRA_MAX; extra++) {
        const r = con(extra, { sinDesborde: true });
        if (r.url || r.no || r.slots.length) return conDiasDeRespaldo(r, extra, { sinDesborde: true });
    }
    let primero = null;
    for (let extra = 0; extra <= DIAS_EXTRA_MAX; extra++) {
        const r = con(extra);
        if (r.slots.length) return conDiasDeRespaldo(r, extra);
        primero = primero || r;
    }
    return primero;
}

/**
 * ctx: {preguntas, resp, dur, margen, eventoId, ag, reglas, resto, segmento, persona}. dur y margen son la propuesta
 * del evento; cada closer usa lo suyo si lo ajustó (sesionDe).
 * opts: {ahora, ocupado(personaId, t, dur), cargaDe(personaId) → agendas futuras,
 *        enSemana(personaId, t, tz) → agendas en la semana de t, enDia(personaId, t, tz) → agendas en el día de t,
 *        prueba, sinDesborde (solo su grupo), mas (tocó «Ningún horario me sirve», ADR-W370),
 *        diasRespaldo (días que se le suman solo al respaldo, ADR-W671)}
 * ctx.base: {eventoId, dur, margen, paso} del evento que abrió el lead si la regla le cambió la sesión.
 * Devuelve {nota, grupo, grupoRegla, reglaIdx, desborde, slots:[{t, p}], regla, aviso}.
 */
function asignar(ctx, d, opts = {}) {
    const ahora = opts.ahora ?? Date.now();
    const ocupado = opts.ocupado || (() => false);
    const cargaDe = opts.cargaDe || (() => 0);
    const enSemana = opts.enSemana || (() => 0);
    const enDia = opts.enDia || (() => 0);
    const nota = calificar(ctx.preguntas || [], ctx.resp || {});
    const o = agendaOpt(ctx.ag, ctx.dur);
    const memo = new Map();
    // Los días que se le abren solo a quien está de respaldo (conDiasDeRespaldo).
    const dr = opts.diasRespaldo || 0, reservas = (ctx.ag && ctx.ag.reservas) || {};
    const oResp = dr ? agendaOpt({ ...ctx.ag, reservas: { ...reservas, n: (reservas.n || 0) + dr } }, ctx.dur) : o;
    const slotsCon = (p, eventoId, dur0, margen0, oo) => {
        const k = p.id + '|' + eventoId + '|' + (oo === oResp && oo !== o ? 'r' : oo === o ? '' : 'b');
        if (!memo.has(k)) {
            const [dur, margen] = sesionDe(p, eventoId, dur0, margen0);
            const slots = slotsPersona(p, dur, oo, { ahora, ocupado, margen });
            // Con tope de llamadas por semana, una semana llena no ofrece horarios (Jean Carlo, 27/10/2026).
            const tope = p.llamadas_semana || 0, tz = p.tz || TZ_DEF;
            memo.set(k, tope ? slots.filter(t => enSemana(p.id, t, tz) < tope) : slots);
        }
        return memo.get(k);
    };
    const slotsDe = (p) => slotsCon(p, ctx.eventoId, ctx.dur, ctx.margen, o);
    const slotsRespaldo = (p) => slotsCon(p, ctx.eventoId, ctx.dur, ctx.margen, oResp);
    // El evento que abrió el lead, cuando la regla le cambió la sesión: con ese agenda el closer del mínimo diario.
    const eb = ctx.base;
    const oBase = eb && ctx.ag ? agendaOpt({ ...ctx.ag, paso: eb.paso }, eb.dur) : o;
    const slotsBase = (p) => (eb ? slotsCon(p, eb.eventoId, eb.dur, eb.margen, oBase) : slotsDe(p));
    const base = { nota, grupo: null, grupoRegla: '', reglaIdx: null, desborde: false, aviso: '' };

    if (ctx.persona) {
        const pp = buscar(d, 'personas', ctx.persona);
        return { ...base, regla: 'Persona fija', slots: pp ? slotsDe(pp).map(t => ({ t, p: pp.id })) : [] };
    }

    const r = ctx.reglas ? grupoPorReglas({ reglas: ctx.reglas, resto: ctx.resto, preguntas: ctx.preguntas || [], segmento: ctx.segmento }, ctx.resp || {}) : { grupo: '', regla: null };
    // La regla manda a otra página: no hay horarios que ofrecer.
    if (r.url) return { ...base, reglaIdx: r.regla, url: r.url, slots: [], regla: 'Redirige a ' + r.url };
    // La segmentación lo marca como que no califica: no agenda.
    if (r.no) return { ...base, reglaIdx: r.regla, no: true, slots: [], regla: 'No califica' };
    const g0 = buscar(d, 'grupos', r.grupo) || null;
    const res = { ...base, grupoRegla: g0 ? g0.id : '', reglaIdx: r.regla };

    if (g0) {
        // Desborde: si la prioridad elegida no tiene closers con lugar, pasa a las siguientes en orden.
        const grupos = ord(d, 'grupos');
        const desde = grupos.findIndex(g => g.id === g0.id);
        for (const g of opts.sinDesborde ? grupos.slice(desde, desde + 1) : grupos.slice(desde)) {
            const miembros = miembrosValidos(d, g);
            const x0 = miembros.length ? porEstrategia(g.estrategia, miembros, slotsDe, { ahora, cargaDe }, g) : { slots: [], regla: '' };
            const x = conRespaldo(d, g, conMinimo(d, g, x0, slotsBase, enDia, !!eb), slotsRespaldo, opts.mas);
            if (x.slots.length) return { ...res, grupo: g, desborde: g.id !== g0.id, slots: x.slots, regla: (g.id !== g0.id ? g0.nombre + ' sin lugar → ' : '') + x.regla, hayMas: !!x.hayMas };
        }
        if (opts.sinDesborde) return { ...res, slots: [], regla: 'Sin horarios' };
    }

    const todos = closers(d).filter(p => horasSemana(p) > 0 && !esTriage(d, p));
    if (todos.length) {
        const x = porEstrategia('repartir', todos, slotsDe, { ahora, cargaDe });
        if (x.slots.length) return { ...res, desborde: !!g0, slots: x.slots, regla: (g0 ? g0.nombre + ' sin lugar → ' : '') + 'Todos los closers' };
    }

    if (opts.prueba) {
        return {
            ...res, slots: slotsPersona(GENERICA, ctx.dur, o, { ahora }).map(t => ({ t, p: null })),
            regla: 'Horarios de prueba', aviso: 'Horarios de prueba: cargá horarios en Team.',
        };
    }
    return { ...res, slots: [], regla: 'Sin horarios' };
}
