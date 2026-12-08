// Qué pasó (o qué falta) con cada llamada, para la Tabla y el Calendario de Llamadas (ADR-W441), y el color de
// cada persona cuando la dirección mira todo el equipo.
import { parseUtcIso } from '../../../utils/datetime';
import { etapaDeConfirmacion } from '../confirmar/etapas';
import { DURACION } from '../confirmar/VistaCalendario';

export const ESTADOS = {
    por_reportar: { titulo: 'Por reportar', color: 'var(--cl-warning, #f5b84a)', late: true },
    asistio: { titulo: 'Asistió', color: 'var(--cl-success, #3ecf8e)' },
    segunda: { titulo: '2ª llamada', color: 'var(--cl-lila, #7D8BFF)' },
    no_show: { titulo: 'No asistió', color: 'var(--ui-danger, #f87171)' },
    cancelo: { titulo: 'Canceló', color: '#8a90a8' },
    confirmada: { titulo: 'Confirmada', color: 'var(--cl-info, #5aa9ff)' },
    sin_confirmar: { titulo: 'Sin confirmar', color: 'var(--cl-magenta, #ff3fa4)' },
};
export const ORDEN_ESTADOS = Object.keys(ESTADOS);

export function estadoDeLlamada(a, ahora) {
    const r = String(a.closer_result || '').trim().toLowerCase();
    if (a.closer_processed) {
        if (/no.?show/.test(r)) return 'no_show';
        if (/cancel|reagend/.test(r)) return 'cancelo';
        if (/2da|2th|segunda/.test(r)) return 'segunda';
        return 'asistio';
    }
    const ms = parseUtcIso(a.start_time)?.getTime() ?? 0;
    if (ms + DURACION * 60000 < ahora) return 'por_reportar';
    return etapaDeConfirmacion(a) === 'confirmado' ? 'confirmada' : 'sin_confirmar';
}

// Con qué abre la ficha: la propia que ya pasó, en el reporte; la propia que viene, en la confirmación; la
// reportada o la de otro closer, en su historial (la dirección mira, no reporta por otro).
export function paraAbrir(a, { userId, ahora }) {
    const propia = a.closer_id === userId;
    const estado = estadoDeLlamada(a, ahora);
    if (!propia || a.closer_processed) return { ...a, fase: 'hist' };
    if (estado === 'por_reportar') return a;
    return { ...a, fase: 'confirm' };
}

// Un color por persona, siempre en el mismo orden (por nombre): así cada closer tiene el suyo toda la semana.
const PALETA = ['#FF3FA4', '#5B7CFF', '#2BB3C4', '#F5B84A', '#3ECF8E', '#B57BFF', '#FF7A59', '#7DD3FC', '#E879F9', '#A3E635'];
export function personasDe(filas) {
    const m = new Map();
    filas.forEach(a => {
        const k = String(a.closer_id);
        const p = m.get(k) || { id: k, nombre: a.closer_name || 'Sin closer', n: 0 };
        p.n += 1;
        m.set(k, p);
    });
    return [...m.values()]
        .sort((x, y) => x.nombre.localeCompare(y.nombre))
        .map((p, i) => ({ ...p, color: PALETA[i % PALETA.length] }));
}

export const primerNombre = (n) => String(n || '').trim().split(/\s+/)[0] || '—';
