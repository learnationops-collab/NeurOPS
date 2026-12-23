// Las filas de la bandeja, dibujadas de a tramos (bug #57): una etapa como Conexión tiene miles y dibujarlas todas
// trababa la página. Al acercarse al final de lo dibujado se suma otro tramo; la elegida siempre está, con las que
// siguen, para que las flechas y «Siguiente» no se queden sin fila. Montar con `key` = filtro: al cambiar, vuelve a empezar.
import { useEffect, useRef, useState } from 'react';
import Fila from './Fila';

const TRAMO = 60;

function Final({ onVer }) {
    const ref = useRef(null);
    useEffect(() => {
        const el = ref.current;
        const ojo = new IntersectionObserver(([e]) => { if (e.isIntersecting) onVer(); }, { root: el.closest('ul'), rootMargin: '800px 0px' });
        ojo.observe(el);
        return () => ojo.disconnect();
    }, [onVer]);
    return <li ref={ref} aria-hidden="true" style={{ height: 1 }} />;
}

export default function Filas({ visibles, elegida, marcadas, borradores, ...fila }) {
    const [cuantas, setCuantas] = useState(TRAMO);
    const i = elegida ? visibles.findIndex((c) => c.id === elegida) : -1;
    const hasta = Math.max(cuantas, i + 1 + TRAMO / 2);
    const mas = useRef(null);
    mas.current = () => setCuantas(hasta + TRAMO);
    const [ver] = useState(() => () => mas.current());
    return (
        <ul>
            {visibles.slice(0, hasta).map((c) => (
                <Fila key={c.id} c={c} elegida={elegida === c.id} marcada={marcadas.includes(c.id)} borrador={borradores[c.id]} {...fila} />
            ))}
            {/* La `key` lo vuelve a montar con cada tramo: si sigue a la vista, pide el siguiente. */}
            {hasta < visibles.length && <Final key={hasta} onVer={ver} />}
        </ul>
    );
}
