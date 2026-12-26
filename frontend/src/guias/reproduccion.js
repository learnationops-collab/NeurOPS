// Lo que comparten la guía narrada (ReproductorGuia) y la práctica (practica/Practica): en qué pantalla va un paso, la
// capa superior y dónde se ubican el foco y la tarjeta.
import { useEffect, useLayoutEffect, useState } from 'react';
import { subirACapa, volverArriba } from '../components/standard';
import { ubicar } from './foco';

export function rutaCoincide(ruta, location) {
    const url = new URL(ruta, window.location.origin);
    if (url.pathname !== location.pathname) return false;
    const actual = new URLSearchParams(location.search);
    return [...url.searchParams].every(([k, v]) => actual.get(k) === v);
}

export const mismaPagina = (ruta, location) => new URL(ruta, window.location.origin).pathname === location.pathname;

// La pantalla de un paso: la suya o, si no tiene, la del último paso que tuvo una (o la primera de la guía).
// Sin esto, un paso sin pantalla se abría donde estuviera la persona (el Portal) y resaltaba otra cosa.
// La heredada solo saca a la persona de otra página: dentro de la misma no la mueve (un paso anterior pudo
// abrir una pestaña con `abrir`).
export function pantallaDe(pasos, i) {
    for (let k = i; k >= 0; k -= 1) if (pasos[k].ruta) return { ruta: pasos[k].ruta, propia: k === i };
    const primera = pasos.find(p => p.ruta);
    return primera ? { ruta: primera.ruta, propia: false } : null;
}

/** La ruta a la que hay que ir para el paso `i`, o null si ya se está ahí. */
export function rutaPendiente(pasos, i, location) {
    const pantalla = pantallaDe(pasos, i);
    if (!pantalla) return null;
    return (pantalla.propia ? !rutaCoincide(pantalla.ruta, location) : !mismaPagina(pantalla.ruta, location)) ? pantalla.ruta : null;
}

/**
 * La guía en la capa superior del navegador. Lo que se abre después ahí (la ventana de herramientas de un paso, un
 * menú) la tapaba: se oía la voz sin tarjeta ni foco. Cada vez que algo se abre, la guía vuelve arriba.
 */
export function useCapaGuia(raiz) {
    useLayoutEffect(() => { subirACapa(raiz.current); }, [raiz]);
    useEffect(() => {
        const alAbrir = (e) => {
            if (e.newState === 'open' && raiz.current && e.target !== raiz.current) volverArriba(raiz.current);
        };
        document.addEventListener('toggle', alAbrir, true);
        return () => document.removeEventListener('toggle', alAbrir, true);
    }, [raiz]);
}

/** Dónde van el foco y la tarjeta: sigue al elemento (scroll, tamaño, animaciones). `activa` false: queda donde estaba. */
export function usePosicion(objetivo, tarjeta, activa, extra) {
    const [pos, setPos] = useState(null);
    useEffect(() => {
        if (!activa) return undefined;
        let previo = '';
        const medir = () => {
            const t = tarjeta.current;
            const nuevo = ubicar(objetivo?.isConnected ? objetivo : null, t?.offsetWidth || 380, t?.offsetHeight || 240);
            const clave = JSON.stringify(nuevo);
            if (clave !== previo) { previo = clave; setPos(nuevo); }
        };
        medir();
        const id = setInterval(medir, 300);
        window.addEventListener('resize', medir);
        window.addEventListener('scroll', medir, true);
        return () => { clearInterval(id); window.removeEventListener('resize', medir); window.removeEventListener('scroll', medir, true); };
    }, [objetivo, tarjeta, activa, extra]);
    return pos;
}
