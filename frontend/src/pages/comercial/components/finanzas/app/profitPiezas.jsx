import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { Button, InputGroup, Modal, ModalHeader } from '../../../../../components/standard';
import { verMonto } from './montos';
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

export const Ventana = ({ id, icono, titulo, subtitulo, onCerrar, onGuardar, guardar, pie, clase, children }) => (
    <Modal onClose={onCerrar} labelledBy={id} className={`pfe${clase ? ` ${clase}` : ''}`}>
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

export const money0 = (n) => verMonto(n, 0);
export const ETIQUETA = 0.09; // un tramo más angosto que esto no lleva texto: va en la línea de abajo

export const Editar = ({ que, onEditar }) => (
    <button type="button" className="pfh-ed" aria-label={`Editar ${que}`} title={`Editar ${que}`} onClick={onEditar}><Pencil /></button>
);

/**
 * Cada tramo crece según su parte de la escala, así la suma nunca se pasa del ancho (un tramo chico con
 * relleno empujaba al último afuera). Se tocan (Mario, 24/12/2026): el elegido queda marcado y el resto baja.
 */
/** `previo`: la parte vacía de la escala antes del primer tramo (una cuenta que resta desde la derecha). */
export const Barra = ({ items, escala, hueco, previo = 0, w, elegido, onElegir, fmt = money0 }) => (
    <div className={`pfh-bar${elegido ? ' hay' : ''}`}>
        {previo > 0 && <div className="pfh-sg" style={{ flexGrow: (previo / escala) * w }} />}
        {items.filter((x) => x.v > 0).map((x) => {
            const parte = x.v / escala;
            return (
                <button key={x.n} type="button" className={`pfh-sg${parte > ETIQUETA ? '' : ' chico'}${elegido === x.n ? ' on' : ''}`}
                    aria-pressed={elegido === x.n} aria-label={`${x.n} ${fmt === money0 ? verMonto(x.v) : fmt(x.v)}`} title={`${x.n} ${fmt === money0 ? verMonto(x.v) : fmt(x.v)}`}
                    onClick={() => onElegir?.(x.n)} style={{ flexGrow: parte * w, '--c': x.c }}>
                    {parte > ETIQUETA && <><small>{x.n}</small><strong>{fmt(x.v)}</strong></>}
                </button>
            );
        })}
        {hueco && <div className={`pfh-sg ${hueco.clase}`} title={hueco.t} style={{ flexGrow: (hueco.v / escala) * w }} />}
    </div>
);

const porciento = (v, total) => (total ? `${((v / total) * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })} %` : '');

/** Todo lo que compone la barra, con nombre y monto: al tocar uno dice qué parte es y de qué está hecho (`d`). */
export const Leyenda = ({ items, total, elegido, onElegir, fmt = verMonto, children }) => (
    <div className="pfh-ley">
        {items.map((x) => {
            const on = elegido === x.n;
            return (
                <button key={x.n} type="button" className={`pfh-ch${on ? ' on' : ''}`} aria-pressed={on} style={{ '--c': x.c }} onClick={() => onElegir(x.n)}>
                    <i aria-hidden="true" /><span>{x.n}</span><b>{fmt(x.v)}</b>
                    {on && <em>{[porciento(x.v, total), x.d].filter(Boolean).join(' · ')}</em>}
                </button>
            );
        })}
        {children}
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
