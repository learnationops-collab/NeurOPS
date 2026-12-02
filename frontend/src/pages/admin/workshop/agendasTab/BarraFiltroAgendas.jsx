import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '../../../../components/standard';
import PanelConfigurar from '../../../comercial/components/PanelConfigurar';
import { MODOS_CUMPLE, criteriosDe, rotuloModo } from '../../../comercial/components/filtroFacetas';
import { DEF_AGENDAS_WS } from './defAgendas';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Cierra un menú al hacer clic afuera o con Escape. */
export const useCerrarAfuera = (abierto, cerrar) => {
    const caja = useRef(null);
    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) cerrar(); };
        const escape = (e) => { if (e.key === 'Escape') cerrar(); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('mousedown', fuera);
            document.removeEventListener('keydown', escape);
        };
    }, [abierto, cerrar]);
    return caja;
};

/**
 * «Filtro»: el Filtro completo de la Dirección comercial (mismo panel, ver `FiltroAnalizar`) sobre las agendas de
 * los talleres elegidos: país, segmento, closer, fuente, origen, embudo, resultado… Va en la barra de arriba.
 */
export const BotonFiltroAgendas = ({ ag }) => {
    const [abierto, setAbierto] = useState(false);
    const caja = useCerrarAfuera(abierto, () => setAbierto(false));
    const { facetas, modo } = ag.filtro;
    const n = criteriosDe(DEF_AGENDAS_WS, facetas).length;
    const poner = (nuevas) => ag.cambiarFiltro({ facetas: nuevas, modo });
    return (
        <div className="config-envoltura wag-filtro" ref={caja}>
            <button type="button" className={`pastilla${n ? ' pastilla--on' : ''}`} disabled={!ag.filas}
                aria-expanded={abierto} aria-haspopup="dialog" onClick={() => setAbierto((a) => !a)}
                data-tip="Filtro|País, segmento, closer, fuente, origen, embudo, resultado…">
                <SlidersHorizontal size={15} />
                {n ? 'Filtro' : 'País, segmento, closer…'}
                {n > 0 && <span className="cuenta-burbuja">{n}</span>}
                <ChevronDown size={14} />
            </button>
            {abierto && ag.filas && (
                <PanelConfigurar def={DEF_AGENDAS_WS} filas={ag.filas} facetas={facetas} setFacetas={poner}
                    modo={modo} setModo={(m) => ag.cambiarFiltro({ facetas, modo: m })} modos={MODOS_CUMPLE} tabla="workshop"
                    onLimpiar={() => poner({})} onCerrar={() => setAbierto(false)} />
            )}
        </div>
    );
};

/** Las condiciones puestas, cada una con su ✕, y cuántas agendas quedan. */
export const EtiquetasFiltro = ({ ag }) => {
    const { facetas, modo } = ag.filtro;
    const criterios = criteriosDe(DEF_AGENDAS_WS, facetas);
    const poner = (nuevas) => ag.cambiarFiltro({ facetas: nuevas, modo });
    const quitar = (c) => poner({ ...facetas, [c.clave]: (facetas[c.clave] || []).filter((x) => x !== c.valor) });
    return (
        <div className="fila filtro-fila wag-etiquetas">
            <span className="t-cap mut num">
                {ag.filtradas ? `${ag.filtradas.length} de ${plural(ag.filas.length, 'agenda', 'agendas')}` : 'cargando agendas…'}
            </span>
            {criterios.length > 0 && <span className="filtro-rotulo"><span className="t-rotulo">{rotuloModo(modo)}</span></span>}
            {criterios.map((c) => (
                <button key={`${c.clave}-${c.valor}`} type="button" className="chip filtro-tag"
                    style={{ '--c': 'var(--brand-secondary)', textTransform: 'none', letterSpacing: 0, fontWeight: 700 }}
                    aria-label={`Quitar ${c.faceta}: ${c.valor}`} onClick={() => quitar(c)}>
                    {c.faceta}: {c.valor}
                    <X size={12} />
                </button>
            ))}
            {criterios.length > 0 && (
                <Button icon={<RotateCcw size={13} />} onClick={() => poner({})}>Limpiar</Button>
            )}
        </div>
    );
};
