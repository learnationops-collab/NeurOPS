// Ancho real de un gráfico (para dibujarlo a escala 1:1, con textos parejos en cualquier pantalla) y el número
// que cuenta hasta su valor al cambiar.

import { useEffect, useRef, useState } from 'react';

export function useAncho(inicial = 720) {
    const ref = useRef(null);
    const [ancho, setAncho] = useState(inicial);
    useEffect(() => {
        const el = ref.current;
        if (!el || typeof ResizeObserver === 'undefined') return undefined;
        const ro = new ResizeObserver(([x]) => { const w = Math.round(x.contentRect.width); if (w > 0) setAncho(w); });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    return [ref, ancho];
}

const quieto = () => typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export function useContar(valor, ms = 650) {
    const [v, setV] = useState(valor);
    const desde = useRef(valor);
    useEffect(() => {
        if (quieto() || desde.current === valor) { desde.current = valor; setV(valor); return undefined; }
        const a = desde.current, t0 = performance.now();
        let id = 0;
        const paso = (t) => {
            const k = Math.min(1, (t - t0) / ms), x = a + (valor - a) * (1 - Math.pow(1 - k, 3));
            desde.current = x;
            setV(k < 1 ? Math.round(x) : valor);
            if (k < 1) id = requestAnimationFrame(paso); else desde.current = valor;
        };
        id = requestAnimationFrame(paso);
        return () => cancelAnimationFrame(id);
    }, [valor, ms]);
    return v;
}
