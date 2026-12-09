// El borde derecho de un encabezado de las Comparativas (ADR-W447): arrastrarlo achica o agranda la columna, con las
// flechas del teclado va de a 16px y con doble clic vuelve a su ancho. El ancho queda guardado para quien mira.
import { useState } from 'react';

export default function Via({ k, etiqueta, onAncho }) {
    const [on, setOn] = useState(false);
    const anchoActual = (el) => el.parentElement.getBoundingClientRect().width;

    const empezar = (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const desde = e.clientX;
        const ancho = anchoActual(e.currentTarget);
        let cuadro = null;
        setOn(true);
        document.body.classList.add('ctab-ajustando');
        const mover = (ev) => {
            if (cuadro) cancelAnimationFrame(cuadro);
            cuadro = requestAnimationFrame(() => onAncho(k, ancho + ev.clientX - desde));
        };
        const soltar = () => {
            setOn(false);
            document.body.classList.remove('ctab-ajustando');
            window.removeEventListener('pointermove', mover);
            window.removeEventListener('pointerup', soltar);
        };
        window.addEventListener('pointermove', mover);
        window.addEventListener('pointerup', soltar);
    };

    const teclado = (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        onAncho(k, anchoActual(e.currentTarget) + (e.key === 'ArrowRight' ? 16 : -16));
    };

    return (
        <span role="separator" aria-orientation="vertical" aria-label={`Ancho de ${etiqueta}`} tabIndex={0}
            className={`ctab-via${on ? ' ctab-via--on' : ''}`} onPointerDown={empezar} onKeyDown={teclado}
            onDoubleClick={() => onAncho(k, null)} onClick={(e) => e.stopPropagation()} />
    );
}
