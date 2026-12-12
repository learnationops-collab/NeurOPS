import React, { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { useEnPantalla } from '../../../components/ui/useEnPantalla';
import './barraRevisar.css';

/**
 * El buscador de Revisar como un ícono que abre su caja (Mario, 12/12/2026: «si el buscador es solo un icono y
 * se abre en pop up, entra todo en una línea»). Con algo escrito el ícono queda encendido y dice qué se busca;
 * Escape o Enter cierran, la X borra. El menú abierto vive en `Revisar` como los demás de la barra.
 */
const BuscarPastilla = ({ query, setQuery, abierto, onAlternar, onCerrar }) => {
    const enPantalla = useEnPantalla();
    const campo = useRef(null);
    const buscando = query.trim() !== '';
    useEffect(() => { if (abierto) campo.current?.focus(); }, [abierto]);
    const tecla = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); onCerrar(); } };

    return (
        <div style={{ position: 'relative' }}>
            <button type="button" className={`pastilla pastilla--ico${buscando ? ' pastilla--on' : ''}`}
                aria-expanded={abierto} aria-haspopup="dialog" onClick={onAlternar}
                aria-label={buscando ? `Buscar: ${query}` : 'Abrir buscador'} title={buscando ? `Buscando «${query}»` : 'Buscar'}>
                <Search size={15} aria-hidden="true" />
                {buscando && <span className="busca-punto" aria-hidden="true" />}
            </button>
            {abierto && (
                <div ref={enPantalla} className="menu menu--der menu--buscar" role="dialog" aria-label="Buscar">
                    <label className="busca">
                        <Search size={14} aria-hidden="true" />
                        <input ref={campo} type="search" name="buscar" autoComplete="off" value={query}
                            onChange={(e) => setQuery(e.target.value)} onKeyDown={tecla}
                            placeholder="Nombre, mail, teléfono…" aria-label="Buscar" />
                        {buscando && (
                            <button type="button" className="busca-borrar" aria-label="Borrar búsqueda"
                                onClick={() => { setQuery(''); campo.current?.focus(); }}>
                                <X size={13} aria-hidden="true" />
                            </button>
                        )}
                    </label>
                </div>
            )}
        </div>
    );
};

export default BuscarPastilla;
