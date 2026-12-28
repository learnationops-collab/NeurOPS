// Lo que comparten las pantallas de Broadcasts (ADR-W688): los flujos y las plantillas de la clase elegida, y adónde ir.
import { createContext, useContext } from 'react';

export const BcCtx = createContext(null);
export const useBc = () => useContext(BcCtx);
