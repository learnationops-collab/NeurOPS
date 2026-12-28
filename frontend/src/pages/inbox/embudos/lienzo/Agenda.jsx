// Lo automático de Agenda en el lienzo (ADR-W313): «Agendó», los recordatorios 24 h y 1 h y «No vino». Lo corre
// `agenda_auto.py` en el reloj del motor; acá se ve (caja) y se configura (panel). Solo Conversión.
import { useState } from 'react';
import { BellRing, CalendarCheck, CalendarX, MessageCircle, UserX } from 'lucide-react';
import { Button, Input, Switch, TextArea, toast } from '../../../../components/standard';
import { inboxApi } from '../../api';
import { ConVariables } from './Cajas';

export const AGENDA = {
    agendo: { icono: CalendarCheck, titulo: 'Agendó', cuando: 'Cuando agenda en Thalamus', canal: 'Instagram' },
    confirma: { icono: MessageCircle, titulo: 'Primer mensaje de Dari', cuando: '20 segundos después de agendar, con cualquier closer', canal: 'WhatsApp' },
    r24: { icono: BellRing, titulo: 'Recordatorio 24 h', cuando: '24 h antes de la llamada', canal: 'Instagram o WhatsApp' },
    r1: { icono: BellRing, titulo: 'Recordatorio 1 h', cuando: '1 h antes de la llamada', canal: 'Instagram o WhatsApp' },
    novino: { icono: UserX, titulo: 'No vino', cuando: 'Cuando el closer marca No Show', canal: 'Instagram o WhatsApp' },
    abandono: { icono: CalendarX, titulo: 'No terminó de agendar', cuando: '15 minutos después de dejar sus datos sin elegir horario', canal: 'WhatsApp' },
};
// Estos dos tienen su propio interruptor (ADR-W644, ADR-W682); el resto depende además del general.
const PROPIOS = {
    confirma: {
        caja: 'Pide confirmar el horario. La respuesta le llega a Dari en Confirmaciones.',
        frena: 'No sale si la llamada es una reprogramación o Momentum, si la cargó alguien del equipo a mano, si empieza en menos de una hora o si alguien ya le escribió desde el número de ventas.',
        candado: 'solo cuentan las agendas que se creen desde ese momento: las de antes no reciben nada.',
    },
    abandono: {
        caja: 'Solo los que le tocan a Dari: los del workshop y los que no tienen setter. Le contestan a ella.',
        frena: 'Solo para los del workshop o sin setter. No sale si ya agendó, si es cliente, si pidió la baja, si no califica o si alguien ya le escribió desde el número de ventas.',
        candado: 'solo cuentan los que dejen sus datos desde ese momento.',
    },
};
/** ¿Está saliendo? Los de interruptor propio no dependen del general. */
export const prendido = (tipo, agenda) => !!((PROPIOS[tipo] || agenda?.activo) && agenda?.[tipo]?.on);
const SIGUE = { agendo: '24 h antes de la llamada', r24: '1 h antes', r1: 'Hora de la llamada' };

function Envios({ envios }) {
    const e = envios || {};
    if (!e.enviado && !e.saltado && !e.error) return null;
    return (
        <div className="lz-stats"><b>{e.enviado || 0}</b> enviados · 7 d
            {e.saltado > 0 && <> · {e.saltado} sin enviar</>}{e.error > 0 && <> · <span className="lz-err">{e.error} con error</span></>}
        </div>
    );
}

