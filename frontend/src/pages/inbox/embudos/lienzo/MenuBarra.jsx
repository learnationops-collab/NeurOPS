// Desplegable de la barra del lienzo (como el mockup ADR-W299): el embudo y el flujo se eligen en un menú, con
// sus acciones al pie, en lugar de pestañas y botones sueltos. `items`: {gr} es un título; {label, sub, on, onClick}.
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import useEnPantalla from '../../../../components/ui/useEnPantalla';

export default function MenuBarra({ boton, items, label }) {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    const pop = useEnPantalla();
    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false); };
        const tecla = (e) => { if (e.key === 'Escape') setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
    }, [abierto]);
    return (
        <div className="lz-vista" ref={caja}>
            <button type="button" className="lz-vista-b" aria-haspopup="menu" aria-expanded={abierto} aria-label={label} onClick={() => setAbierto((a) => !a)}>
                {boton}<ChevronDown size={14} className="lz-vista-fl" />
            </button>
            {abierto && (
                <div className="lz-vista-pop" ref={pop} role="menu">
                    {items.filter(Boolean).map((it, i) => (it.gr
                        ? <span key={`g${i}`} className="lz-vista-gr">{it.gr}</span>
                        : (
                            <button key={i} type="button" role="menuitem" className={`${it.on ? 'lz-on' : ''}${it.suave ? ' lz-vista-suave' : ''}`}
                                onClick={() => { setAbierto(false); it.onClick(); }}>
                                {it.icono}
                                <span className="lz-vista-op"><b>{it.label}</b>{it.sub && <small>{it.sub}</small>}</span>
                                {it.q != null && <span className="lz-vista-q">{it.q}</span>}
                            </button>
                        )))}
                </div>
            )}
        </div>
    );
}
