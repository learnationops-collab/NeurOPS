import { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Button, Chip } from '../../../../components/standard';

/**
 * El Filtro de Marketing (ADR-W456), como el de la bandeja de Inbox (ADR-W254): un solo botón en la cabecera que abre
 * las secciones a la izquierda (con lo elegido debajo de su nombre) y la abierta a la derecha. `secciones`:
 * [{ key, label, eleg?, n?, contenido }]; `n` cuenta lo que se apartó de lo de siempre. `texto`: lo que se ve en el
 * botón (el período). `onLimpiar`: vuelve todo a lo de siempre.
 */
const FiltroCabecera = ({ secciones, texto = null, onLimpiar = null }) => {
    const [abierto, setAbierto] = useState(false);
    const [sec, setSec] = useState(secciones[0]?.key);
    const caja = useRef(null);
    const activa = secciones.find((s) => s.key === sec) || secciones[0];
    const n = secciones.reduce((s, x) => s + (x.n || 0), 0);

    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false); };
        const tecla = (e) => { if (e.key === 'Escape') setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
    }, [abierto]);

    return (
        <div className="mku-filtro" ref={caja}>
            <button type="button" className={`mku-filtro-btn${n ? ' mku-filtro-btn--activo' : ''}`} aria-expanded={abierto} aria-haspopup="dialog"
                onClick={() => setAbierto((a) => !a)}>
                <SlidersHorizontal size={15} aria-hidden="true" />
                Filtro
                {texto && <span className="mku-filtro-texto">{texto}</span>}
                {n > 0 && <span className="mku-filtro-n">{n}</span>}
            </button>
            {abierto && activa && (
                <div className="mku-filtro-pop" role="dialog" aria-label="Filtro">
                    <nav className="mku-filtro-secs" aria-label="Secciones del filtro">
                        {secciones.map((s) => (
                            <button key={s.key} type="button" className={`mku-filtro-sec${s.key === activa.key ? ' mku-filtro-sec--on' : ''}`}
                                aria-current={s.key === activa.key ? 'true' : undefined} onClick={() => setSec(s.key)}>
                                <span className="mku-filtro-sec-t"><span>{s.label}</span>{s.eleg && <small>{s.eleg}</small>}</span>
                                {s.n > 0 && <span className="mku-filtro-sec-n">{s.n}</span>}
                            </button>
                        ))}
                    </nav>
                    <div className="mku-filtro-panel">{activa.contenido}</div>
                    {onLimpiar && (
                        <div className="mku-filtro-pie">
                            <Button variant="ghost" disabled={!n} onClick={onLimpiar}>Limpiar</Button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

/** Un grupo de opciones dentro de una sección: su título, una ayuda y lo que va adentro. */
export const Grupo = ({ titulo, ayuda = null, children }) => (
    <div className="mku-filtro-grupo">
        <span className="t-rotulo">{titulo}</span>
        {ayuda && <p className="t-cap mut">{ayuda}</p>}
        {children}
    </div>
);

/** Una opción a la vez, en chips. `opciones`: [{ value, label }]. */
export const Opciones = ({ valor, opciones, onElegir }) => (
    <div className="mku-filtro-chips">
        {opciones.map((o) => (
            <Chip key={String(o.value)} as="button" type="button" aria-pressed={valor === o.value} onClick={() => onElegir(o.value)}>
                {o.label}
            </Chip>
        ))}
    </div>
);

/** Prendido o apagado, en un chip (van dentro de `.mku-filtro-chips`). */
export const Alternar = ({ on, onCambiar, children }) => (
    <Chip as="button" type="button" aria-pressed={on} onClick={() => onCambiar(!on)}>{children}</Chip>
);

export default FiltroCabecera;
