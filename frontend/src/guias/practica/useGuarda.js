// Con ayuda, solo responde lo resaltado: lo demás de la pantalla no se toca y la tarjeta avisa con un movimiento.
// Si lo resaltado no está (la pantalla carga, se cerró una ventana), no se frena nada: nadie queda trabado.
import { useEffect, useRef } from 'react';

const MOVERSE = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', 'Shift']);
const PUNTERO = ['pointerdown', 'mousedown', 'click', 'dblclick'];

/** `libre`: no frena nada, solo avisa `onToca` (se trabaja en la cuenta real). `actual()`: el elemento resaltado o null. `raiz`: la capa de la guía. `onToca`: tocó lo resaltado. */
export default function useGuarda({ activa, libre = false, actual, raiz, onToca, onFuera }) {
    const f = useRef({});
    f.current = { actual, onToca, onFuera };
    useEffect(() => {
        if (!activa) return undefined;
        const frenar = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
        const puntero = (e) => {
            if (!e.isTrusted) return; // los clics que hace la propia guía
            // En la tarjeta: que un globo o un menú de la pantalla no lo tome como un clic afuera y se cierre.
            if (raiz.current?.contains(e.target)) { if (e.type !== 'click') e.stopPropagation(); return; }
            const el = f.current.actual();
            if (!el) return;
            if (el.contains(e.target)) { if (e.type === 'click') f.current.onToca(); return; }
            if (libre) return;
            frenar(e);
            if (e.type === 'click') f.current.onFuera();
        };
        const tecla = (e) => {
            if (libre) return;
            // Escape cerraría lo que el paso necesita abierto.
            if (e.key === 'Escape') { frenar(e); return; }
            if (raiz.current?.contains(e.target) || MOVERSE.has(e.key)) return;
            const el = f.current.actual();
            if (el && !el.contains(e.target)) frenar(e);
        };
        PUNTERO.forEach((t) => window.addEventListener(t, puntero, true));
        window.addEventListener('keydown', tecla, true);
        return () => {
            PUNTERO.forEach((t) => window.removeEventListener(t, puntero, true));
            window.removeEventListener('keydown', tecla, true);
        };
    }, [activa, libre, raiz]);
}
