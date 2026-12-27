// En qué está cada agenda. `resultado` viene del servidor y es el mismo que muestran Closing y Triage
// (app/agendas_v2/estadisticas.py); acá se le suma el reloj: por venir, en curso o ya pasó y nadie la reportó.
// `o`: el orden de la columna Estado, primero lo que pide hacer algo.

const E = {
    sin_reportar: { n: 'Sin reportar', c: 'var(--warning)', i: 'alerta', tip: 'Ya pasó y falta cargar cómo terminó.' },
    en_curso: { n: 'En curso', c: 'var(--brand-secondary)', i: 'video', tip: 'La sesión es ahora.' },
    pendiente: { n: 'Agendada', c: 'var(--info)', i: 'clock', tip: 'La sesión todavía no llegó.' },
    confirmada: { n: 'Confirmada', c: 'var(--info)', i: 'check', tip: 'El lead confirmó que va.' },
    no_show: { n: 'No show', c: 'var(--error)', i: 'user-x', tip: 'No se presentó.' },
    seguimiento: { n: 'Seguimiento', c: 'var(--fc-violeta)', i: 'rotar', tip: 'Se presentó y sigue en conversación.' },
    segunda_llamada: { n: '2ª llamada', c: 'var(--fc-violeta)', i: 'llamada', tip: 'Se presentó y quedó una segunda llamada.' },
    asistio: { n: 'Asistió', c: 'var(--fc-violeta)', i: 'user', tip: 'Se presentó. Falta decir si pasa a closing.' },
    paso: { n: 'Pasó', c: 'var(--success)', i: 'sube', tip: 'Triage la pasó a closing.' },
    sena: { n: 'Seña', c: 'var(--success)', i: 'bandera', tip: 'Dejó una seña.' },
    venta: { n: 'Venta', c: 'var(--success)', i: 'estrella', tip: 'Compró.' },
    reagendo: { n: 'Reagendó', c: 'var(--warning)', i: 'calendar', tip: 'Pidió otra fecha y todavía no la eligió.' },
    cancelo: { n: 'Canceló', c: 'var(--idle)', i: 'x', tip: 'Avisó que no va.' },
    descartado: { n: 'Descartado', c: 'var(--idle)', i: 'prohibido', tip: 'No calificó o se perdió.' },
    archivada: { n: 'Archivada', c: 'var(--idle)', i: 'archivar', tip: 'Nadie la reportó en 30 días.' },
};
const ORDEN = Object.keys(E);
const DE_CLOSING = { lead_perdido: 'descartado', descalificada: 'descartado', archivada_sin_reporte: 'archivada' };

export function estadoDe(l, ahora) {
    let k = DE_CLOSING[l.resultado] || l.resultado || (l.estado === 'cancelada' ? 'cancelo' : 'pendiente');
    if (!E[k]) k = 'pendiente';
    if ((k === 'pendiente' || k === 'confirmada') && l.inicio != null && l.inicio <= ahora) k = ahora < l.inicio + (l.dur || 60) * 60000 ? 'en_curso' : 'sin_reportar';
    return { k, ...E[k], o: ORDEN.indexOf(k) };
}

/** [{k, n, c, i, v}] de los estados que hay en esas agendas, para el filtro. */
export function estadosDe(ls, ahora) {
    const m = new Map();
    ls.forEach(l => { const e = estadoDe(l, ahora); m.set(e.k, { ...e, v: (m.get(e.k)?.v || 0) + 1 }); });
    return [...m.values()].sort((a, b) => a.o - b.o);
}
export const estadoFijo = (k) => ({ k, ...E[k] });

/** Cuánto del camino entre que agendó y la sesión ya se recorrió, de 0 a 1. */
export const avance = (l, ahora) => (l.inicio == null || l.inicio <= l.t ? 1 : Math.max(0, Math.min(1, (ahora - l.t) / (l.inicio - l.t))));
