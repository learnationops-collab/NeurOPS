// Eventos especiales (ADR-W299, ADR-W630): lo que pasa fuera del camino y corta el flujo donde esté el lead. Van al
// final de la lista de pasos; el editor dice qué hace cada uno y deja prenderlo y cambiar su mensaje. Los corre
// `eventos.py`; valen para todos los embudos y se guardan en Conversión.
import { useState } from 'react';
import { Ban, CalendarClock, CreditCard, XCircle } from 'lucide-react';
import { Button, Switch, TextArea, toast } from '../../../../components/standard';
import { inboxApi } from '../../api';

export const EVENTOS = {
    cancelo: { icono: XCircle, titulo: 'Canceló la llamada', de: 'La agenda', etapas: 'Si está en Confirmación',
        hace: ['Le escribe para elegir otro horario', 'Corta los recordatorios', 'Vuelve a la etapa Link'] },
    reprogramo: { icono: CalendarClock, titulo: 'Reprogramó', de: 'La agenda', etapas: 'La llamada nueva de una reagendada',
        hace: ['Le confirma el día y la hora nuevos', 'Los recordatorios salen con la hora nueva'] },
    pago: { icono: CreditCard, titulo: 'Pagó', de: 'Ventas', etapas: 'En todas las etapas',
        hace: ['Corta el bot y los seguimientos automáticos', 'Queda como cliente'] },
    baja: { icono: Ban, titulo: 'Pide que no le escriban más', de: 'El chat', etapas: 'En todas las etapas',
        hace: ['Corta el bot y los seguimientos automáticos', 'Avisa al setter con una nota', 'Si vuelve a escribir una palabra clave, recibe de nuevo'] },
};
const COLOR = 'var(--danger, #E85C4A)';

/** Las filas del grupo «Fuera del camino» para la lista de pasos. */
export const filasEventos = (eventos) => Object.entries(EVENTOS).map(([k, def]) => {
    const on = !!eventos?.[k]?.on;
    const n = eventos?.semana?.[k] || 0;
    return { id: `ev:${k}`, color: COLOR, icono: def.icono, titulo: def.titulo, apagado: !on,
        sub: `${def.de}${on ? (n ? ` · ${n} esta semana` : '') : ' · apagado'}` };
});

export function EditorEvento({ tipo, eventos, puede, onGuardado }) {
    const def = EVENTOS[tipo];
    const [paso, setPaso] = useState(() => ({ ...(eventos?.[tipo] || {}) }));
    const [guardando, setGuardando] = useState(false);
    const guardar = async () => {
        setGuardando(true);
        try {
            await inboxApi.guardarEmbudo('conversion', { eventos: { [tipo]: paso } });
            toast(paso.on ? 'Guardado: ya corre así' : 'Guardado');
            onGuardado();
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo guardar', 'error');
        } finally {
            setGuardando(false);
        }
    };
    return (
        <div className="lz-insp lz-insp--evento">
            <div className="lz-insp-cab"><span className="lz-insp-tt"><span>Fuera del camino · lo avisa {def.de.toLowerCase()}</span><b>{def.titulo}</b></span></div>
            <div className="lz-insp-cuerpo lz-insp-grid">
                <p className="lz-nota">No es un paso del camino: pasa en cualquier momento y corta el flujo donde esté el lead. {def.etapas}. Vale para todos los embudos.</p>
                <Switch checked={!!paso.on} onChange={puede ? (v) => setPaso({ ...paso, on: v }) : undefined} label={paso.on ? 'Prendido' : 'Apagado'} />
                <h3 className="lz-insp-h">Qué hace, en orden</h3>
                <ol className="ps-ev-hace">{def.hace.map((h) => <li key={h}>{h}</li>)}</ol>
                {paso.texto != null && (
                    <>
                        <h3 className="lz-insp-h">Mensaje por Instagram</h3>
                        <TextArea value={paso.texto} onChange={(e) => setPaso({ ...paso, texto: e.target.value })} disabled={!puede} />
                        <p className="lz-nota">Variables: {'{nombre}'} {'{fecha_llamada}'} {'{hora_llamada}'} {'{link_reagenda}'} {'{closer}'}.
                            Sale solo si el lead escribió en las últimas 24 h.</p>
                    </>
                )}
                {eventos?.semana?.[tipo] > 0 && <p className="lz-nota">Pasó {eventos.semana[tipo]} {eventos.semana[tipo] === 1 ? 'vez' : 'veces'} en los últimos 7 días.</p>}
                {puede && <Button variant="primary" onClick={guardar} disabled={guardando}>Guardar</Button>}
                {!puede && <p className="lz-nota">Los eventos los cambia la dirección comercial.</p>}
            </div>
        </div>
    );
}
