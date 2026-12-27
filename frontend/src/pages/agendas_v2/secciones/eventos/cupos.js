// El equipo de un link: quién puede recibir sus leads y cuántos cupos le quedan en cada día que el link
// ofrece. Los cupos son los de verdad: su horario con su sesión y su margen, la antelación, sus agendas, su
// Google Calendar y su tope de llamadas por semana.

import { TZ_DEF } from '../../core/catalogos';
import { buscar, closers, esCloser, esTriage, horasSemana, sesionDe } from '../../core/datos';
import { agendaOpt, diasDelHorizonte, iniciosEnDias, seSolapa } from '../../core/disponibilidad';
import { gruposDeForm } from '../../core/formulario';
import { claveDia, semanaDe, zonedToUtc } from '../../core/tiempo';

const DIA = 86400000;
// Una semana a la vista. Lo ocupado en Google se lee hasta 10 días por pedido (el tope del servidor).
export const DIAS_VISTA = 7;

/**
 * [{p, s, recibe}]: s, el evento cuya sesión toma con este link (el triage atiende la de su regla, como
 * turnos_lead._sesion_del_grupo en el servidor). Al final, los closers que no reciben de este link.
 */
export function equipoDelLink(d, e) {
    if (e.persona) return [buscar(d, 'personas', e.persona)].filter(Boolean).map(p => ({ p, s: e, recibe: true }));
    const fo = buscar(d, 'formularios', e.formulario), out = [];
    gruposDeForm(fo).forEach(gid => {
        const g = buscar(d, 'grupos', gid);
        if (!g) return;
        const r = fo.reglas.find(x => x.grupo === gid && x.evento), s = (r && buscar(d, 'eventos', r.evento)) || e;
        [...g.miembros, ...((g.minimo || {}).ps || []), ...((g.respaldo || {}).ps || [])].forEach(id => {
            const p = buscar(d, 'personas', id);
            if (p && (esCloser(d, p) || esTriage(d, p)) && !out.some(x => x.p === p && x.s === s)) out.push({ p, s, recibe: true });
        });
    });
    closers(d).forEach(p => { if (!out.some(x => x.p === p)) out.push({ p, s: e, recibe: false }); });
    return out;
}

/** Por qué alguien del link no tiene cupos aunque reciba, o ''. */
export function impedimento(x, elegibles) {
    if (!x.recibe) return 'No recibe';
    if (!horasSemana(x.p)) return 'Sin horario';
    return elegibles && !elegibles.includes(x.p.id) ? 'Sin conectar' : '';
}

/** Los días que ofrece el link desde hoy, en la zona de quien mira: {dias, desde, hasta} (ms). */
export function diasDelLink(e, tz, ahora) {
    const dias = diasDelHorizonte(agendaOpt(e, e.duracion), tz, ahora).slice(0, DIAS_VISTA);
    if (!dias.length) return { dias, desde: 0, hasta: 0 };
    const a = dias[0], z = dias[dias.length - 1];
    return { dias, desde: zonedToUtc(a.y, a.m, a.d, 0, 0, tz), hasta: zonedToUtc(z.y, z.m, z.d, 0, 0, tz) + DIA };
}

/** {clave: {libres: [ms], cupo}} de una persona. `cupo`: los que entrarían si no tuviera nada agendado. */
export function cuposDe({ p, s, e, tz, ahora, hasta, reservas, google }) {
    const [dur, margen] = sesionDe(p, s.id, s.duracion, s.margen), o = agendaOpt(e, dur), ptz = p.tz || TZ_DEF;
    const ultimo = claveDia(hasta, ptz), dias = diasDelHorizonte(o, ptz, ahora).filter(x => x.clave <= ultimo);
    const ocupado = reservas
        .map(r => ({ inicio: r.inicio_ms, fin: (r.fin_ms != null ? r.fin_ms : r.inicio_ms + 3600000) + (r.margen_min || 0) * 60000 }))
        .concat(google && google.estado === 'ok' ? (google.franjas || []).map(f => ({ inicio: f[0], fin: f[1] })) : []);
    const tope = p.llamadas_semana || 0, semana = {};
    if (tope) reservas.forEach(r => { const k = semanaDe(r.inicio_ms, ptz); semana[k] = (semana[k] || 0) + 1; });
    const out = {};
    iniciosEnDias(p, dur, dias, { margen, minimo: ahora + o.ant }).forEach(t => {
        if (t >= hasta) return;
        const k = claveDia(t, tz), x = out[k] || (out[k] = { libres: [], cupo: 0 });
        x.cupo++;
        // Con el tope de la semana lleno no ofrece más horarios (como core/asignacion.js).
        if (!seSolapa(ocupado, t, dur + margen) && !(tope && (semana[semanaDe(t, ptz)] || 0) >= tope)) x.libres.push(t);
    });
    return out;
}
