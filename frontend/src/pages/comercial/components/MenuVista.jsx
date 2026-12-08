import React from 'react';
import { ChevronDown, LayoutGrid, List } from 'lucide-react';
import { useEnPantalla } from '../../../components/ui/useEnPantalla';

/**
 * «Vista» de la barra de Revisar (ADR-W424): un solo botón para cómo se mira la lista. En Agendas, por
 * lead o por llamada; en todas, como lista o como tarjetas.
 */
const MenuVista = ({ abierto, onAlternar, modo, setModo, unidad = null, setUnidad }) => {
    const enPantalla = useEnPantalla();
    const Icono = modo === 'tarjetas' ? LayoutGrid : List;
    const forma = modo === 'tarjetas' ? 'Tarjetas' : 'Lista';
    return (
        <div style={{ position: 'relative' }}>
            <button type="button" className="pastilla" aria-expanded={abierto} aria-haspopup="menu" onClick={onAlternar}>
                <Icono size={15} aria-hidden="true" />
                {unidad ? `${unidad === 'leads' ? 'Por lead' : 'Por llamada'} · ${forma.toLowerCase()}` : forma}
                <ChevronDown size={14} aria-hidden="true" />
            </button>
            {abierto && (
                <div ref={enPantalla} className="menu" role="menu" aria-label="Vista">
                    {unidad && (
                        <>
                            <p className="menu-rot">Una fila por</p>
                            {[['leads', 'Lead', 'con su estado final'], ['llamadas', 'Llamada', 'cada agenda']].map(([k, label, nota]) => (
                                <button key={k} type="button" className="menu-item" role="menuitemradio"
                                    aria-checked={unidad === k} onClick={() => setUnidad(k)}>
                                    <span className="trunc">{label}</span>
                                    <span className="cuenta">{nota}</span>
                                </button>
                            ))}
                            <p className="menu-rot">Forma</p>
                        </>
                    )}
                    {[['lista', 'Lista'], ['tarjetas', 'Tarjetas']].map(([k, label]) => (
                        <button key={k} type="button" className="menu-item" role="menuitemradio"
                            aria-checked={modo === k} aria-label={`Ver como ${label.toLowerCase()}`} onClick={() => setModo(k)}>
                            <span className="trunc">{label}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default MenuVista;
