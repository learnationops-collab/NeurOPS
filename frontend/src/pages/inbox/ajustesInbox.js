// Configuración › Inbox (ADR-W535): la letra de la lista y qué se ve en cada fila de la columna izquierda. Se
// guarda en este navegador y en la cuenta (sesion/dockServidor.js, parte «inbox»): otra compu arranca igual.
import { useCallback, useSyncExternalStore } from 'react';
import { avisarCambio, registrarParte } from '../../sesion/dockServidor';

// Lo que se puede sacar de una fila. El nombre, el mensaje y los no leídos quedan siempre.
export const ELEMENTOS_FILA = [
    ['examen', 'Examen'], ['origen', 'Origen (anuncio)'], ['califica', 'Califica'], ['espera', 'Cuánto espera'],
    ['hora', 'Fecha y hora'], ['quien', 'Quién escribió último'], ['visto', 'Enviado / visto'], ['etapa', 'Etapa'],
    ['ventana', 'Ventana de 24 h'], ['tarea', 'Tarea'], ['seguimientos', 'Seguimientos'],
    ['programado', 'Seguimiento programado'], ['etiquetas', 'Etiquetas'], ['asignado', 'Asignada a'],
];
const CLAVES = new Set(ELEMENTOS_FILA.map(([k]) => k));
const BASE = { letra: 'normal', ocultos: [] };
const clave = (userId) => `inbox-ajustes:${userId ?? 'anon'}`;

function normalizar(v) {
    const o = v && typeof v === 'object' ? v : {};
    return {
        letra: o.letra === 'grande' ? 'grande' : 'normal',
        ocultos: Array.isArray(o.ocultos) ? o.ocultos.filter((k) => CLAVES.has(k)) : [],
    };
}

const cache = new Map();
const oyentes = new Set();

function leer(userId) {
    if (cache.has(userId)) return cache.get(userId);
    let v = BASE;
    try { v = normalizar(JSON.parse(window.localStorage.getItem(clave(userId)) || 'null')); } catch { /* dato roto: lo de fábrica */ }
    cache.set(userId, v);
    return v;
}

function escribir(userId, valor) {
    const v = normalizar(valor);
    cache.set(userId, v);
    try { window.localStorage.setItem(clave(userId), JSON.stringify(v)); } catch { /* queda en memoria */ }
    oyentes.forEach((fn) => fn());
}

registrarParte('inbox', { leer: (userId) => leer(userId), escribir });

const suscribir = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn); };

/** { letra, ocultos, ver(clave), setLetra, alternar(clave), mostrarTodo }. */
export function useAjustesInbox(userId) {
    const ajustes = useSyncExternalStore(suscribir, () => leer(userId));
    const cambiar = useCallback((fn) => {
        escribir(userId, fn(leer(userId)));
        if (userId != null) avisarCambio('inbox', userId);
    }, [userId]);
    return {
        ...ajustes,
        ver: (k) => !ajustes.ocultos.includes(k),
        setLetra: (letra) => cambiar((a) => ({ ...a, letra })),
        alternar: (k) => cambiar((a) => ({ ...a, ocultos: a.ocultos.includes(k) ? a.ocultos.filter((x) => x !== k) : [...a.ocultos, k] })),
        mostrarTodo: () => cambiar((a) => ({ ...a, ocultos: [] })),
    };
}
