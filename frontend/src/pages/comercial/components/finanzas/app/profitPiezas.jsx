import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { Button, InputGroup, Modal, ModalHeader } from '../../../../../components/standard';
import { money } from './modelo';
import { tween, wait } from './piezas';

/**
 * Piezas de Profit compartidas por sus pestañas (07/12/2026): las ventanas de edición, el lápiz y la
 * barra a escala del diseño híbrido (un tramo por cuenta o gasto, con su hueco rayado).
 */
export const coma = (x) => String(x ?? 0).replace('.', ',');

export const Lapiz = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></svg>
);

export const Monto = ({ valor, onCambio, rotulo }) => (
    <InputGroup prefix="$" className="pfe-monto">
        <input inputMode="decimal" value={valor} aria-label={rotulo} onChange={(e) => onCambio(e.target.value)} />
    </InputGroup>
);

export const Ventana = ({ id, icono, titulo, subtitulo, onCerrar, onGuardar, guardar, pie, children }) => (
    <Modal onClose={onCerrar} labelledBy={id} className="pfe">
        <form onSubmit={(e) => { e.preventDefault(); onGuardar(); }} className="pfe-form">
            <ModalHeader title={titulo} subtitle={subtitulo} icon={icono} titleId={id} onClose={onCerrar} />
            {children}
            <div className="pfe-pie">
                <span className="pfe-total">{pie}</span>
                <Button type="button" onClick={onCerrar}>Cancelar</Button>
                <Button type="submit" variant="primary">{guardar}</Button>
            </div>
        </form>
    </Modal>
);

/** Hay saldos cargados: la foto del mes puede existir solo con el plan de «Mes actual». */
export const tieneSaldos = (foto) => !!foto && Object.keys(foto.accounts || {}).length > 0;

export const money0 = (n) => money(n, 0);
export const ETIQUETA = 0.09; // un tramo más angosto que esto no lleva texto: va en la línea de abajo

export const Editar = ({ que, onEditar }) => (
    <button type="button" className="pfh-ed" aria-label={`Editar ${que}`} title={`Editar ${que}`} onClick={onEditar}><Pencil /></button>
);

export const Barra = ({ items, escala, hueco, w }) => (
    <div className="pfh-bar">
        {items.filter((x) => x.v > 0).map((x, i) => (
            <div key={x.n} className="pfh-sg" title={`${x.n} ${money(x.v)}`}
                style={{ width: `${(x.v / escala) * 100 * w}%`, '--c': x.c, '--d': `${i * 60}ms` }}>
                {x.v / escala > ETIQUETA && <><small>{x.n}</small><strong>{money0(x.v)}</strong></>}
            </div>
        ))}
        {hueco && <div className={`pfh-sg ${hueco.clase}`} title={hueco.t} style={{ width: `${(hueco.v / escala) * 100 * w}%` }} />}
    </div>
);


/** De 0 a 1 en 1,4 s al montar y cada vez que cambia `vuelta` (el botón de ver de nuevo). */
export const useAnimacion = (vuelta) => {
    const [w, setW] = useState(0);
    useEffect(() => {
        let vivo = true;
        (async () => { setW(0); await wait(200); if (vivo) await tween(1400, (x) => vivo && setW(x)); })();
        return () => { vivo = false; };
    }, [vuelta]);
    return w;
};
