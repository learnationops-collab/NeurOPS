// El dock escondido (Mario, 10/12/2026, ADR-W507): un botón en la isla de la derecha lo baja y deja solo un botón chico
// abajo a la derecha para traerlo. Se recuerda en este navegador y vale para todas las pantallas con dock.
import { useSyncExternalStore } from 'react';

const CLAVE = 'dock-oculto';
const oyentes = new Set();
let actual = null;

const leer = () => {
    if (actual === null) {
        try { actual = window.localStorage.getItem(CLAVE) === '1'; } catch { actual = false; }
    }
    return actual;
};

export const fijarDockOculto = (valor) => {
    actual = !!valor;
    try { window.localStorage.setItem(CLAVE, actual ? '1' : '0'); } catch { /* queda en memoria */ }
    oyentes.forEach((fn) => fn());
};

const suscribir = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn); };

export const useDockOculto = () => useSyncExternalStore(suscribir, leer, () => false);
