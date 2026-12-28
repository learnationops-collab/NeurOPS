// Del modelo del lienzo (`armarModelo`) a la lista de pasos (ADR-W626): bloques por macroetapa con sus filas en el
// orden del camino. Lógica pura: la lista solo dibuja.
import { Bot, CalendarCheck, Clock, Flag, GitBranch, MessageSquare, User, Zap } from 'lucide-react';
import { TRAMOS_EMBUDO } from '../useEmbudos';
import { AGENDA, prendido } from '../lienzo/Agenda';

const ICONO_BOT = { mensaje: MessageSquare, esperar: Clock, condicion: GitBranch, accion: Zap, fin: Flag };
const COLOR = { bot: 'var(--info)', setter: '#7D63E6', disparador: 'var(--success)', agenda: 'var(--warning)' };

/** El nodo que se muestra de una caja del bot: la primera variante si las tiene. */
export const nodoReal = (nodo) => (nodo.variantes?.length ? nodo.variantes[0].nodo : nodo);

/** El primer texto de un paso del bot, para nombrarlo si no tiene nombre. */
export const primerTexto = (nodo) => (nodo.contenido || []).find((c) => c.tipo === 'texto' && c.texto)?.texto || '';

/** Las cajas en el orden del camino: columna por columna, primero el eje y después las ramas. */
export const ordenadas = (modelo) => [...modelo.cajas].sort((a, b) => a.col - b.col || a.fila - b.fila);

/** Ids de los nodos de una caja del bot (variantes, seguimientos y condición), para juntar sus avisos. */
export function nodosDe(c) {
    const n = c.nodo;
    return [...new Set([n, ...(n.variantes || []).map((v) => v.nodo)].flatMap((x) => [x.id, ...(x.seguimientos || []).map((s) => s.nodo.id)])
        .concat(n.condicion?.id || []))];
}

function fila(c, { modelo, metricas, palabras, entradas, problemas, agenda }) {
    if (c.tipo === 'disparador') {
        return { icono: Zap, titulo: 'Entra un mensaje', sub: `${palabras.length} palabra${palabras.length === 1 ? '' : 's'}${entradas != null ? ` · ${entradas} entraron` : ''}` };
    }
    if (c.tipo === 'agenda') {
        const def = AGENDA[c.agenda];
        const on = prendido(c.agenda, agenda);
        return { icono: def.icono || CalendarCheck, titulo: def.titulo, sub: `${def.canal}${on ? '' : ' · apagado'}`, apagado: !on };
    }
    if (c.tipo === 'bot') {
        const real = nodoReal(c.nodo);
        const m = metricas?.[real.id];
        const titulo = c.nodo.nombre || primerTexto(real).slice(0, 40) || 'Paso del bot';
        const vars = c.nodo.variantes?.length ? ` · ${c.nodo.variantes.length} variantes` : '';
        return {
            icono: ICONO_BOT[real.tipo] || Bot, titulo, rama: c.fila > 0,
            sub: m ? `${m.alcance} lo recibieron${vars}` : `Lo manda el bot${vars}`,
            caida: m?.caida != null && m.caida > 0 && m.caida < 1 ? m.caida : null,
            problemas: nodosDe(c).flatMap((id) => problemas[id] || []),
        };
    }
    const pasos = (c.etapa?.pasos || []).filter((p) => p.uso !== 'no se usa').length;
    const segs = (c.etapa?.seguimientos || []).length;
    return { icono: User, titulo: modelo.nombre[c.fase], sub: `Setter · ${pasos} paso${pasos === 1 ? '' : 's'}${segs ? ` · ${segs} seguim.` : ''}` };
}

export function filasDelModelo({ modelo, grupos, metricas, palabras = [], entradas, problemas = {}, agenda }) {
    const colDe = modelo.columnas;
    const bloques = new Map();
    const sumar = (id, nombre, detalle, f) => {
        if (!bloques.has(id)) bloques.set(id, { id, nombre, detalle, filas: [] });
        bloques.get(id).filas.push(f);
    };
    let peor = null;
    ordenadas(modelo).forEach((c) => {
        const f = { id: c.id, color: COLOR[c.tipo], ...fila(c, { modelo, metricas, palabras, entradas, problemas, agenda }) };
        if (f.caida != null && !f.rama && (!peor || f.caida > peor.caida)) peor = f;
        const col = colDe[c.col] || {};
        if (c.agenda === 'abandono') { sumar('_abandono', 'Si no termina de agendar', 'Automático', f); return; }
        if (c.tipo === 'agenda') { sumar('_agenda', 'Después de agendar', 'Automático', f); return; }
        if (col.grupo === '_salidas') { sumar('_salidas', 'Salidas', 'Fuera del embudo', f); return; }
        const g = grupos.find((x) => x.id === col.grupo);
        sumar(col.grupo || `col:${col.fase}`, g?.nombre || modelo.nombre[col.fase] || 'Etapa', TRAMOS_EMBUDO[col.tramo]?.nombre, f);
    });
    if (peor) peor.peor = true;
    // Agenda y salidas siempre al final.
    const lista = [...bloques.values()];
    return [...lista.filter((b) => !b.id.startsWith('_')), ...lista.filter((b) => b.id === '_abandono'), ...lista.filter((b) => b.id === '_agenda'), ...lista.filter((b) => b.id === '_salidas')];
}
