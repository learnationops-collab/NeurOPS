// Una llamada en las columnas del Embudo de Confirmar (ADR-W689). Muestra lo que la vista tiene prendido en Propiedades; de
// fábrica, lo que hace falta para saber a quién escribirle. Tocarla abre el chat; arrastrarla cambia la etapa.
import { Copy, MessageCircle } from 'lucide-react';
import { IconButton, toast } from '../../../components/standard';
import { telefonoLegible } from '../../../components/ficha/FichaHeader';
import { parseUtcIso, splitLocalDateTime } from '../../../utils/datetime';
import { TONO_SEGMENTO, textoDe, ultimoWhatsapp, urgenciaDe } from '../../closer/confirmar/Celda';
import EliminarLead from '../../closer/components/EliminarLead';
import { ETAPAS_CONFIRMACION, etapaDeConfirmacion } from '../../closer/confirmar/etapas';
import { cuandoEs, decisorCorto, esDeFormulario, inversionCorta, inversionDe, paisDe, respuestaDe } from '../../closer/confirmar/propiedades';

const TIPOS = { segunda: '2ª llamada', momentum: 'Momentum' };
const TIPS = {
    desplazada: 'Un lead A/B o una Momentum tomó este horario. La agenda sigue en pie: acordá otro con el lead.',
};

// El recordatorio previo que se puso en la ficha: vencido, o de hoy.
function recordatorioDe(a, ahora) {
    const cuando = parseUtcIso(a.pre_call_reminder_at);
    if (!cuando) return null;
    const { date, time } = splitLocalDateTime(a.pre_call_reminder_at);
    if (cuando.getTime() <= ahora) return `Recordatorio vencido, ${time}`;
    return date === splitLocalDateTime(new Date(ahora).toISOString()).date ? `Recordatorio hoy ${time}` : null;
}

function Whatsapp({ a }) {
    const ultimo = a.wa?.ultimo;
    return (
        <div className={`cfe-wa${ultimo?.del_lead ? ' cfe-wa--espera' : ''}`}>
            <MessageCircle aria-hidden="true" />
            <span>{ultimo ? ultimoWhatsapp(a) : 'Sin chat en Work'}</span>
            {(!ultimo || ultimo.del_lead) && <b>{ultimo ? 'Responder' : 'Escribirle'}</b>}
        </div>
    );
}

export default function Tarjeta({ a, props, ahora, conEtapa, elegida, arrastrando, onAbrir, onArrastrar, onSoltar, onEliminado }) {
    const ver = (clave) => props.includes(clave);
    const etapa = ETAPAS_CONFIRMACION.find((e) => e.clave === etapaDeConfirmacion(a));
    // Un referido manual todavía no tiene fecha acordada: el servidor le pone la de ahora solo para que aparezca.
    const sinFecha = (a.origin || '').startsWith('Referido de');
    const falta = sinFecha ? null : urgenciaDe(a, ahora);
    const inversion = ver('inversion') ? inversionDe(a) : '';
    const decision = ver('decision') ? decisorCorto(a) : null;
    const datos = [
        ver('examen') && [paisDe(a), a.examen].filter(Boolean).join(' · '),
        inversion && inversionCorta(inversion).texto,
        decision?.texto,
        ver('ingresos') && textoDe(a, 'ingresos'),
        ver('origen') && textoDe(a, 'origen'),
    ].filter(Boolean);
    const avisos = ver('avisos') ? [
        a.desplazada && { texto: 'Reagendar: horario tomado', tip: TIPS.desplazada },
        a.sin_horario && { texto: 'Reagendar: ningún horario le sirve', tip: `El lead escribió: «${a.sin_horario.texto}»` },
        sinFecha && { texto: 'Contactar y acordar fecha' },
        recordatorioDe(a, ahora) && { texto: recordatorioDe(a, ahora) },
    ].filter(Boolean) : [];
    const telefono = ver('telefono') ? (a.phone || '').trim() : '';
    const copiar = (e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(telefono).then(() => toast('Teléfono copiado', 'success')).catch(() => toast('No se pudo copiar', 'error'));
    };

    return (
        <article className={`cfe-tj${elegida ? ' cfe-tj--sel' : ''}`} role="button" tabIndex={0} aria-label={`${a.lead_name || 'Sin nombre'}, ${etapa.titulo}`}
            data-arrastrando={arrastrando || undefined} style={{ '--c': etapa.color }}
            onClick={() => onAbrir(a)}
            onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onAbrir(a); }}
            draggable={!!onArrastrar}
            onDragStart={onArrastrar ? (e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(a.id)); onArrastrar(a); } : undefined}
            onDragEnd={onSoltar}>
            <div className="cfe-tj-cab">
                {ver('hora') && <time>{sinFecha ? 'Por agendar' : cuandoEs(a).hora}</time>}
                {ver('hora') && falta?.texto && <span style={{ color: falta.color }}>{falta.texto}</span>}
                {ver('closer') && <span className="cfe-tj-closer" title={a.closer_name}>{(a.closer_name || 'Sin closer').split(' ')[0]}</span>}
            </div>
            <div className="cfe-tj-nombre">
                <strong title={a.lead_name}>{a.lead_name || 'Sin nombre'}</strong>
                {ver('segmento') && a.segmento && <i style={{ '--s': TONO_SEGMENTO[a.segmento] }} title={`Segmento ${textoDe(a, 'segmento')}`}>{a.segmento}</i>}
                {TIPOS[a.tipo_llamada] && <em>{TIPOS[a.tipo_llamada]}</em>}
                {a.unread_comment && <em className="cfe-nuevo">Nota nueva</em>}
                {a.id > 0 && <EliminarLead agenda={a} onEliminado={onEliminado} />}
            </div>
            {(conEtapa || ver('etapa')) && <div className="cfe-tj-etapa">{etapa.titulo}</div>}
            {datos.length > 0 && <div className="cfe-tj-datos" title={[inversion, decision?.title].filter(Boolean).join(' · ') || undefined}>{datos.join(' · ')}</div>}
            {telefono && (
                <div className="cfe-tj-tel">{telefonoLegible(telefono)}
                    <IconButton size="xs" icon={<Copy size={12} />} label="Copiar teléfono" onClick={copiar} />
                </div>
            )}
            {avisos.length > 0 && <div className="cfe-tj-avisos">{avisos.map((x) => <span key={x.texto} title={x.tip}>{x.texto}</span>)}</div>}
            {ver('avisos') && a.mensaje_confirmacion && <p className="cfe-tj-nota"><b>{a.mensaje_confirmacion.de}:</b> {a.mensaje_confirmacion.texto}</p>}
            {ver('notas_setter') && a.setter_notes && <p className="cfe-tj-nota">{a.setter_notes}</p>}
            {props.filter(esDeFormulario).map((k) => {
                const r = respuestaDe(a, k);
                return r ? <p key={k} className="cfe-tj-nota"><b>{k.slice(2)}</b> {r}</p> : null;
            })}
            {ver('whatsapp') && <Whatsapp a={a} />}
        </article>
    );
}
