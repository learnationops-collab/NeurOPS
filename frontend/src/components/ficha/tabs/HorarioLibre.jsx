import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, CalendarCheck, Clock, Loader2, Undo2 } from 'lucide-react';
import { Button } from '../../standard';
import { fechaHoraAIso } from '../arbolResultado.payload';
import { obtenerHorarioLibre } from '../fichaApi';

/**
 * La 2ª llamada revisa el horario AL ELEGIRLO (Mario, 04/12/2026, ADR-W339): antes el «ya tiene algo a esa hora»
 * aparecía recién al guardar el reporte. Con fecha y hora puestas pregunta al servidor (`GET /ficha/<id>/horario-
 * libre`, el Google Calendar y las agendas del closer) y deja en las respuestas `horario_estado` ('revisando',
 * 'libre', 'ocupado', 'sin_calendario') y `horario_iso`. Ocupado frena el paso (el `validar` de la pregunta)
 * hasta que se elija otro horario o «Agendar de todas formas» (`horario_forzado`).
 *
 * Debajo va la misma hora en las dos zonas: la del closer (la del navegador, en la que se escribe) y la del lead
 * (la de su WhatsApp, `lead` de la respuesta), para no agendarle una hora rara.
 */
const ciudadDe = (tz) => String(tz || '').split('/').pop().replace(/_/g, ' ');
const MI_ZONA = ciudadDe(Intl.DateTimeFormat().resolvedOptions().timeZone);
const diaCorto = (fecha) => new Date(`${fecha}T12:00:00`).toLocaleDateString('es', { weekday: 'short', day: 'numeric' });

const Zonas = ({ hora, fecha, lead }) => {
    if (!lead?.hora) return null;
    const quien = lead.nombre ? `de ${lead.nombre}` : 'del lead';
    const misma = lead.hora === hora && lead.fecha === fecha;
    return (
        <p className="fi-zonas">
            <Clock size={14} aria-hidden="true" />
            <span><b className="num">{hora}</b> tu hora <span className="fi-zonas-lugar">{MI_ZONA}</span></span>
            <span className="fi-zonas-sep" aria-hidden="true" />
            {misma ? (
                <span>Misma hora para el lead <span className="fi-zonas-lugar">{lead.bandera} {lead.pais}</span></span>
            ) : (
                <span>
                    <span aria-hidden="true">{lead.bandera} </span>
                    <b className="num">{lead.fecha !== fecha ? `${diaCorto(lead.fecha)} · ` : ''}{lead.hora}</b> hora {quien}{' '}
                    <span className="fi-zonas-lugar">{lead.pais}</span>
                </span>
            )}
        </p>
    );
};

const Estado = ({ estado, closer, forzado, onCambiar }) => {
    if (estado === 'revisando') {
        return (
            <p className="ln-t-body-sm ln-muted fi-horario" role="status">
                <Loader2 className="fi-horario-gira" size={15} aria-hidden="true" /> Revisando el calendario de {closer}…
            </p>
        );
    }
    if (estado === 'libre') {
        return (
            <p className="ln-t-body-sm fi-horario" role="status" style={{ color: 'var(--success)' }}>
                <CalendarCheck size={15} aria-hidden="true" /> Libre en el calendario de {closer}
            </p>
        );
    }
    if (estado === 'sin_calendario') {
        return (
            <p className="ln-t-body-sm ln-muted fi-horario" role="status">
                {closer} no tiene Google Calendar conectado: solo se revisaron sus agendas de Work.
            </p>
        );
    }
    if (estado !== 'ocupado') return null;
    return (
        <div className="fi-ocupado" role="alert">
            <AlertTriangle size={18} aria-hidden="true" className="fi-ocupado-ico" />
            <span className="fi-ocupado-texto">
                <span className="fi-ocupado-tit">{closer} ya tiene algo a esa hora</span>
                <small>
                    {forzado ? 'Se agenda igual, encima de lo que tiene.' : 'Elegí otro horario o agendala igual.'}
                </small>
            </span>
            {forzado ? (
                <Button size="sm" variant="ghost" icon={<Undo2 />} onClick={() => onCambiar({ horario_forzado: false })}>
                    Deshacer
                </Button>
            ) : (
                <Button size="sm" onClick={() => onCambiar({ horario_forzado: true })}>Agendar de todas formas</Button>
            )}
        </div>
    );
};

const HorarioLibre = ({ respuestas, contexto, onCambiar }) => {
    const reducido = useReducedMotion();
    const [lead, setLead] = useState(null);
    const fecha = respuestas.nueva_fecha_agenda;
    const hora = respuestas.nueva_hora_agenda;
    const iso = fecha && hora ? fechaHoraAIso(fecha, hora) : null;
    const appt = contexto.appointmentId;
    const estado = respuestas.horario_estado;
    const closer = contexto.closerAgenda?.nombre || 'El closer';

    useEffect(() => {
        if (!iso || !appt) {
            setLead(null);
            if (estado) onCambiar({ horario_estado: null, horario_iso: null, horario_forzado: false });
            return undefined;
        }
        // Ya revisado para esta hora: volver a la pregunta no borra «Agendar de todas formas», solo trae la zona.
        const yaRevisado = respuestas.horario_iso === iso && estado && estado !== 'revisando';
        const control = new AbortController();
        if (!yaRevisado) onCambiar({ horario_estado: 'revisando', horario_iso: iso, horario_forzado: false });
        obtenerHorarioLibre(appt, iso, { signal: control.signal })
            .then((d) => {
                setLead(d.lead || null);
                if (!yaRevisado) onCambiar({ horario_estado: d.estado || null });
            })
            // Si no se pudo leer, no frena: el guardado vuelve a revisar al final.
            .catch(() => { if (!control.signal.aborted && !yaRevisado) onCambiar({ horario_estado: null }); });
        return () => control.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [iso, appt]);

    if (!iso || (!estado && !lead)) return null;
    return (
        <AnimatePresence mode="wait" initial={false}>
            <motion.div key={estado || 'zonas'} className="fi-horario-caja"
                initial={reducido ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                exit={reducido ? undefined : { opacity: 0 }} transition={{ duration: 0.18 }}>
                <Estado estado={estado} closer={closer} forzado={respuestas.horario_forzado === true} onCambiar={onCambiar} />
                <Zonas hora={hora} fecha={fecha} lead={lead} />
            </motion.div>
        </AnimatePresence>
    );
};

export default HorarioLibre;
