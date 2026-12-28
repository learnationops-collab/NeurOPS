// Lo que comparten las pantallas del Workshop. La hora va aparte: cambia seguido y solo la siguen los que la muestran.
import { createContext, useContext } from 'react';

export const WkCtx = createContext(null);
export const useWk = () => useContext(WkCtx);

export const RelojCtx = createContext(0);
export const useReloj = () => useContext(RelojCtx);

export const SECCIONES = ['general', 'mensajes', 'vivo', 'broadcasts', 'links', 'clases'];