export function CajaAgenda({ id, tipo, agenda }) {
    const def = AGENDA[tipo];
    const paso = agenda[tipo] || {};
    const Icono = def.icono;
    return (
        <>
            <div className="lz-cab">
                <span className="lz-ico"><Icono size={14} /></span>
                <span className="lz-tt"><span>Automático · {def.canal}</span><b>{def.titulo}</b></span>
                {!prendido(tipo, agenda) && <span className="lz-apagado">apagado</span>}
            </div>
            <div className="lz-cuerpo">
                <span className="lz-nota">{def.cuando}</span>
                {paso.texto != null && <div className="lz-blq"><ConVariables texto={paso.texto} /></div>}
                {paso.plantilla != null && (tipo !== 'novino' || paso.plantilla) && (
                    <div className="lz-blq">Plantilla de WhatsApp <b className="lz-var">{paso.plantilla || 'sin elegir'}</b></div>
                )}
                {tipo === 'agendo' && <span className="lz-nota">Pasa la conversación a Confirmación. Era /agendo, a mano.</span>}
                {PROPIOS[tipo] && <span className="lz-nota">{PROPIOS[tipo].caja}</span>}
                {tipo === 'novino' && <span className="lz-nota">Si reagenda, la llamada nueva trae sus recordatorios.</span>}
                {SIGUE[tipo] && <div className="lz-salida lz-salida--eje" data-port={`${id}|sig`}><span>{SIGUE[tipo]}</span><i className="lz-pt" /></div>}
            </div>
            <Envios envios={agenda.envios?.[tipo]} />
        </>
    );
}

export function EditorAgenda({ tipo, agenda, puede, onGuardado }) {
    const [d, setD] = useState(() => JSON.parse(JSON.stringify(agenda)));
    const [guardando, setGuardando] = useState(false);
    const paso = d[tipo];
    const cambiar = (k, v) => setD({ ...d, [tipo]: { ...paso, [k]: v } });
    const guardar = async () => {
        setGuardando(true);
        try {
            const { envios, parametros, ...cuerpo } = d; // eslint-disable-line no-unused-vars
            await inboxApi.guardarEmbudo('conversion', { agenda: cuerpo });
            toast(prendido(tipo, d) ? 'Guardado: ya corre así' : 'Guardado');
            onGuardado();
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo guardar', 'error');
        } finally {
            setGuardando(false);
        }
    };
    const params = agenda.parametros?.[tipo] || [];
    return (
        <div className="lz-insp-grid">
            <p className="lz-nota">{AGENDA[tipo].cuando}. Lo escucha el motor en Thalamus: nadie tiene que avisar.</p>
            {!PROPIOS[tipo] && <Switch checked={d.activo} onChange={puede ? (v) => setD({ ...d, activo: v }) : undefined}
                label={d.activo ? 'Agenda automática prendida' : 'Agenda automática apagada'} />}
            {!(PROPIOS[tipo] ? agenda[tipo].on : agenda.activo) && <p className="lz-nota">Al prender, {(PROPIOS[tipo] || PROPIOS.confirma).candado}</p>}
            <Switch checked={paso.on} onChange={puede ? (v) => cambiar('on', v) : undefined} label={`${AGENDA[tipo].titulo}: ${paso.on ? 'sí' : 'no'}`} />
            {PROPIOS[tipo] && <p className="lz-nota">{PROPIOS[tipo].frena} Funciona aunque el resto de Agenda esté apagado.</p>}
            {paso.texto != null && (
                <>
                    <h3 className="lz-insp-h">Mensaje por Instagram</h3>
                    <TextArea value={paso.texto} onChange={(e) => cambiar('texto', e.target.value)} disabled={!puede} />
                    <p className="lz-nota">Variables: {'{nombre}'} {'{fecha_llamada}'} {'{hora_llamada}'} {'{link_llamada}'} {'{link_reagenda}'} {'{closer}'}.
                        Sale solo si el lead escribió en las últimas 24 h.</p>
                </>
            )}
            {paso.plantilla != null && (
                <>
                    <h3 className="lz-insp-h">{paso.texto != null ? 'Si la ventana está cerrada: plantilla de WhatsApp' : 'Plantilla de WhatsApp'}</h3>
                    <Input value={paso.plantilla} onChange={(e) => cambiar('plantilla', e.target.value)} disabled={!puede}
                        placeholder="nombre_de_la_plantilla" aria-label="Plantilla de WhatsApp" />
                    <p className="lz-nota">Tiene que estar aprobada en Meta. Completa, en orden: {params.map((p, i) => `{{${i + 1}}} = ${p}`).join(', ')}.</p>
                </>
            )}
            {puede && <Button variant="primary" onClick={guardar} disabled={guardando}>Guardar</Button>}
        </div>
    );
}
