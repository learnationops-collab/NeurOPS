import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, X } from 'lucide-react';
import { subirACapa } from '../../../../../components/standard';

/** Un renglón del panel: ícono, nombre y a la derecha su valor (abre otra vista) o su tilde (se elige). */
export function Renglon({ icono, color, label, valor, marcado, plano, onClick }) {
    const elige = marcado != null;
    return (
        <button type="button" className={`prd-ren${plano ? ' is-plano' : ''}`} {...(elige ? { role: 'menuitemradio', 'aria-checked': marcado } : { role: 'menuitem' })} onClick={onClick}>
            {icono && <i style={{ color }}>{icono}</i>}
            <span>{label}</span>
            {valor != null && <small>{valor}</small>}
            {elige ? marcado && <Check size={14} aria-hidden="true" /> : !plano && <ChevronRight size={14} aria-hidden="true" />}
        </button>
    );
}
export const Corte = ({ children }) => (children ? <h5 className="prd-ren__titulo">{children}</h5> : <hr className="prd-ren__corte" />);

/** Un panel que cuelga de su botón, en la capa de arriba. `boton(props)` lo dibuja; `children(cerrar)`, lo de adentro. */
export default function Panel({ boton, titulo, onVolver, onCerrado, ancho = 300, children }) {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    const panel = useRef(null);
    const cerrar = () => { setAbierto(false); onCerrado?.(); };
    const alCerrar = useRef(cerrar);
    useEffect(() => { alCerrar.current = cerrar; });
    useLayoutEffect(() => {
        const el = panel.current;
        if (!abierto || !el) return;
        subirACapa(el);
        const r = caja.current.getBoundingClientRect();
        el.style.top = `${r.bottom + 8}px`;
        el.style.left = `${Math.max(12, Math.min(r.right - el.offsetWidth, window.innerWidth - el.offsetWidth - 12))}px`;
    }, [abierto]);
    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (!caja.current?.contains(e.target) && !e.target.closest?.('.ui-select__pop')) alCerrar.current(); };
        const tecla = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) alCerrar.current(); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
    }, [abierto]);
    return (
        <span className="prd-ajustes" ref={caja}>
            {boton({ 'aria-expanded': abierto, 'aria-haspopup': 'menu', onClick: () => (abierto ? cerrar() : setAbierto(true)) })}
            {abierto && (
                <div className="prd-panel" ref={panel} role="menu" aria-label={titulo} style={{ width: `min(${ancho}px, calc(100vw - 24px))` }}>
                    <header>
                        {onVolver && <button type="button" aria-label="Volver" onClick={onVolver}><ArrowLeft size={15} aria-hidden="true" /></button>}
                        <h4>{titulo}</h4>
                        <button type="button" aria-label="Cerrar" onClick={cerrar}><X size={15} aria-hidden="true" /></button>
                    </header>
                    <div className="prd-panel__lista">{children(cerrar)}</div>
                </div>
            )}
        </span>
    );
}
