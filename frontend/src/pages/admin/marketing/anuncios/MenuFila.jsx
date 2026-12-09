import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';

/**
 * El «⋯» de una fila de la tabla de Rendimiento (ADR-W458): sus acciones en un menú en vez de botones en la fila.
 * El menú va fijo en la ventana (dentro del `.dc-shell`) para que la caja de la tabla, que desplaza, no lo corte.
 * `acciones`: [{ key, label, Icono, onElegir }].
 */
const MenuFila = ({ nombre, acciones }) => {
    const [pos, setPos] = useState(null);
    const boton = useRef(null);
    const menu = useRef(null);

    useEffect(() => {
        if (!pos) return undefined;
        const cerrar = () => setPos(null);
        const fuera = (e) => { if (!menu.current?.contains(e.target) && !boton.current?.contains(e.target)) cerrar(); };
        const tecla = (e) => { if (e.key === 'Escape') { cerrar(); boton.current?.focus(); } };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        window.addEventListener('scroll', cerrar, true);
        window.addEventListener('resize', cerrar);
        menu.current?.querySelector('button')?.focus();
        return () => {
            document.removeEventListener('mousedown', fuera);
            document.removeEventListener('keydown', tecla);
            window.removeEventListener('scroll', cerrar, true);
            window.removeEventListener('resize', cerrar);
        };
    }, [pos]);

    const abrir = (e) => {
        e.stopPropagation();
        if (pos) { setPos(null); return; }
        const r = boton.current.getBoundingClientRect();
        setPos({ top: r.bottom + 4, right: window.innerWidth - r.right, destino: boton.current.closest('.dc-shell') || document.body });
    };

    return (
        <>
            <button type="button" ref={boton} className="ibtn ibtn--sm mk-mas" aria-haspopup="menu" aria-expanded={Boolean(pos)}
                aria-label={`Más acciones de ${nombre}`} title="Más acciones" onClick={abrir}>
                <MoreHorizontal aria-hidden="true" />
            </button>
            {pos && createPortal(
                <div ref={menu} className="menu mk-menu-fila" role="menu" aria-label={`Acciones de ${nombre}`}
                    style={{ top: pos.top, right: pos.right }}>
                    {acciones.map(({ key, label, Icono, onElegir }) => (
                        <button key={key} type="button" className="menu-item" role="menuitem"
                            onClick={() => { setPos(null); onElegir(); }}>
                            {Icono && <Icono size={14} aria-hidden="true" />}
                            <span className="trunc">{label}</span>
                        </button>
                    ))}
                </div>, pos.destino)}
        </>
    );
};

export default MenuFila;
