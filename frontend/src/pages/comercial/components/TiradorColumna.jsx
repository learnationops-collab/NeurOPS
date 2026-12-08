import { useState } from 'react';

/**
 * El tirador del borde derecho de un encabezado (ADR-W440, como en Learnation Marketing): arrastrarlo cambia el ancho de
 * la columna, que queda guardado para quien mira. Se mide la celda al empezar y se manda el ancho nuevo a cada cuadro.
 */
const Tirador = ({ col, onAncho }) => {
    const [on, setOn] = useState(false);
    const empezar = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const celda = e.currentTarget.parentElement;
        const tabla = celda.closest('.tabla');
        const desde = e.clientX;
        const ancho = celda.getBoundingClientRect().width;
        let cuadro = null;
        setOn(true);
        tabla?.classList.add('tabla--ajustando');
        const mover = (ev) => {
            if (cuadro) cancelAnimationFrame(cuadro);
            cuadro = requestAnimationFrame(() => onAncho(col.key, ancho + ev.clientX - desde));
        };
        const soltar = () => {
            setOn(false);
            tabla?.classList.remove('tabla--ajustando');
            window.removeEventListener('pointermove', mover);
            window.removeEventListener('pointerup', soltar);
        };
        window.addEventListener('pointermove', mover);
        window.addEventListener('pointerup', soltar);
    };
    return <span className={`cab-via${on ? ' cab-via--on' : ''}`} onPointerDown={empezar} aria-hidden="true" />;
};

export default Tirador;
