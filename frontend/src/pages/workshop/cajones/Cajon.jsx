// El panel que entra por la derecha. Va sobre todo, el dock incluido; se cierra con Escape, afuera o con la cruz.
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Boton } from '../piezas';

const FOCO = 'button:not(:disabled),input:not(:disabled),textarea,select,a[href],summary,[tabindex]:not([tabindex="-1"])';

export default function Cajon({ titulo, onCerrar, children, ancho }) {
    const caja = useRef(null);
    const cerrar = useRef(onCerrar);
    cerrar.current = onCerrar;
    const id = useId();
    useEffect(() => {
        const antes = document.activeElement;
        const nodo = caja.current;
        (nodo.querySelector('[data-foco]') || nodo).focus();
        document.body.classList.add('wk-quieto');
        return () => { document.body.classList.remove('wk-quieto'); antes?.focus?.(); };
    }, []);
    const tecla = (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); cerrar.current(); return; }
        if (e.key !== 'Tab') return;
        const todos = [...caja.current.querySelectorAll(FOCO)].filter((x) => x.offsetParent);
        const [primero, ultimo] = [todos[0], todos[todos.length - 1]];
        if (e.shiftKey ? [primero, caja.current].includes(document.activeElement) : document.activeElement === ultimo) { e.preventDefault(); (e.shiftKey ? ultimo : primero)?.focus(); }
    };
    return createPortal(
        <div className="wk wk-capa">
            <div className="dr" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
                <section ref={caja} className="sc" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} onKeyDown={tecla} style={ancho ? { width: `min(${ancho}px, 100%)` } : undefined}>
                    <header className="f"><h2 id={id}>{titulo}</h2><Boton tono="g" Icono={X} chico={false} etiqueta="Cerrar" onClick={onCerrar} /></header>
                    {children}
                </section>
            </div>
        </div>, document.body);
}
