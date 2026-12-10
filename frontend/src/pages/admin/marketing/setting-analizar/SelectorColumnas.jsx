import { useEffect, useId, useRef, useState } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import { Check, Columns, GripVertical } from 'lucide-react';

/** Una columna de la lista: el agarre la mueve (mouse o flechas), el resto la prende y la apaga. */
const Opcion = ({ x, col, i, total }) => {
    const controles = useDragControls();
    const on = !col.ocultas.includes(x.key);
    const Icono = x.Icono;
    const mover = (paso) => {
        const vecina = col.orden[i + paso];
        if (vecina) col.moverA(x.key, vecina);
    };
    return (
        <Reorder.Item value={x.key} dragListener={false} dragControls={controles} className="sa-selcol-op" style={{ '--i': i }}
            whileDrag={{ scale: 1.03, boxShadow: '0 12px 28px rgba(0,0,0,.45)', zIndex: 2 }}>
            <button type="button" className="sa-selcol-grip" aria-label={`Mover ${x.rot} (flechas arriba y abajo)`} title="Arrastrá para ordenar"
                onPointerDown={(e) => { e.preventDefault(); controles.start(e); }}
                onKeyDown={(e) => {
                    if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); mover(-1); }
                    if (e.key === 'ArrowDown' && i < total - 1) { e.preventDefault(); mover(1); }
                }}>
                <GripVertical size={14} aria-hidden="true" />
            </button>
            <label className="sa-selcol-lab">
                <input type="checkbox" checked={on} onChange={() => col.alternarOculta(x.key)} disabled={on && col.visibles.length === 1} />
                <span className="sa-selcol-check" aria-hidden="true"><Check size={12} strokeWidth={3} /></span>
                <span className="sa-selcol-ico" aria-hidden="true">{Icono ? <Icono size={14} /> : <b>$</b>}</span>
                {x.rot}
            </label>
        </Reorder.Item>
    );
};

/** Qué columnas se ven y en qué orden: un botón que abre la lista; se tilda para ver y se arrastra para ordenar. `col`: lo de `useColumnas`. */
const SelectorColumnas = ({ columnas, col }) => {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    const id = useId();
    const ocultas = col.ocultas.length;
    const porKey = Object.fromEntries(columnas.map((x) => [x.key, x]));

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
                onClick={() => setAbierto((a) => !a)} title="Columnas: cuáles y en qué orden" aria-label="Elegir y ordenar columnas">
                <Columns size={15} aria-hidden="true" />
                {ocultas > 0 && <span className="sa-icono-n">{ocultas}</span>}
            </button>
            {abierto && (
                <div className="sa-selcol-pop" id={id} role="group" aria-label="Columnas que se ven y su orden">
                    <Reorder.Group axis="y" values={col.orden} onReorder={col.fijarOrden} className="sa-selcol-lista" as="ul">
                        {col.orden.map((k, i) => porKey[k] && <Opcion key={k} x={porKey[k]} col={col} i={i} total={col.orden.length} />)}
                    </Reorder.Group>
                    {ocultas > 0 && <button type="button" className="sa-selcol-todas" onClick={col.mostrarTodas}>Mostrar todas</button>}
                </div>
            )}
        </div>
    );
};

export default SelectorColumnas;
