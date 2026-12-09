// El filtro de Analizar, en una sola píldora de la barra (ADR-W470). Reemplaza a las píldoras de segmento
// (A · B · C · D) y de país: las dos son facetas del Filtro completo (ADR-W190), junto con todas las demás.
import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import PanelConfigurar from '../PanelConfigurar';
import { MODOS_CUMPLE, criteriosDe, modoCumple } from '../filtroFacetas';
import { DEF_AGENDAS } from './useFiltroAnalizar';
import './filtroAnalizar.css';

const PildoraFiltro = ({ filas, filtro, onCambiar }) => {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    const facetas = filtro.facetas || {};
    const modo = modoCumple(filtro.modo);
    const cuantos = criteriosDe(DEF_AGENDAS, facetas).length;

    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false); };
        const escape = (e) => { if (e.key === 'Escape') setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('mousedown', fuera);
            document.removeEventListener('keydown', escape);
        };
    }, [abierto]);

    const poner = (nuevas) => onCambiar({ facetas: nuevas, modo });

    return (
        <div className="config-envoltura config-envoltura--der" ref={caja}>
            <button type="button" className={`pastilla${cuantos || abierto ? ' pastilla--on' : ''}`}
                aria-expanded={abierto} aria-haspopup="dialog" onClick={() => setAbierto(a => !a)}>
                <SlidersHorizontal size={15} aria-hidden="true" />
                Filtros
                {cuantos > 0 && <span className="cuenta-burbuja">{cuantos}</span>}
                <ChevronDown size={14} aria-hidden="true" />
            </button>
            {abierto && (
                <PanelConfigurar def={DEF_AGENDAS} filas={filas} facetas={facetas} setFacetas={poner}
                    modo={modo} setModo={(m) => onCambiar({ facetas, modo: m })} modos={MODOS_CUMPLE} tabla="agendas"
                    onLimpiar={() => poner({})} onCerrar={() => setAbierto(false)} />
            )}
        </div>
    );
};

export default PildoraFiltro;
