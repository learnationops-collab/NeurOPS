// Cómo se agrupan las agendas en Stats y en la sección Agendas: por segmento, por sesión (closing o triage) y
// por procedencia. La procedencia es de dónde vino el lead: el setter que la consiguió, el Workshop, el
// recurso gratuito… Un funnel suelto (YouTube, VSL) va con su nombre.

import { buscar, colorVar, esTriage, ord } from '../../core/datos';
import { tipoFunnel } from '../../core/normalizar';

// Alfa es una regla propia (app/agendas_v2/estadisticas.py); A–D, la letra que se ve en la ficha del lead.
// Color fijo por segmento: A–D, los de la ficha.
export const SEGMENTOS = [
    { k: 'Alfa', letra: 'α', c: 'var(--fc-violeta)' },
    { k: 'A', letra: 'A', c: 'var(--success)' },
    { k: 'B', letra: 'B', c: 'var(--info)' },
    { k: 'C', letra: 'C', c: 'var(--warning)' },
    { k: 'D', letra: 'D', c: 'var(--brand-secondary)' },
];
export const SIN_SEGMENTO = { k: 'sin', letra: '–', c: 'var(--idle)' };
export const segmentoDe = (l) => SEGMENTOS.find(s => s.k === l.segmento) || SIN_SEGMENTO;
export const nombreSegmento = (k) => (k === 'sin' ? 'Sin segmento' : k === 'Alfa' ? 'Alfa' : 'Segmento ' + k);

/** El segmento de los leads que recibe una estrategia, por su nombre («Segmento Alfa»); null si es otra cosa («Decide solo»). */
export function segmentoDeGrupo(g) {
    const m = /^segmento\s+(alfa|[a-d])$/i.exec(String((g && g.nombre) || '').trim());
    return m ? SEGMENTOS.find(s => s.k.toLowerCase() === m[1].toLowerCase()) : null;
}
/** Color de una estrategia: el de su segmento. No depende del lugar en la lista: no hay orden entre ellas (ADR-W674). */
export const colorGrupo = (g) => { const s = segmentoDeGrupo(g); return s ? s.c : g ? 'var(--fc-turquesa)' : 'var(--idle)'; };

export const SESIONES = { closing: { n: 'Closing', c: 'var(--brand-secondary)' }, triage: { n: 'Triage', c: 'var(--fc-turquesa)' } };
/** 'triage' si la atiende alguien de triage; si no, 'closing'. */
export function sesionDeLead(d, l) { const p = buscar(d, 'personas', l.closer); return p && esTriage(d, p) ? 'triage' : 'closing'; }

const GRUPOS = {
    Setting: 'var(--fc-violeta)', Workshop: 'var(--fc-ambar)', 'Recurso gratuito': 'var(--fc-turquesa)', VSL: 'var(--fc-azul)',
};
const ES_RECURSO = /academy|academia|recurso|gratuit|\bfree\b|lead ?magnet/i;

/** {g, hijo, c}: el grupo de procedencia y, si hay, quién o qué link. */
export function procedenciaDe(d, l) {
    const e = buscar(d, 'eventos', l.ev), f = e && buscar(d, 'funnels', e.funnel);
    const tipo = f ? tipoFunnel(f) : l.tipo || '';
    const link = l.origen && l.origen !== 'Directo' ? l.origen : '';
    if (tipo === 'workshop') {
        const propio = f && !/^workshop$/i.test(f.nombre.trim()) ? f.nombre : '';
        return { g: 'Workshop', hijo: link || propio || 'Link general', c: GRUPOS.Workshop };
    }
    // Lo que consiguió un setter es suyo, haya entrado por el link que sea.
    if (l.setter) return { g: 'Setting', hijo: l.setter, c: GRUPOS.Setting };
    if (tipo === 'setting') return { g: 'Setting', hijo: link || 'Sin setter', c: GRUPOS.Setting };
    if (link === 'free' || l.origenCrudo === 'free' || ES_RECURSO.test((f && f.nombre) || l.evento || '')) return { g: 'Recurso gratuito', hijo: link && link !== 'free' ? link : '', c: GRUPOS['Recurso gratuito'] };
    if (tipo === 'vsl') return { g: 'VSL', hijo: link, c: GRUPOS.VSL };
    if (f) return { g: f.nombre, hijo: link, c: colorVar(f.color) };
    return { g: l.evento || 'Link borrado', hijo: link, c: 'var(--idle)' };
}

/** [{g, v, c, hijos: [{k, v}]}] de mayor a menor. */
export function porProcedencia(agendas) {
    const m = new Map();
    agendas.forEach(l => {
        const p = l.proc;
        if (!m.has(p.g)) m.set(p.g, { g: p.g, c: p.c, v: 0, h: new Map() });
        const x = m.get(p.g);
        x.v++;
        if (p.hijo) x.h.set(p.hijo, (x.h.get(p.hijo) || 0) + 1);
    });
    return [...m.values()].map(({ h, ...x }) => ({ ...x, hijos: [...h].map(([k, v]) => ({ k, v })).sort((a, b) => b.v - a.v) })).sort((a, b) => b.v - a.v);
}

