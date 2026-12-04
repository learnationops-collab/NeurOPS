import React, { useEffect } from 'react';
import { AlertTriangle, CalendarCheck, Loader2, Undo2 } from 'lucide-react';
import { Button } from '../../standard';
import { fechaHoraAIso } from '../arbolResultado.payload';
import { obtenerHorarioLibre } from '../fichaApi';

/**
 * La 2ª llamada revisa el horario AL ELEGIRLO (Mario, 04/12/2026, ADR-W339): antes el «ya tiene algo a esa hora»
 * aparecía recién al guardar el reporte. Con fecha y hora puestas pregunta al servidor (`GET /ficha/<id>/horario-
 * libre`, el Google Calendar y las agendas del closer) y deja en las respuestas `horario_estado` ('revisando',
 * 'libre', 'ocupado', 'sin_calendario') y `horario_iso`. Ocupado frena el paso (el `validar` de la pregunta)
 * hasta que se elija otro horario o «Agendar de todas formas» (`horario_forzado`).
 */
const HorarioLibre = ({ respuestas, contexto, onCambiar }) => {
    const iso = respuestas.nueva_fecha_agenda && respuestas.nueva_hora_agenda
        ? fechaHoraAIso(respuestas.nueva_fecha_agenda, respuestas.nueva_hora_agenda) : null;
    const appt = contexto.appointmentId;
    const estado = respuestas.horario_estado;
    const closer = contexto.closerAgenda?.nombre || 'El closer';

    useEffect(() => {
        if (!iso || !appt) {
            if (estado) onCambiar({ horario_estado: null, horario_iso: null, horario_forzado: false });
            return undefined;
        }
        // Ya revisado para esta hora (volver a la pregunta no borra «Agendar de todas formas»).
        if (respuestas.horario_iso === iso && estado && estado !== 'revisando') return undefined;
        const control = new AbortController();
        onCambiar({ horario_estado: 'revisando', horario_iso: iso, horario_forzado: false });
        obtenerHorarioLibre(appt, iso, { signal: control.signal })
            .then((d) => onCambiar({ horario_estado: d.estado || null }))
            // Si no se pudo leer, no frena: el guardado vuelve a revisar al final.
            .catch(() => { if (!control.signal.aborted) onCambiar({ horario_estado: null }); });
        return () => control.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [iso, appt]);

    if (!iso || !estado) return null;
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
    const forzado = respuestas.horario_forzado === true;
    return (
        <div className="ln-alert ln-alert--warning" role="alert">
            <span className="ln-alert-ico"><AlertTriangle /></span>
            <span className="ln-alert-body">
                <span className="ln-alert-title">{closer} ya tiene algo a esa hora</span>
                <span className="ln-alert-desc">
                    {forzado
                        ? 'Se agenda igual, encima de lo que tiene en su calendario.'
                        : 'Elegí otro horario o agendala de todas formas.'}
                </span>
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

export default HorarioLibre;
