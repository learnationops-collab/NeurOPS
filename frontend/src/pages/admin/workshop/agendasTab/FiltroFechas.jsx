import React, { useState } from 'react';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { LinkButton, Segmented } from '../../../../components/standard';
import { useEnPantalla } from '../../../../components/ui/useEnPantalla';
import RangoFechas, { textoRango } from '../../../comercial/components/RangoFechas';
import { useCerrarAfuera } from './BarraFiltroAgendas';
import { BASES } from './defAgendas';

const AYUDA = { creacion: 'el día en que se agendó', reunion: 'el día de su llamada', taller: 'el día de su taller' };

/**
 * «Fechas» de la barra de arriba: con qué fecha cuenta cada agenda (creación, reunión o su taller) y, si se elige,
 * qué días entran. Sin rango, todas las agendas de los talleres elegidos.
 */
const FiltroFechas = ({ ag }) => {
    const [abierto, setAbierto] = useState(false);
    const caja = useCerrarAfuera(abierto, () => setAbierto(false));
    const enPantalla = useEnPantalla();
    const { base, rango } = ag;
    return (
        <div style={{ position: 'relative' }} ref={caja}>
            <button type="button" className={`pastilla${abierto || rango ? ' pastilla--on' : ''}`}
                aria-expanded={abierto} aria-haspopup="dialog" onClick={() => setAbierto((a) => !a)}>
                <CalendarDays size={14} />
                <span className="trunc">{base.label}: {rango ? textoRango(rango) : 'todas las fechas'}</span>
                <ChevronDown size={14} />
            </button>
            {abierto && (
                <div ref={enPantalla} className="menu wag-fechas" role="dialog" aria-label="Fechas del análisis">
                    <p className="t-rotulo">Contar cada agenda por</p>
                    <Segmented size="sm" value={base.value} onChange={ag.cambiarBase}
                        options={BASES.map((b) => ({ value: b.value, label: b.label }))} />
                    <p className="t-cap mut">Cada agenda cae en {AYUDA[base.value]}.</p>
                    <p className="t-rotulo">Días</p>
                    <RangoFechas desde={rango?.desde || ''} hasta={rango?.hasta || ''} rotulo="Días del análisis"
                        onCambiar={ag.cambiarRango} />
                    {rango && (
                        <LinkButton onClick={() => ag.cambiarRango(null)}>Todas las fechas</LinkButton>
                    )}
                </div>
            )}
        </div>
    );
};

export default FiltroFechas;
