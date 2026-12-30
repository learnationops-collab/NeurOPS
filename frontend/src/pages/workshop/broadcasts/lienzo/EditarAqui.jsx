// Escribir un mensaje en su propia tarjeta del mapa. Lo que se toca acá adentro no arrastra la tarjeta.
import { useLayoutEffect, useRef } from 'react';
import Herramientas from '../Herramientas';

const nada = (e) => e.stopPropagation();

/** `foco`: un ref que dice si hay que poner el cursor al abrirla. `alMedir`: cuánto ocupan las herramientas, que el mapa suma al alto. */
export default function EditarAqui({ p, alto, foco, onCambio, alMedir }) {
    const [campo, pie] = [useRef(null), useRef(null)];
    useLayoutEffect(() => {
        if (foco.current) {
            foco.current = false;
            const c = campo.current;
            c.focus({ preventScroll: true });
            c.setSelectionRange(c.value.length, c.value.length);
        }
        const mide = () => pie.current && alMedir(pie.current.offsetHeight);
        mide();
        const mira = new ResizeObserver(mide);
        mira.observe(pie.current);
        return () => mira.disconnect();
    }, [alMedir, foco]);
    return (
        <div className="tj-ed" data-deshace onPointerDown={nada}>
            <textarea ref={campo} className="tj-t" style={{ height: alto }} aria-label={`Texto de «${p.n}»`} placeholder="Escribí el mensaje…" maxLength={1024} value={p.tx} onChange={(e) => onCambio(e.target.value)} />
            <div ref={pie}><Herramientas campo={campo} valor={p.tx} onCambio={onCambio} plegados /></div>
        </div>
    );
}