/** El filtro de procedencia: '' (todas), 'Setting' o 'Setting|Elías'. */
export const enProcedencia = (val, l) => !val || val === l.proc.g || val === l.proc.g + '|' + l.proc.hijo;
export function opcionesProcedencia(leads, elegida) {
    const out = [{ v: '', n: 'Procedencias', icono: 'funnel' }];
    porProcedencia(leads).forEach(x => {
        out.push({ v: x.g, n: x.g, icono: 'funnel', color: x.c });
        if (x.hijos.length > 1) x.hijos.forEach(h => out.push({ v: x.g + '|' + h.k, n: x.g + ' · ' + h.k, icono: 'enter', color: x.c }));
    });
    // Lo elegido sigue en la lista aunque en este período no haya nada.
    if (elegida && !out.some(o => o.v === elegida)) out.push({ v: elegida, n: elegida.replace('|', ' · '), icono: 'funnel' });
    return out;
}

/** Todo el equipo en una lista: [{id, p, v, triage}] de mayor a menor. */
export function porPersona(d, agendas) {
    const m = new Map();
    agendas.forEach(l => m.set(l.closer || '', (m.get(l.closer || '') || 0) + 1));
    return [...m].map(([id, v]) => { const p = buscar(d, 'personas', id); return { id, v, p, triage: !!p && esTriage(d, p) }; }).sort((a, b) => b.v - a.v);
}
/** Quienes atienden llamadas (closers y triage), para el filtro. */
export const atienden = (d, esCloser) => ord(d, 'personas').filter(p => esCloser(d, p) || esTriage(d, p));

// --- Embudo ---------------------------------------------------------------------------------------
// Cada pregunta del formulario en una palabra. La pregunta entera se ve al tocarla.
const PALABRAS = [
    [/whats|tel[eé]fono|correo|email|instagram/i, 'Contacto'],
    [/inver|dinero|presupuesto|pagar|costo|econ[oó]mic|financ|usd|d[oó]lares/i, 'Dinero'],
    [/decid|decisi[oó]n|apoyo|consult[aá]s? con|pareja|familia/i, 'Decisión'],
    [/etapa|momento.*(carrera|m[eé]dic)|sos (m[eé]dic|estudiante)|carrera|recib|graduad/i, 'Etapa'],
    [/trabaj|labor|guardia|horas (por|a la) (semana|d[ií]a)/i, 'Trabajo'],
    [/problema|dificult|obst[aá]culo|cuesta|frena|impid|desaf[ií]o|bloque/i, 'Problema'],
    [/motiv|por qu[eé]|raz[oó]n|importan|objetivo|meta\b/i, 'Motivo'],
    [/cu[aá]ndo|fecha|meses|plazo|empezar/i, 'Fecha'],
    [/examen|usmle|enarm|residencia|enurm|step/i, 'Examen'],
    [/intent|rendist|puntaje|nota\b|resultado/i, 'Intentos'],
    [/pa[ií]s|viv[ií]s|ciudad/i, 'País'],
    [/especialidad/i, 'Especialidad'],
    [/estudi/i, 'Estudio'],
];
const VACIAS = new Set(['cuál', 'cual', 'qué', 'que', 'cómo', 'como', 'es', 'tu', 'el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'en', 'para', 'con', 'te', 'se', 'más', 'mas', 'hoy', 'estás', 'estas', 'tenés', 'tienes', 'hace', 'por', 'y', 'o', 'a', 'si', 'sos', 'has', 'ya', 'cuánto', 'cuánta', 'cuántos', 'cuántas']);
export function palabraDe(q, i, usadas) {
    const corto = String(q.corto || '').trim();
    let w = corto && !/\s/.test(corto) && corto.length <= 14 ? corto : '';
    if (!w) { const x = PALABRAS.find(p => p[0].test(corto + ' ' + (q.titulo || '')) && !usadas.has(p[1])); w = x ? x[1] : ''; }
    if (!w) w = (corto || q.titulo || '').replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).find(x => x.length > 3 && x.length <= 14 && !VACIAS.has(x.toLowerCase())) || 'Pregunta ' + (i + 1);
    w = w.charAt(0).toUpperCase() + w.slice(1);
    if (usadas.has(w)) w += ' ' + (i + 1);
    usadas.add(w);
    return w;
}
/** [{k, entera, llego, icono, v}] del formulario `fo` con esos leads. Con datos reales arranca en Contacto. */
export function embudoDe(fo, leads, desdeLink = false) {
    const qs = fo ? fo.preguntas : [], usadas = new Set(['Contacto']);
    const pasos = (desdeLink ? [{ k: 'Link', entera: 'Entraron al link', llego: 0, icono: 'link' }] : [])
        .concat([{ k: 'Contacto', entera: 'Dejó sus datos de contacto', llego: 1, icono: 'user' }])
        .concat(qs.map((q, j) => ({ k: palabraDe(q, j, usadas), entera: q.titulo || 'Pregunta ' + (j + 1), llego: 2 + j, icono: 'pregunta' })))
        .concat([{ k: 'Calendario', entera: 'Llegó a elegir día y hora', llego: 2 + qs.length, icono: 'calendar' }, { k: 'Agendó', entera: 'Confirmó la agenda', llego: 3 + qs.length, icono: 'check' }]);
    return pasos.map(p => ({ ...p, v: leads.filter(l => l.agenda || l.llego >= p.llego).length }));
}
