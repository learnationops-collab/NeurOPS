// «Contestó» en un seguimiento de triage (ADR-W241, W694): cómo sigue, sin tocar el resultado de la llamada. Pasar a closing
// y el low ticket se reportan en la ficha. También confirma el cierre cuando era el último contacto.
import { useState } from 'react';
import { Ban, CalendarCheck, Clock, MessageCircle, Tag, Target, XCircle } from 'lucide-react';
import { Button, Input, Modal, ModalHeader } from '../../components/standard';
import { datetimeLocalToUtcIso } from '../../utils/datetime';

const SALIDAS = [
    { id: 'agendo', label: 'Agendó', Icono: CalendarCheck, c: 'var(--pt-grupo)' },
    { id: 'closing', label: 'Pasa a closing', Icono: Target, c: 'var(--pt-propuesta)', ficha: true },
    { id: 'low_ticket', label: 'Low ticket', Icono: Tag, c: 'var(--pt-agendada)', ficha: true },
    { id: 'mas_adelante', label: 'Más adelante', Icono: Clock, c: 'var(--pt-contactado)' },
    { id: 'no_interesa', label: 'No le interesa', Icono: XCircle, c: 'var(--pt-apagado)' },
];
const QUE = { agendo: ['Agendar', (v) => !!v.cuando, (v) => ({ fecha: datetimeLocalToUtcIso(v.cuando) })], mas_adelante: ['Guardar', () => true, (v) => ({ fecha: v.fecha || null, nota: v.nota || '' })],
    no_interesa: ['Cerrar seguimiento', (v) => !!v.motivo, (v) => ({ motivo: v.motivo, nota: v.nota || '' })] };

/** `cerrar`: era el último contacto y no respondió. `onGuardar(cuerpo)` devuelve true si quedó. `onFicha()`: se reporta ahí. */
export default function SalidaSeguimiento({ caso, tope, cerrar = false, motivos, onGuardar, onFicha, onCerrar }) {
    const [salida, setSalida] = useState(null);
    const [valor, setValor] = useState({});
    const [guardando, setGuardando] = useState(false);
    const cambiar = (c) => setValor((v) => ({ ...v, ...c }));
    const guardar = async (cuerpo) => { setGuardando(true); if (!(await onGuardar(cuerpo))) setGuardando(false); };
    const [rotulo, puede, armar] = QUE[salida] || [];
    return (
        <Modal onClose={onCerrar} className="pt-ventana" labelledBy="pt-salida-t">
            <ModalHeader titleId="pt-salida-t" icon={<span className="pt-ico-m" aria-hidden="true">{cerrar ? <Ban size={17} /> : <MessageCircle size={17} />}</span>}
                title={cerrar ? '¿Cerrar el seguimiento?' : '¿Qué pasó?'} subtitle={cerrar ? `${caso.nombre} · no respondió a ${tope} contactos` : caso.nombre} onClose={onCerrar} />
            {cerrar ? (
                <div className="sm-pie"><Button onClick={onCerrar}>Cancelar</Button><Button variant="dangerSolid" disabled={guardando} onClick={() => guardar({ accion: 'no_respondio', cerrar: true })}>Cerrar seguimiento</Button></div>
            ) : (
                <>
                    <div className="pt-pasos">
                        {SALIDAS.map((s, i) => <button key={s.id} type="button" className="pt-paso" style={{ '--c': s.c, '--d': i * 30 + 'ms' }} aria-pressed={salida === s.id} onClick={() => (s.ficha ? onFicha() : setSalida(s.id))}><s.Icono size={15} aria-hidden="true" />{s.label}</button>)}
                    </div>
                    {salida && (
                        <div className="sm-campos" key={salida}>
                            {salida === 'agendo' && <Input type="datetime-local" variant="date" aria-label="Día y hora de la llamada" value={valor.cuando || ''} onChange={(e) => cambiar({ cuando: e.target.value })} />}
                            {salida === 'mas_adelante' && <label>¿Cuándo le volvés a escribir?<Input type="date" variant="date" value={valor.fecha || ''} onChange={(e) => cambiar({ fecha: e.target.value })} /><small>Sin fecha, te avisa.</small></label>}
                            {salida === 'no_interesa' && (
                                <div className="pt-pasos" role="group" aria-label="Por qué">
                                    {Object.entries(motivos || {}).map(([k, n]) => <button key={k} type="button" className="pt-paso" aria-pressed={valor.motivo === k} onClick={() => cambiar({ motivo: k })}>{n}</button>)}
                                </div>
                            )}
                            {salida !== 'agendo' && <Input placeholder="Nota (opcional)" aria-label="Nota" maxLength={200} value={valor.nota || ''} onChange={(e) => cambiar({ nota: e.target.value })} />}
                            <div className="sm-pie"><Button variant={salida === 'no_interesa' ? 'dangerSolid' : 'primary'} disabled={guardando || !puede(valor)} onClick={() => guardar({ accion: salida, ...armar(valor) })}>{rotulo}</Button></div>
                        </div>
                    )}
                </>
            )}
        </Modal>
    );
}
