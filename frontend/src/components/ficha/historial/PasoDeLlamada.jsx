import React from 'react';
import {
    BadgeDollarSign, CalendarCheck, CalendarClock, CalendarX, CircleDollarSign, Clock, Hourglass, Minus,
    PhoneCall, Presentation, Repeat, UserCheck, UserX,
} from 'lucide-react';

/**
 * Un paso de la línea de tiempo de una llamada (ADR-W429): su ícono en la línea, lo que pasó en
 * pocas palabras y, colgando debajo, lo que se escribió en ese momento (mensaje, nota, motivo,
 * objeción, seguimientos). Así cada texto queda donde pasó y la historia se lee hacia abajo.
 */
const ICONO = {
    confirmo: CalendarCheck, cancelo: CalendarX, espera: Hourglass, presente: UserCheck, ausente: UserX,
    reagendo: Repeat, falta: Clock, oferta: Presentation, sinOferta: Minus, compra: BadgeDollarSign,
    sena: CircleDollarSign, seguimiento: CalendarClock, llamada: PhoneCall,
};

export const PasoDeLlamada = ({ paso, meta, orden = 0, children }) => {
    const Icono = ICONO[paso.icono] || Minus;
    return (
        <li className="rc-fila rc-paso" style={{ '--c': `var(--${paso.tono})`, '--i': orden }}>
            <span className="rc-nodo rc-nodo--paso" aria-hidden="true"><Icono size={13} strokeWidth={2.4} /></span>
            <p className="rc-paso-tit">
                {paso.texto}
                {meta && <span className="rc-paso-meta">{meta}</span>}
            </p>
            {children}
        </li>
    );
};

/** Lo que se escribió en un paso: el ícono dice qué es y el rótulo queda para el lector de pantalla. */
export const Adjunto = ({ icono: Icono, rotulo, texto, pie, tono }) => (
    <div className="rc-adj" title={rotulo} style={tono ? { '--a': `var(--${tono})` } : undefined}>
        <Icono size={14} aria-hidden="true" />
        <p>
            <span className="sr-only">{rotulo}: </span>
            {texto}
            {pie && <small>{pie}</small>}
        </p>
    </div>
);
