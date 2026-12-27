// El «atrás» del navegador (o del teléfono) vuelve un paso en vez de sacar al lead de la página. Cada paso hacia
// adelante suma una entrada al historial con su número (`rv`); volver desde la pantalla la descuenta.

import { useEffect, useRef } from 'react';

/**
 * activo: solo el link público. orden: número que crece con cada paso. puede: hay a dónde volver.
 * atras: vuelve un paso en la pantalla.
 */
export function useAtrasNavegador({ activo, orden, puede, atras }) {
    const prof = useRef(null), previo = useRef(orden), porNavegador = useRef(false), ultimo = useRef({ puede, atras });
    useEffect(() => { ultimo.current = { puede, atras }; });

    useEffect(() => {
        if (!activo) return undefined;
        prof.current = (window.history.state && window.history.state.rv) || 0;
        const fn = (e) => {
            const k = (e.state && e.state.rv) || 0;
            if (k === prof.current) return;
            // «Adelante»: se avanza respondiendo, no con el navegador.
            if (k > prof.current) { window.history.go(prof.current - k); return; }
            prof.current = k;
            if (ultimo.current.puede) { porNavegador.current = true; ultimo.current.atras(); }
            // Ya agendó o no hay paso anterior: sale de la página, como espera.
            else window.history.go(-(k + 1));
        };
        window.addEventListener('popstate', fn);
        return () => window.removeEventListener('popstate', fn);
    }, [activo]);

    useEffect(() => {
        const antes = previo.current;
        previo.current = orden;
        if (!activo || orden === antes) return;
        if (porNavegador.current) { porNavegador.current = false; return; }
        if (orden > antes) {
            prof.current += 1;
            window.history.pushState({ ...window.history.state, rv: prof.current }, '');
        } else if (prof.current > 0) {
            prof.current -= 1;
            window.history.back();
        }
    }, [activo, orden]);
}
