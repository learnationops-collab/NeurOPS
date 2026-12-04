import { useLayoutEffect, useRef } from 'react';

const quieto = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Anima el reordenamiento de una lista (FLIP): cada hijo con `data-flip` se desliza de su lugar viejo al nuevo cuando
 * cambia `clave` (el orden elegido). Devuelve el ref del contenedor.
 */
export default function useFlip(clave) {
    const ref = useRef(null);
    const antes = useRef(new Map());
    useLayoutEffect(() => {
        const caja = ref.current;
        if (!caja) return;
        const hijos = [...caja.querySelectorAll('[data-flip]')];
        if (!quieto()) {
            hijos.forEach((el) => {
                const previo = antes.current.get(el.dataset.flip);
                if (previo == null) return;
                const dy = previo - el.getBoundingClientRect().top;
                if (!dy) return;
                el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }],
                    { duration: 550, easing: 'cubic-bezier(.2,.8,.2,1)' });
            });
        }
        antes.current = new Map(hijos.map((el) => [el.dataset.flip, el.getBoundingClientRect().top]));
    }, [clave]);
    return ref;
}
