// Workshop › Embudo (ADR-W615): pedidos al backend y cuentas de la semana del taller.
import api from '../../../../services/api';
import { embudo } from '../../../../ventanas/herramientas/broadcastWa/useBroadcast';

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

/** Por dónde sale cada mensaje (ADR-W620): lo dice cada bloque, para que se entienda a quién le llega. */
export const SALIDAS = {
    grupo: { texto: 'Grupo', color: 'var(--emb-dari)' },
    respondio: { texto: 'Respondieron', color: 'var(--emb-auto)' },
    todos: { texto: 'Todos', color: 'var(--emb-todos)' },
    auto: { texto: 'Automático', color: 'var(--emb-auto)' },
};
export const salidaDe = (it) => (it.fuente === 'dari' ? 'grupo' : it.a_quien === 'respondio' ? 'respondio' : it.a_quien === 'todos' ? 'todos' : 'auto');
/** Lo que ya salió queda fijo: un automático lanzado o vencido, o un mensaje que Dari ya pegó. */
export const fijo = (it) => Boolean(it.bloqueado || it.enviado);

/** Cómo le fue a un automático que ya salió: {enviados, entregados, leidos, respondieron, …} y el % leído. */
export function resultadoDe(it) {
    if (!it.resultado || !Object.keys(it.resultado).length) return null;
    const e = embudo(it.resultado);
    return { ...e, pctLeido: e.enviados ? Math.round((e.leidos / e.enviados) * 100) : 0 };
}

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

/** El bloque (o la pila) de una clave del calendario, armado con los mensajes de ahora. */
export function bloqueDeClave(key, items) {
    const uno = (k) => {
        const [dia, minuto] = k.split('|').map(Number);
        const propios = items.filter((i) => i.dia === dia && i.minuto === minuto);
        return propios.length ? { key: k, dia, minuto, items: propios } : null;
    };
    if (!key.startsWith('pila:')) return uno(key);
    const pila = key.slice(5).split(',').map(uno).filter(Boolean);
    if (!pila.length) return null;
    return { key, pila, dia: pila[0].dia, minuto: pila[0].minuto, hasta: pila[pila.length - 1].minuto, items: pila.flatMap((b) => b.items) };
}

/** Tres o más bloques seguidos que se pisarían (a menos de `sep` minutos) van en una pila: un bloque que se abre en
 *  lista (los links del vivo). Devuelve bloques sueltos y pilas {key, pila, dia, minuto, hasta, items}. */
export function apilar(bloques, sep) {
    const orden = [...bloques].sort((a, b) => a.minuto - b.minuto);
    const tramos = [];
    for (const b of orden) {
        const t = tramos[tramos.length - 1];
        if (t && b.minuto - t[t.length - 1].minuto < sep) t.push(b); else tramos.push([b]);
    }
    return tramos.flatMap((t) => (t.length < 3 ? t : [{
        key: 'pila:' + t.map((b) => b.key).join(','), pila: t, dia: t[0].dia, minuto: t[0].minuto,
        hasta: t[t.length - 1].minuto, items: t.flatMap((b) => b.items),
    }]));
}

/** Como Google Calendar: los bloques que se pisan se reparten el ancho de la columna. Agrega `col` y `cols`. */
export function acomodar(bloques, altoDe, hourHeight) {
    const orden = [...bloques].sort((a, b) => a.minuto - b.minuto);
    const largo = (b) => (altoDe(b) / hourHeight) * 60;
    let grupo = [], fin = -1;
    const cerrar = () => { const n = Math.max(...grupo.map((b) => b.col)) + 1; grupo.forEach((b) => { b.cols = n; }); grupo = []; };
    for (const b of orden) {
        if (grupo.length && b.minuto >= fin) cerrar();
        const usadas = grupo.filter((g) => g.minuto + largo(g) > b.minuto).map((g) => g.col);
        b.col = 0;
        while (usadas.includes(b.col)) b.col += 1;
        grupo.push(b);
        fin = Math.max(fin, b.minuto + largo(b));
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
