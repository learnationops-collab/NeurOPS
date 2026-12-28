import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { PhoneCall, PhoneOutgoing } from 'lucide-react';
import { Segmented } from '../../../standard';
import useMovimiento from '../../piezas/useMovimiento';
import HiloNotas from './HiloNotas';

/**
 * Las notas del equipo en un solo panel con dos pestañas (Mario, 28/12/2026, ADR-W679): «Confirmación» y «Llamada». Antes
 * eran dos tarjetas de alto fijo, una debajo de la otra. Abre en la que toca (`inicial`) y la pestaña dice cuántas hay.
 * `fija` y `accion` son de la llamada: la nota fija (`NotaFija`) y el alfiler para poner una.
 */
const PanelNotas = ({ hilos, inicial = 'confirmacion', bloqueado = false, fija = null, hayFija = false, accion = null, onEnviar }) => {
    const mov = useMovimiento();
    const [tab, setTab] = useState(inicial);
    const enLlamada = tab === 'llamada';
    const cuenta = (n) => n || null;
    return (
        <motion.section className="cf-hilo" style={{ '--c': `var(--${enLlamada ? 'brand-secondary' : 'info'})` }} {...mov.campo(1)}>
            <header className="cf-hilo-cab">
                <Segmented size="sm" label="Notas" value={tab} onChange={setTab} options={[
                    { value: 'confirmacion', label: 'Confirmación', icon: <PhoneOutgoing aria-hidden="true" />,
                        count: cuenta(hilos.confirmacion.length), props: { 'data-guia': 'Notas de confirmación' } },
                    { value: 'llamada', label: 'Llamada', icon: <PhoneCall aria-hidden="true" />,
                        count: cuenta(hilos.llamada.length + (hayFija ? 1 : 0)), props: { 'data-guia': 'Notas para la llamada' } },
                ]} />
                {enLlamada && accion && <span className="cf-hilo-accion">{accion}</span>}
            </header>
            <HiloNotas titulo="Notas de confirmación" activo={!enLlamada}
                notas={hilos.confirmacion} equipo={hilos.equipo} bloqueado={bloqueado} onEnviar={onEnviar('confirmacion')} />
            <HiloNotas titulo="Notas para la llamada" activo={enLlamada} fija={fija}
                notas={hilos.llamada} equipo={hilos.equipo} bloqueado={bloqueado} onEnviar={onEnviar('llamada')} />
        </motion.section>
    );
};

export default PanelNotas;
