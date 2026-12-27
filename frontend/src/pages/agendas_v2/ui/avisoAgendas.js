// Aviso en vivo, dentro de Agendamiento, cuando alguien agenda: «Lucía agendó con Andrés · mar 28/12 18:00».
// El almacén trae las reservas nuevas solo (pregunta /version cada 5–15 s): una que no estaba y se creó hace poco
// es una agenda recién tomada. No avisa de las que carga el equipo, las reagendas ni las Momentum de alumnos
// (tampoco cuentan en Stats). El closer solo se entera de las suyas.

import { createElement, useEffect, useRef } from 'react';
import { useDatos, usePermisos } from '../data/hooks';
import { buscar } from '../core/datos';
import { diaHora } from '../secciones/stats/periodo';
import AvisoAgenda from './AvisoAgenda';
import { toast } from './toast';
import { irA } from './navegacion';

// Una reserva creada hace más que esto no es «recién agendada» (llega tarde si la pestaña durmió).
const RECIENTE = 30 * 60000;

const esNueva = (r) => r.estado === 'agendada' && !r.academia && !r.manual && !r.reagenda_de && !r.reprogramada_desde
    && !r.pase_triage && !r.sesion_adicional_de && r.llamada !== 'segunda';

/** Va una vez en la app de Agendamiento. */
export function useAvisoDeAgendas() {
    const { d, reservas, cargado } = useDatos();
    const { modoCloser: cm } = usePermisos();
    const vistas = useRef(null);

    useEffect(() => {
        if (!cargado) return;
        // La primera carga es lo que ya había: no se avisa.
        if (!vistas.current) { vistas.current = new Set(reservas.map(r => r.id)); return; }
        const ahora = Date.now();
        const nuevas = reservas.filter(r => !vistas.current.has(r.id));
        nuevas.forEach(r => vistas.current.add(r.id));
        nuevas
            .filter(r => esNueva(r) && r.creada && ahora - Date.parse(r.creada) < RECIENTE && (!cm || r.closer_id === cm.id))
            .forEach(r => toast(
                createElement(AvisoAgenda, { nombre: r.lead && r.lead.nombre, persona: buscar(d, 'personas', r.closer_id), cuando: r.inicio_ms != null ? diaHora(r.inicio_ms) : '' }),
                'ok', { txt: 'Ver', fn: () => irA('agendas') },
            ));
    }, [reservas, cargado, d, cm]);
}
