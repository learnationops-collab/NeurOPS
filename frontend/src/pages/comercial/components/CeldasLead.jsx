import React from 'react';
import { cuandoDe } from './Shared';
import { cuentaEnRecorrido, rotuloLlamada } from './leadsDeAgendas';

/**
 * El recorrido de un lead en Mi cartera (ADR-W424): una pastilla por llamada, en orden, con qué
 * llamada fue y su resultado. El color es el tono del estado que manda el backend, siempre junto a su
 * nombre. Una llamada descartada (canceló) va tachada. Los seguimientos no se muestran (`cuentaEnRecorrido`).
 */
export const CeldaRecorrido = ({ fila }) => {
    const llamadas = (fila._llamadas || []).filter(cuentaEnRecorrido);
    if (!llamadas.length) return <span className="celda mut40">Solo seguimientos</span>;
    return (
        <span className="recorrido">
            {llamadas.map((l, i) => {
                const estado = l.post_call?.label || 'Pendiente';
                const { dia } = cuandoDe(l);
                return (
                    <React.Fragment key={l.id}>
                        {i > 0 && <span className="rec-flecha" aria-hidden="true">›</span>}
                        <span className="rec-paso" style={{ '--c': `var(--${l.post_call?.tone || 'idle'})` }}
                            data-fuera={l.descartada || undefined}
                            title={`${rotuloLlamada(l)} · ${dia} · ${estado}`}>
                            <b>{rotuloLlamada(l)}</b>
                            <span className="trunc">{estado}</span>
                        </span>
                    </React.Fragment>
                );
            })}
        </span>
    );
};

/**
 * Las columnas opcionales de Agendas y de Mi cartera (ADR-W440): se suman desde «Columnas». Por lead, «Se presentó»
 * mira todas sus llamadas del período; el resto, la última.
 */
const SiNo = ({ si, nada }) => (nada
    ? <span className="celda mut40">—</span>
    : <span className="chip" style={{ '--c': `var(--${si ? 'success' : 'error'})` }}><span className="trunc">{si ? 'Sí' : 'No'}</span></span>);

export const CELDAS_EXTRA = {
    presento: (f) => {
        const llamadas = f._llamadas || [f];
        return <SiNo si={llamadas.some(l => l.asistio)} nada={!llamadas.some(l => l.ya_paso || l.asistio)} />;
    },
    seguimiento: (f) => (f.en_seguimiento ? (
        <span className="celda" title={`Contacto ${f.seguimiento_intento || 1}${f.seguimiento_fecha ? ` · ${f.seguimiento_fecha}` : ''}`}>
            Contacto {Math.min(f.seguimiento_intento || 1, 4)}
            {f.seguimiento_fecha && <span className="celda-sub num">{f.seguimiento_fecha.split('-').reverse().slice(0, 2).join('/')}</span>}
        </span>
    ) : <span className="celda mut40">—</span>),
    creada: (f) => {
        const { dia, hora } = cuandoDe(f, 'creada');
        return f.creada ? <span className="celda num">{dia}{hora && <span className="celda-sub num">{hora}</span>}</span>
            : <span className="celda mut40">—</span>;
    },
    segmento: (f) => (f.segmento && f.segmento !== 'sin'
        ? <span className="chip" style={{ '--c': 'var(--brand-secondary)' }}><span className="trunc">{f.segmento}</span></span>
        : <span className="celda mut40">—</span>),
    canal: (f) => <span className="celda">{f.canal === 'triage' ? 'Desde triage' : 'Directa'}</span>,
};
