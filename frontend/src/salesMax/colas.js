// En qué se trabaja en Sales Maximization (ADR-W694 y W698): las cuatro colas de cash collected, las tareas y el reporte. Los
// mismos nombres, íconos y colores en el checklist, el Flowmodoro, el calendario y lo que ve la dirección.
import { CircleDollarSign, ClipboardList, GraduationCap, History, ListChecks, PhoneMissed } from 'lucide-react';

export const TITULO = 'Sales Maximization';
export const RUTA = '/sales-maximization';
export const RUTA_HOY = `${RUTA}?s=hoy`;
export const Icono = CircleDollarSign;

// `seccion`: dónde se trabaja en el dock, y en su mismo orden: primero lo que ya es plata (ADR-W693). «Cash» junta cuotas, señas,
// adelantos y upsells; «Clase Mario», todas las agendas sin cerrar (también las de Calls y Viejos).
export const COLAS = [
    { id: 'cuotas', label: 'Cash', seccion: 'cobros', Icono: CircleDollarSign, c: '#3B9555' },
    { id: 'calls', label: 'Calls', seccion: 'calls', Icono: PhoneMissed, c: '#317DE9' },
    { id: 'viejos', label: 'Viejos', seccion: 'viejos', Icono: History, c: '#D9488B' },
    { id: 'cash', label: 'Clase Mario', seccion: 'sales', Icono: GraduationCap, c: '#17A2B8' },
    { id: 'tareas', label: 'Tareas', Icono: ListChecks, c: '#8B6CF0' },
    { id: 'reporte', label: 'Reporte', Icono: ClipboardList, c: '#C06F0A' },
];
export const colaDe = (id) => COLAS.find((c) => c.id === id) || COLAS[0];
export const DE_CASH = COLAS.filter((c) => c.seccion);
export const colaDeSeccion = (seccion) => COLAS.find((c) => c.seccion === seccion) || null;

const PERSONA = ['#8B6CF0', '#17A2B8', '#FF6AD5', '#317DE9', '#3B9555', '#C06F0A'];
/** El color del avatar de cada persona, siempre el mismo. */
export const colorDe = (id) => PERSONA[(Number(id) || 0) % PERSONA.length];

const pad = (n) => String(n).padStart(2, '0');
/** 4325 → «1:12:05»; 185 → «03:05». */
export function reloj(segundos) {
    const s = Math.max(0, Math.floor(segundos)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return (h ? `${h}:${pad(m)}` : pad(m)) + ':' + pad(s % 60);
}
/** 4325 → «1 h 12 min»; 40 → «<1 min»; 0 → «0 min». */
export function duracion(segundos) {
    const m = Math.round((segundos || 0) / 60), h = Math.floor(m / 60);
    if (!m) return segundos > 0 ? '<1\u00a0min' : '0\u00a0min';
    return [h && `${h}\u00a0h`, m % 60 && `${m % 60}\u00a0min`].filter(Boolean).join(' ');
}
export const hora = (t) => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false });
