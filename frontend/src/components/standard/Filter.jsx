// El Filtro por secciones (el del Inbox, ADR-W254, hecho bloque estándar en ADR-W601): un botón «Filtro» con cuántos
// quedan y un punto por filtro puesto; al abrirlo, arriba lo puesto en chips con su ×, a la izquierda las secciones
// (con lo elegido debajo de su nombre) y a la derecha la sección abierta, que arma la pantalla (`children`). Al pie,
// Limpiar y un texto. Se cierra con clic afuera o Escape.
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import useEnPantalla from '../ui/useEnPantalla';
import { Button } from './Button';
import { Chip } from './Feedback';

const Icono = () => (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" />
    </svg>
);

/**
 * `count`: el número del botón (cuántos quedan). `active`: cuántos filtros hay puestos (los puntos).
 * `summary`: [{ key, text, onRemove }]. `sections`: [{ key, label, value, count }] (`value`: lo elegido, debajo del
 * nombre). `section` / `onSection`: la abierta. `onClear`: Limpiar. `footer`: el texto del pie. `tip`: el tooltip.
 */
export function FilterMenu({ label = 'Filtro', count, active = 0, summary = [], sections, section, onSection, onClear,
    footer, tip, className, children }) {
    const [open, setOpen] = useState(false);
    const caja = useRef(null);
    const pop = useEnPantalla();

    useEffect(() => {
        if (!open) return undefined;
        const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setOpen(false); };
        const tecla = (e) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
    }, [open]);

    return (
        <div className={clsx('ui-filter', className)} ref={caja}>
            <button type="button" className={clsx('ui-filter__btn', active > 0 && 'ui-filter__btn--on')} aria-expanded={open}
                aria-haspopup="dialog" data-tip={tip} onClick={() => setOpen((a) => !a)}>
                <Icono />{label}
                {count != null && <span className="ui-filter__n" key={count}>{count}</span>}
                {active > 0 && (
                    <span className="ui-filter__dots" aria-hidden="true">
                        {Array.from({ length: Math.min(active, 4) }, (_, i) => <i key={i} />)}
                    </span>
                )}
            </button>
            {open && (
                <div className="ui-filter__pop" ref={pop} role="dialog" aria-label={label}>
                    {summary.length > 0 && (
                        <div className="ui-filter__summary" aria-label="Filtros puestos">
                            {summary.map((p) => (
                                <Chip key={p.key} subtle as="button" color="var(--ui-brand)" aria-label={`Sacar «${p.text}»`} onClick={p.onRemove}>
                                    {p.text}<span aria-hidden="true">×</span>
                                </Chip>
                            ))}
                        </div>
                    )}
                    <nav className="ui-filter__secs" aria-label="Secciones del filtro">
                        {sections.map((s) => (
                            <button key={s.key} type="button" className={clsx('ui-filter__sec', section === s.key && 'ui-filter__sec--on')}
                                aria-current={section === s.key ? 'true' : undefined} onClick={() => onSection(s.key)}>
                                <span className="ui-filter__sec-t">
                                    <span>{s.label}</span>
                                    {s.value && <small>{s.value}</small>}
                                </span>
                                {s.count > 0 && <span className="ui-filter__sec-n">{s.count}</span>}
                            </button>
                        ))}
                    </nav>
                    <div className="ui-filter__panel">{children}</div>
                    <div className="ui-filter__foot">
                        {onClear && <Button variant="ghost" disabled={!active} onClick={onClear}>Limpiar</Button>}
                        {footer && <span className="ui-filter__foot-t">{footer}</span>}
                    </div>
                </div>
            )}
        </div>
    );
}

// Un grupo de la sección abierta: título, ayuda y opciones.
export function FilterGroup({ title, help, children }) {
    return (
        <div className="ui-filter__group">
            <span className="ui-filter__group-t">{title}</span>
            {help && <p className="ui-filter__group-h">{help}</p>}
            {children}
        </div>
    );
}

// Opciones en chips, una a la vez: [{ value, label, count, color }]. Tocar la elegida la saca (`onChange(null)`), salvo
// con `required`.
export function FilterOptions({ value, options, onChange, required = false }) {
    return (
        <div className="ui-filter__chips">
            {options.map((o) => (
                <Chip key={String(o.value)} as="button" color={o.color} aria-pressed={value === o.value}
                    onClick={() => onChange(value === o.value && !required ? null : o.value)}>
                    {o.label}{o.count != null && <span className="ui-filter__ct">{o.count}</span>}
                </Chip>
            ))}
        </div>
    );
}
