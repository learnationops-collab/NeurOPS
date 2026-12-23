import { useSyncExternalStore } from 'react';

/** Cómo se abre un creativo: ventana flotante, de costado o a pantalla completa. Se recuerda en este navegador. */
export const MODOS_HOJA = [{ id: 'flotante', label: 'Flotante' }, { id: 'lateral', label: 'Lateral' }, { id: 'completa', label: 'Completa' }];
const CLAVE = 'prd-modo-hoja';
const oyentes = new Set();
const leer = () => (MODOS_HOJA.some((m) => m.id === localStorage.getItem(CLAVE)) ? localStorage.getItem(CLAVE) : 'flotante');
const suscribir = (f) => { oyentes.add(f); return () => oyentes.delete(f); };
export function useModoHoja() {
    return [useSyncExternalStore(suscribir, leer), (id) => { localStorage.setItem(CLAVE, id); oyentes.forEach((f) => f()); }];
}
