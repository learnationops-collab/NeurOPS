// Un número que cuenta hasta su valor nuevo cada vez que cambia (la audiencia que crece con cada lista).
import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';

export default function CuentaAnimada({ valor }) {
    const reducir = useReducedMotion();
    const [visto, setVisto] = useState(valor);
    const desde = useRef(valor);
    useEffect(() => {
        if (reducir) { setVisto(valor); desde.current = valor; return undefined; }
        const ctrl = animate(desde.current, valor, {
            duration: 0.9, ease: [0.16, 1, 0.3, 1],
            onUpdate: (v) => setVisto(Math.round(v)),
            onComplete: () => { desde.current = valor; },
        });
        return () => { desde.current = valor; ctrl.stop(); };
    }, [valor, reducir]);
    return <>{visto.toLocaleString('es-AR')}</>;
}
