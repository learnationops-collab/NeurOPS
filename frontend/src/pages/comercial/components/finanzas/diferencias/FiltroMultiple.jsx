import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

/**
 * El filtro de Diferencias (Mario, 04/12/2026): un desplegable, como antes, pero con varios tipos a la
 * vez. Arriba dos atajos (Pendientes, Todas) y abajo cada tipo con su punto de color, su cuenta y un
 * tilde que se prende y se apaga. El botón dice lo elegido. Cierra con Escape o tocando afuera.
 *
 * `atajos` y `opciones`: [{key, label, cuenta, color?, activo}]; `onAtajo(key)` y `onAlternar(key)`.
 */
const FiltroMultiple = ({ texto, cuenta, atajos, opciones, onAtajo, onAlternar }) => {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false); };
        const esc = (e) => { if (e.key === 'Escape') setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', esc);
        return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', esc); };
    }, [abierto]);

    const Item = ({ o, onClick, multiple }) => (
        <button type="button" role={multiple ? 'menuitemcheckbox' : 'menuitemradio'} aria-checked={o.activo}
            className={`fz-fm-op${o.activo ? ' is-on' : ''}`} style={o.color ? { '--c': o.color } : undefined} onClick={onClick}>
            {multiple && <i className="fz-fm-caja">{o.activo && <Check />}</i>}
            {o.color && <i className="fz-fm-punto" />}
            <span>{o.label}</span>
            <em>{o.cuenta}</em>
            {!multiple && o.activo && <Check className="fz-fm-tilde" />}
        </button>
    );

    return (
        <div className="fz-fm" ref={caja}>
            <button type="button" className="fz-fm-boton" aria-haspopup="menu" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
                <span>{texto}</span><em>{cuenta}</em><ChevronDown className="fz-fm-flecha" />
            </button>
            {abierto && (
                <div className="fz-fm-menu" role="menu">
                    {atajos.map((o) => <Item key={o.key} o={o} onClick={() => { onAtajo(o.key); setAbierto(false); }} />)}
                    <i className="fz-fm-sep" />
                    {opciones.map((o) => <Item key={o.key} o={o} multiple onClick={() => onAlternar(o.key)} />)}
                </div>
            )}
        </div>
    );
};

export default FiltroMultiple;
