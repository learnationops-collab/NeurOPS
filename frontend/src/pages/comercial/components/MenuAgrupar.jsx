import React from 'react';
import { ChevronDown, Rows } from 'lucide-react';

/**
 * «Agrupar» de Revisar: una fila por lead o por llamada (Mi cartera) y la dimensión por la que se agrupa. Salió de
 * `Revisar.jsx` para que no pase de 500 líneas (ADR-W440); la dimensión sale de `agrupables`, así que cada tabla
 * ofrece las suyas.
 */
const MenuAgrupar = ({ agrupables, agrupacion, dimension, conUnidad, unidad, porLlamada, visibles, abierto, refMenu,
    onAlternar, onUnidad, onAgrupar }) => {
    if (!agrupables.length) return null;
    return (
        <div style={{ position: 'relative' }}>
            <button type="button"
                className={`pastilla${dimension || porLlamada ? ' pastilla--on' : ''}`}
                aria-expanded={abierto} aria-haspopup="menu"
                onClick={onAlternar}>
                <Rows size={15} aria-hidden="true" />
                {dimension ? `Por ${dimension.label.toLowerCase()}` : porLlamada ? 'Por llamada' : 'Agrupar'}
                <ChevronDown size={14} aria-hidden="true" />
            </button>
            {abierto && (
                <div ref={refMenu} className="menu" role="menu" aria-label="Agrupar por">
                    {conUnidad && (
                        <>
                            <p className="menu-rot">Una fila por</p>
                            {[['leads', 'Lead', 'con su estado final'], ['llamadas', 'Llamada', 'cada agenda']].map(([k, label, nota]) => (
                                <button key={k} type="button" className="menu-item" role="menuitemradio"
                                    aria-checked={unidad === k}
                                    onClick={() => onUnidad(k)}>
                                    <span className="trunc">{label}</span>
                                    <span className="cuenta">{nota}</span>
                                </button>
                            ))}
                            <p className="menu-rot">Agrupar por</p>
                        </>
                    )}
                    <button type="button" className="menu-item" role="menuitemradio"
                        aria-checked={!agrupacion}
                        onClick={() => onAgrupar(null)}>
                        <span className="trunc">Sin agrupar</span>
                    </button>
                    {[['dato', null], ['fecha', 'Por fecha']].map(([g, rotulo]) => {
                        const de = agrupables.filter(d => (d.grupo || 'dato') === g);
                        if (!de.length) return null;
                        return (
                            <React.Fragment key={g}>
                                {rotulo && <p className="menu-rot">{rotulo}</p>}
                                {de.map(d => (
                                    <button key={d.key} type="button" className="menu-item"
                                        role="menuitemradio" aria-checked={agrupacion === d.key}
                                        onClick={() => onAgrupar(d.key)}>
                                        <span className="trunc">{d.label}</span>
                                        <span className="cuenta">
                                            {new Set(visibles.map(f => d.de(f) || 'Sin dato')).size}
                                        </span>
                                    </button>
                                ))}
                            </React.Fragment>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default MenuAgrupar;
