import { useMemo } from 'react';
import useComentariosAcademia, { comoNota } from '../../useComentariosAcademia';

/**
 * Los dos hilos de la pestaña Confirmación (ADR-W346), armados con las notas del equipo de la ficha
 * (`comunicacion.notas`) y lo que anotó la Academia.
 *
 * · `confirmacion`: las notas escritas en ese hilo y los comentarios de la Academia (Dari confirma
 *   las llamadas y es quien anota en la Academia: lo suyo va donde trabaja).
 * · `llamada`: las escritas en ese hilo y todas las que no tienen tema (las de antes, las objeciones,
 *   los motivos, la del triage al closer, las citas del Inbox). Con `conFija`, la nota de la llamada
 *   de ESTA agenda no va en el hilo: se muestra fija arriba y se edita ahí.
 */
const porFecha = (a, b) => String(a.fecha || '').localeCompare(String(b.fecha || ''));

export default function useHilosNotas(ficha, conFija = true) {
    const com = ficha?.comunicacion;
    const appt = ficha?.identidad?.appointment_id ?? null;
    const { datos: academia } = useComentariosAcademia(ficha);

    return useMemo(() => {
        const notas = com?.notas || [];
        const fija = (n) => conFija && n.tipo === 'nota_llamada' && appt != null && n.agenda_id === appt;
        const confirmacion = [
            ...notas.filter(n => n.tema === 'confirmacion'),
            ...(academia?.comentarios || []).map(comoNota),
        ].sort(porFecha);
        const llamada = notas.filter(n => n.tema !== 'confirmacion' && !fija(n)).sort(porFecha);
        return { confirmacion, llamada, equipo: com?.equipo || [] };
    }, [com, appt, academia, conFija]);
}
