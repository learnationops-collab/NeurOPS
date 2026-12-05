import { createContext, useContext } from 'react';
import { useReducedMotion } from 'framer-motion';

/**
 * Lo que comparten todas las piezas del proceso: el estado (`st`), el contexto de Work (`ctx`), lo derivado
 * (`d`, de `derivados()`), las acciones del estado (`a`), `texto(t, pieza)`, que llena los [huecos], e
 * `ir(n, destino)`, que abre una etapa y lleva la vista a un punto (`navegar.js`).
 */
export const ProcesoContexto = createContext(null);
export const useProcesoCtx = () => useContext(ProcesoContexto);

/** Entrada suave de un bloque (sube 6 px y aparece); quieta con reduced-motion. Solo entrada, sin salida. */
export function useEntrada() {
  const quieto = useReducedMotion();
  return (i = 0) => (quieto ? { initial: false } : {
    initial: { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.22, ease: [0.22, 0.7, 0.2, 1], delay: Math.min(i, 12) * 0.025 },
  });
}
