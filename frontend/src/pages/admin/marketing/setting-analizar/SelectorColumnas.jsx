import { useEffect, useId, useRef, useState } from 'react';
import { Check, Columns } from 'lucide-react';

/** Qué columnas se ven: un botón que abre la lista para prender y apagar cada una. `col`: lo de `useColumnas`. */
const SelectorColumnas = ({ columnas, col }) => {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    const id = useId();
    const ocultas = col.ocultas.length;

    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false); };
        const tecla = (e) => { if (e.key === 'Escape') setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
    }, [abierto]);

    return (
        <div className="sa-selcol" ref={caja}>
            <button type="button" className={`sa-icono${ocultas ? ' sa-icono--on' : ''}`} aria-expanded={abierto} aria-controls={id}
                onClick={() => setAbierto((a) => !a)} title="Elegir columnas" aria-label="Elegir columnas">
                <Columns size={15} aria-hidden="true" />
                {ocultas > 0 && <span className="sa-icono-n">{ocultas}</span>}
            </button>
            {abierto && (
                <div className="sa-selcol-pop" id={id} role="group" aria-label="Columnas que se ven">
                    {columnas.map((x, i) => {
                        const on = !col.ocultas.includes(x.key);
                        const Icono = x.Icono;
                        return (
                            <label key={x.key} className="sa-selcol-op" style={{ '--i': i }}>
                                <input type="checkbox" checked={on} onChange={() => col.alternarOculta(x.key)}
                                    disabled={on && col.visibles.length === 1} />
                                <span className="sa-selcol-check" aria-hidden="true"><Check size={12} strokeWidth={3} /></span>
                                <span className="sa-selcol-ico" aria-hidden="true">{Icono ? <Icono size={14} /> : <b>$</b>}</span>
                                {x.rot}
                            </label>
                        );
                    })}
                    {ocultas > 0 && <button type="button" className="sa-selcol-todas" onClick={col.mostrarTodas}>Mostrar todas</button>}
                </div>
            )}
        </div>
    );
};

export default SelectorColumnas;
