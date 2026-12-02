import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Plus, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { Button, Segmented } from '../../../../components/standard';
import PanelConfigurar from '../../../comercial/components/PanelConfigurar';
import { MODOS_CUMPLE, criteriosDe, rotuloDe, rotuloModo } from '../../../comercial/components/filtroFacetas';
import { BASES, DEF_AGENDAS_WS } from './defAgendas';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/**
 * La barra de la pestaña Agendas: el Filtro completo de la Dirección comercial (mismo panel y mismas etiquetas, ver
 * `FiltroAnalizar`) sobre las agendas de los talleres elegidos, la fecha con la que cae cada agenda en un día y
 * cuántas quedan.
 */
const BarraFiltroAgendas = ({ filas, filtradas, filtro, onFiltro, base, onBase }) => {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    const { facetas, modo } = filtro;
    const criterios = criteriosDe(DEF_AGENDAS_WS, facetas);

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

    const poner = (nuevas) => onFiltro({ facetas: nuevas, modo });
    const quitar = (c) => poner({ ...facetas, [c.clave]: (facetas[c.clave] || []).filter((x) => x !== c.valor) });

    return (
        <section className="panel filtro-analizar wag-barra">
            <div className="fila barra-tabla" ref={caja}>
                <div className="config-envoltura">
                    <button type="button" className={`pastilla${criterios.length ? ' pastilla--on' : ''}`}
                        aria-expanded={abierto} aria-haspopup="dialog" onClick={() => setAbierto((a) => !a)}>
                        <SlidersHorizontal size={15} />
                        Filtro de agendas
                        {criterios.length > 0 && <span className="cuenta-burbuja">{criterios.length}</span>}
                        <ChevronDown size={14} />
                    </button>
                    {abierto && (
                        <PanelConfigurar def={DEF_AGENDAS_WS} filas={filas || []} facetas={facetas} setFacetas={poner}
                            modo={modo} setModo={(m) => onFiltro({ facetas, modo: m })} modos={MODOS_CUMPLE} tabla="workshop"
                            onLimpiar={() => poner({})} onCerrar={() => setAbierto(false)} />
                    )}
                </div>
                <Segmented label="Fecha" size="sm" value={base.value} onChange={onBase}
                    options={BASES.map((b) => ({ value: b.value, label: b.label,
                        props: { 'data-tip': `Fecha de ${b.label.toLowerCase()}|Cada agenda cae en el día ${
                            b.value === 'creacion' ? 'en que se agendó' : b.value === 'reunion' ? 'de su llamada' : 'de su taller'}.` } }))} />
                <span className="barra-cuenta">
                    <span className="t-cap mut40 num">
                        {filtradas ? `${filtradas.length} de ${plural(filas.length, 'agenda', 'agendas')}` : 'cargando agendas…'}
                    </span>
                </span>
            </div>

            {criterios.length > 0 && (
                <div className="fila filtro-fila">
                    <span className="filtro-rotulo"><span className="t-rotulo">{rotuloModo(modo)}</span></span>
                    {criterios.map((c) => (
                        <button key={`${c.clave}-${c.valor}`} type="button" className="chip filtro-tag"
                            style={{ '--c': 'var(--brand-secondary)', textTransform: 'none', letterSpacing: 0, fontWeight: 700 }}
                            aria-label={`Quitar ${c.faceta}: ${c.valor}`} onClick={() => quitar(c)}>
                            {rotuloDe(c)}
                            <X size={12} />
                        </button>
                    ))}
                    <button type="button" className="chip filtro-mas" aria-label="Agregar filtro" title="Agregar filtro"
                        onClick={() => setAbierto(true)}>
                        <Plus size={14} />
                    </button>
                    <Button icon={<RotateCcw size={13} />} onClick={() => poner({})}>Limpiar</Button>
                </div>
            )}
        </section>
    );
};

export default BarraFiltroAgendas;
