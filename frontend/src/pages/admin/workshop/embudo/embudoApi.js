// Workshop › Embudo (ADR-W615): pedidos al backend y cuentas de la semana del taller.
import api from '../../../../services/api';

const base = '/workshop/embudo';

export const pedirEmbudo = (eventoId, signal) =>
    api.get(base, { params: eventoId ? { evento_id: eventoId } : {}, signal }).then((r) => r.data);
export const crearMensaje = (eventoId, datos) => api.post(`${base}/${eventoId}/mensajes`, datos).then((r) => r.data);
export const editarMensaje = (eventoId, id, datos) => api.patch(`${base}/${eventoId}/mensajes/${id}`, datos).then((r) => r.data);
export const borrarMensaje = (eventoId, id) => api.delete(`${base}/${eventoId}/mensajes/${id}`).then((r) => r.data);
export const activarMensaje = (eventoId, id) => api.post(`${base}/${eventoId}/mensajes/${id}/activar`).then((r) => r.data);
export const guardarComoPlantilla = (eventoId) => api.post(`${base}/${eventoId}/plantilla`).then((r) => r.data);

export const VARIABLES = ['nombre', 'fecha', 'hora', 'meet', 'grupo'];
export const ESTADO_META = {
    APPROVED: { texto: 'Aprobada por Meta', color: 'var(--ui-success, #2fbf8f)' },
    PENDING: { texto: 'En revisión en Meta', color: 'var(--ui-warning, #e0b04a)' },
    IN_APPEAL: { texto: 'En revisión en Meta', color: 'var(--ui-warning, #e0b04a)' },
    REJECTED: { texto: 'Rechazada por Meta', color: 'var(--ui-danger, #e85c4a)' },
    PAUSED: { texto: 'Pausada por Meta', color: 'var(--ui-danger, #e85c4a)' },
};
export const GRUPOS = [
    { value: 'ambos', label: 'Nuevos y antiguos' },
    { value: 'nuevos', label: 'Solo nuevos' },
    { value: 'antiguos', label: 'Solo antiguos' },
];

export const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const aMinuto = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };

const DIA = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'numeric', timeZone: 'UTC' });
export const diaLargo = (iso) => DIA.format(new Date(iso + 'T00:00:00Z'));
export const diaCorto = (iso) => new Intl.DateTimeFormat('es-AR', { weekday: 'short', timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z')).replace('.', '');
export const numeroDia = (iso) => Number(iso.slice(8, 10));

/** «45 min antes del vivo» de un mensaje del día del taller. */
export function relativoAlVivo(it, inicio) {
    if (it.dia !== 0 || inicio == null) return '';
    const d = it.minuto - inicio;
    if (d === 0) return 'al empezar el vivo';
    return d < 0 ? `${-d} min antes del vivo` : `${d} min después del vivo`;
}

/** Los mensajes de Dari y los automáticos del mismo día y minuto van en un solo bloque (el mismo mensaje por dos lados). */
export function bloquesDe(items) {
    const porMomento = new Map();
    for (const it of items) {
        const k = `${it.dia}|${it.minuto}`;
        if (!porMomento.has(k)) porMomento.set(k, { key: k, dia: it.dia, minuto: it.minuto, items: [] });
        porMomento.get(k).items.push(it);
    }
    return [...porMomento.values()];
}

/** Como Google Calendar: los bloques que se pisan se reparten el ancho de la columna. Agrega `col` y `cols`. */
export function acomodar(bloques, alto, hourHeight) {
    const orden = [...bloques].sort((a, b) => a.minuto - b.minuto);
    const largo = (alto / hourHeight) * 60;
    let grupo = [], fin = -1;
    const cerrar = () => { const n = Math.max(...grupo.map((b) => b.col)) + 1; grupo.forEach((b) => { b.cols = n; }); grupo = []; };
    for (const b of orden) {
        if (grupo.length && b.minuto >= fin) cerrar();
        const usadas = grupo.filter((g) => g.minuto + largo > b.minuto).map((g) => g.col);
        b.col = 0;
        while (usadas.includes(b.col)) b.col += 1;
        grupo.push(b);
        fin = Math.max(fin, b.minuto + largo);
    }
    if (grupo.length) cerrar();
    return orden;
}

/** Cómo recibe Meta el texto: cada {variable} pasa a {{1}}, {{2}}… en el orden en que aparece. */
export function textoParaMeta(texto) {
    const orden = [];
    return String(texto).replace(/\{(nombre|fecha|hora|meet|grupo)\}/g, (_, v) => {
        if (!orden.includes(v)) orden.push(v);
        return `{{${orden.indexOf(v) + 1}}}`;
    });
}
