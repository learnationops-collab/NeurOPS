import React from 'react';
import { cuandoDe } from './Shared';
import { rotuloLlamada } from './leadsDeAgendas';

/**
 * El recorrido de un lead en Mi cartera (ADR-W424): una pastilla por llamada, en orden, con qué
 * llamada fue y su resultado. El color es el tono del estado que manda el backend, siempre junto a su
 * nombre. Una llamada descartada (canceló) va tachada.
 */
export const CeldaRecorrido = ({ fila }) => (
    <span className="recorrido">
        {(fila._llamadas || []).map((l, i) => {
            const estado = l.post_call?.label || 'Pendiente';
            const { dia } = cuandoDe(l);
            return (
                <React.Fragment key={l.id}>
                    {i > 0 && <span className="rec-flecha" aria-hidden="true">›</span>}
                    <span className="rec-paso" style={{ '--c': `var(--${l.post_call?.tone || 'idle'})` }}
                        data-fuera={l.descartada || undefined}
                        title={`${l.es_triage ? 'Llamada de triage' : `${rotuloLlamada(l)} llamada`} · ${dia} · ${estado}`}>
                        <b>{rotuloLlamada(l)}</b>
                        <span className="trunc">{estado}</span>
                    </span>
                </React.Fragment>
            );
        })}
    </span>
);
