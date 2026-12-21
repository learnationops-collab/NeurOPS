// El lugar de la cabecera de la ventana del Funnel donde van sus controles (taller, Semana/Día, Guardar, Nuevo): lo
// pone `AccionesFunnel` y lo usa `FunnelVentana`, que se dibujan por separado.
import { useSyncExternalStore } from 'react';

let nodo = null;
const oyentes = new Set();

export const ponerSlot = (n) => { nodo = n; oyentes.forEach((f) => f()); };
export const useSlotFunnel = () => useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, () => nodo);
