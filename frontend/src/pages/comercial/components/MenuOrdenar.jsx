import React from 'react';
import { ArrowDown, ArrowDownUp, ArrowUp, ChevronDown } from 'lucide-react';
import { useEnPantalla } from '../../../components/ui/useEnPantalla';
import { GRUPOS_ORDEN, grupoDe, sentidoDe } from './ordenFilas';
import './barraRevisar.css';

/**
 * "Ordenar" de la barra de Revisar: el mismo orden que los encabezados de la tabla, pero también
 * para las tarjetas y para el celular, donde el encabezado no se ve.
 *
 * Las columnas van agrupadas (Fechas, Cantidades, Estado, Personas, Lead) y cada una ofrece sus dos
 * direcciones dichas con palabras según lo que ordena (Mario, 12/12/2026): «Más próxima» y «Más lejana»
 * para la reunión, «Más reciente» y «Más antigua» para cuándo se agendó, «Mayor» y «Menor», «A → Z».
 * Tocar el nombre elige la dirección de siempre (`sentidoDe(col).inicial`); tocar una dirección, esa.
 * "Orden de la tabla" vuelve al del backend. El estado del orden y del menú abierto viven en `Revisar`.
 */
const MenuOrdenar = ({ ordenables, orden, abierto, onAlternar, onElegir }) => {
    const enPantalla = useEnPantalla();
    if (!ordenables.length) return null;
    const activa = ordenables.find(c => c.key === orden?.key) || null;
    const sentidoActivo = activa ? sentidoDe(activa) : null;
    const grupos = GRUPOS_ORDEN.map(g => [g, ordenables.filter(c => grupoDe(c) === g)]).filter(([, cs]) => cs.length);

    return (
        <div style={{ position: 'relative' }}>
            <button type="button" className={`pastilla${activa ? ' pastilla--on' : ''}`}
                aria-expanded={abierto} aria-haspopup="menu" onClick={onAlternar}
                title={activa ? `${activa.ordenLabel || activa.header}: ${sentidoActivo[orden.dir]}` : undefined}>
                <ArrowDownUp size={15} />
                {activa ? (
                    <>
                        <span className="trunc">{activa.header || activa.ordenLabel}</span>
                        <span className="orden-pista">{sentidoActivo.corto[orden.dir]}</span>
                    </>
                ) : 'Ordenar'}
                <ChevronDown size={14} />
            </button>
            {abierto && (
                <div ref={enPantalla} className="menu menu--orden" role="menu" aria-label="Ordenar por">
                    <button type="button" className="menu-item" role="menuitemradio" aria-checked={!activa}
                        onClick={() => onElegir(null)}>
                        <span className="trunc">Orden de la tabla</span>
                    </button>
                    {grupos.map(([g, cs]) => (
                        <div key={g} role="group" aria-label={g}>
                            <p className="orden-grupo">{g}</p>
                            {cs.map(c => {
                                const s = sentidoDe(c), on = activa?.key === c.key, nombre = c.ordenLabel || c.header;
                                const otra = s.inicial === 'desc' ? 'asc' : 'desc';
                                return (
                                    <div key={c.key} className={`orden-fila${on ? ' is-on' : ''}`}>
                                        <button type="button" className="orden-nombre" role="menuitemradio" aria-checked={on}
                                            onClick={() => onElegir(c, s.inicial)} title={`${nombre}: ${s[s.inicial]}`}>
                                            <span className="trunc">{nombre}</span>
                                        </button>
                                        <span className="orden-dirs">
                                            {[s.inicial, otra].map(dir => (
                                                <button key={dir} type="button" className="orden-dir"
                                                    aria-pressed={on && orden.dir === dir} title={s[dir]}
                                                    aria-label={`${nombre}: ${s[dir]}`} onClick={() => onElegir(c, dir)}>
                                                    {dir === 'asc' ? <ArrowUp size={11} aria-hidden="true" /> : <ArrowDown size={11} aria-hidden="true" />}
                                                    {s.corto[dir]}
                                                </button>
                                            ))}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default MenuOrdenar;
