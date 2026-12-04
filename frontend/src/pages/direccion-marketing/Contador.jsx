import { useEffect, useRef, useState } from 'react';

const quieto = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Un número que sube desde 0 hasta `valor` al aparecer o cambiar; `formato(v)` lo escribe. Quieto con reduced-motion. */
const Contador = ({ valor, formato, duracion = 900 }) => {
    const [actual, setActual] = useState(() => (quieto() || valor == null ? valor : 0));
    const desde = useRef(0);
    useEffect(() => {
        if (valor == null || quieto()) return undefined;
        const inicio = performance.now();
        const origen = desde.current || 0;
        let id;
        const paso = (t) => {
            const p = Math.min(1, (t - inicio) / duracion);
            const e = 1 - Math.pow(1 - p, 4);
            setActual(origen + (valor - origen) * e);
            if (p < 1) id = requestAnimationFrame(paso);
            else desde.current = valor;
        };
        id = requestAnimationFrame(paso);
        return () => cancelAnimationFrame(id);
    }, [valor, duracion]);
    // Sin animación (o sin dato) se escribe el valor tal cual.
    return <span className="num">{formato(valor == null || quieto() ? valor : actual)}</span>;
};

export default Contador;
