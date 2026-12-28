// Las piezas del Workshop «A Pista» (ADR-W688). Los nombres de clase son los de la maqueta de Mario (css/).
import { useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';

/** Un ícono de la línea: 18 px, o 15 px con `s`. Con `titulo` se lee; si no, es adorno. */
export function Ico({ de: Icono, s, className = '', titulo }) {
    return <Icono className={`i${s ? ' s' : ''}${className ? ` ${className}` : ''}`} strokeWidth={1.8} {...(titulo ? { role: 'img', 'aria-label': titulo } : { 'aria-hidden': true })} />;
}

/** El botón de la maqueta. `tono`: 'p' principal, 'g' sin borde. Solo ícono: `etiqueta` lo nombra y sale al pasar el mouse. */
export function Boton({ tono = '', Icono, icoClass, etiqueta, chico = true, className = '', children, ...resto }) {
    const solo = Icono && !children;
    return (
        <button type="button" className={`b${tono ? ` ${tono}` : ''}${solo ? ' ic' : ''}${className ? ` ${className}` : ''}`}
            {...(etiqueta ? { 'aria-label': etiqueta, 'data-tip': solo ? etiqueta : undefined } : {})} {...resto}>
            {Icono && <Ico de={Icono} s={chico} className={icoClass} />}{children}
        </button>
    );
}

/** Opciones en una barra: `ops` [[valor, texto, cuántos?]]. */
export function Grupo({ ops, valor, onCambio, nombre, lleno, className = '', disabled }) {
    return (
        <div className={`sg${lleno ? ' ll' : ''}${className ? ` ${className}` : ''}`} role="group" aria-label={nombre}>
            {ops.map(([v, texto, n]) => (
                <button key={String(v)} type="button" aria-pressed={v === valor} disabled={disabled} onClick={() => onCambio(v)}>
                    {texto}{n != null && <small>{n}</small>}
                </button>
            ))}
        </div>
    );
}

/** Lo mismo con su rótulo arriba. */
export const Campo = ({ rotulo, children }) => <div className="gr"><span>{rotulo}</span>{children}</div>;

export function Interruptor({ prendido, onCambio, etiqueta, disabled }) {
    return <button type="button" role="switch" className="sw" aria-checked={prendido} aria-label={etiqueta} disabled={disabled} onClick={() => onCambio(!prendido)} />;
}

/** Un menú que baja de su botón; se cierra afuera, con Escape o al elegir. */
export function Menu({ abierto, onCerrar, className = 'mn', etiqueta, children, ...resto }) {
    const caja = useRef(null);
    useEffect(() => {
        if (!abierto) return undefined;
        const antes = document.activeElement;
        const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onCerrar(); antes?.focus?.(); } };
        const nodo = caja.current?.parentElement;
        nodo?.addEventListener('keydown', tecla);
        return () => nodo?.removeEventListener('keydown', tecla);
    }, [abierto, onCerrar]);
    if (!abierto) return null;
    return <><div className="fon" onClick={onCerrar} /><div ref={caja} className={className} role="group" aria-label={etiqueta} {...resto}>{children}</div></>;
}

/** El botón grande que abre un menú de clases o de flujos: rótulo chico arriba y el elegido abajo. */
export function BotonMenu({ rotulo, valor, abierto, onClick, children }) {
    return (
        <button type="button" className="k-ws" aria-expanded={abierto} aria-haspopup="true" onClick={onClick}>
            {children}<span style={{ minWidth: 0 }}><small>{rotulo}</small><b className="el" style={{ display: 'block' }}>{valor}</b></span><Ico de={ChevronDown} />
        </button>
    );
}

export function Vacio({ Icono, titulo, detalle, children }) {
    return (
        <div className="vac" role="status">
            {Icono && <Ico de={Icono} />}<p><b>{titulo}</b>{detalle && <span className="t2">{detalle}</span>}</p>{children}
        </div>
    );
}

/** Lo que se ve mientras llegan los datos: bloques con la forma de lo que viene. */
export const Hueso = ({ alto = '100%', n = 1, className = '' }) => Array.from({ length: n }, (_, i) => <div key={i} className={`hue ${className}`} style={{ height: alto }} aria-hidden="true" />);

/** El texto de un mensaje como lo ve la persona: *esto* va en negrita. */
export function TextoWa({ texto }) {
    return (texto || '').split(/\*([^*\n]+)\*/).map((t, i) => (t ? <span key={i} style={{ fontWeight: i % 2 ? 700 : 500 }}>{t}</span> : null));
}

export const plural = (n, uno, varios = `${uno}s`) => `${n} ${n === 1 ? uno : varios}`;
