import { useLayoutEffect, useRef } from 'react';
import { movimientoReducido } from '../../../comercial/components/Cifra';
import './entrada.css';

const SUAVE = 'cubic-bezier(.16, 1, .3, 1)';
/** Cómo entra cada pieza según su `data-m`. `n`: su `data-n`, el orden. */
const ENTRADAS = {
    punto: (n) => [[{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 380, delay: n * 16, easing: 'cubic-bezier(.34, 1.56, .64, 1)' }],
    barra: (n) => [[{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 800, delay: 120 + n * 60, easing: SUAVE }],
    izq: (n) => [[{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 800, delay: 120 + n * 60, easing: SUAVE }],
    sube: (n) => [[{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 620, delay: Math.min(n, 40) * 18, easing: SUAVE }],
    trazo: () => [[{ strokeDasharray: '0 1' }, { strokeDasharray: '1 0' }], { duration: 1100, delay: 200, easing: 'cubic-bezier(.45, 0, .2, 1)' }],
    gira: (n, el) => [[{ transform: 'rotate(0deg)' }, { transform: el.style.transform }], { duration: 1300, delay: 200, easing: SUAVE }],
    anillo: (n, el) => [[{ strokeDasharray: '0 100' }, { strokeDasharray: getComputedStyle(el).strokeDasharray }], { duration: 900, delay: 160 + n * 60, easing: SUAVE }],
    flujo: () => [[{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 1500, easing: 'cubic-bezier(.45, 0, .2, 1)' }],
    baja: () => [[{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 1500, easing: 'cubic-bezier(.45, 0, .2, 1)' }],
};

/**
 * La entrada de un panel: cuando se ve por primera vez, y otra vez cada vez que cambia `clave` (otra pestaña). Va con
 * `element.animate` y no con CSS: dura un segundo, no pesa, y así también se ve en modo liviano (simulando a alguien), que apaga las
 * animaciones de CSS. Lo que se mueve sin parar sí queda en CSS, y ahí se apaga. Con «reducir movimiento», todo quieto.
 */
export const useEntrada = (clave) => {
    const ref = useRef(null);
    const visto = useRef(false);
    useLayoutEffect(() => {
        const caja = ref.current;
        if (!caja || movimientoReducido() || typeof caja.animate !== 'function' || typeof IntersectionObserver === 'undefined') return undefined;
        const entrar = () => {
            delete caja.dataset.espera;
            caja.querySelectorAll('[data-m]').forEach((el) => {
                const [cuadros, tiempos] = ENTRADAS[el.dataset.m](Number(el.dataset.n) || 0, el);
                el.animate(cuadros, { fill: 'backwards', ...tiempos });
            });
        };
        if (visto.current) { entrar(); return undefined; }
        caja.dataset.espera = 'si';
        const ojo = new IntersectionObserver(([e]) => {
            if (!e.isIntersecting) return;
            visto.current = true;
            ojo.disconnect();
            entrar();
        }, { threshold: 0.12 });
        ojo.observe(caja);
        return () => { ojo.disconnect(); delete caja.dataset.espera; };
    }, [clave]);
    return ref;
};
