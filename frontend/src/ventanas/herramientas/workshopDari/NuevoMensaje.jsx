// Un mensaje más para el grupo, solo en esta clase (ADR-W666): el día, la hora, a qué grupo y el texto.
import { useState } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import { Button, Input, Modal, ModalHeader, Select, TextArea, toast } from '../../../components/standard';
import { DIAS } from './EditarMensajes';
import { GRUPOS, hoyTaller, sumarDias } from './useMensajes';
import { diaCorto, mensajeDe } from './useWorkshopDari';

const DIA_MS = 86400000;

export default function NuevoMensaje({ taller, sumar, onListo, onClose }) {
    // Arranca en hoy si cae en la semana de la clase; si no, en el día de la clase.
    const [f, setF] = useState(() => {
        const dias = Math.round((Date.parse(hoyTaller()) - Date.parse(taller.date)) / DIA_MS);
        return { titulo: '', texto: '', grupo: 'ambos', hora: '', dias: DIAS.some((d) => d.value === dias) ? dias : 0 };
    });
    const [ocupado, setOcupado] = useState(false);
    const poner = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
    const opciones = DIAS.map((d) => ({ value: d.value, label: `${diaCorto(sumarDias(taller.date, d.value))} · ${d.label.toLowerCase()}` }));
    const guardar = () => {
        setOcupado(true);
        sumar(f).then((id) => { toast('Mensaje agregado', 'success'); onListo(id); })
            .catch((e) => { toast(mensajeDe(e, 'No se pudo agregar'), 'error'); setOcupado(false); });
    };
    return (
        <Modal onClose={onClose} labelledBy="ws-nuevo-t" className="ws-modal">
            <ModalHeader icon={<MessageSquarePlus aria-hidden="true" />} title="Nuevo mensaje al grupo" titleId="ws-nuevo-t"
                subtitle={`Solo para la clase del ${diaCorto(taller.date)}`} onClose={onClose} />
            <div className="ws-form">
                <Input aria-label="Título" placeholder="Título, para reconocerlo en la lista" maxLength={80} value={f.titulo} onChange={(e) => poner('titulo')(e.target.value)} />
                <div className="wd-fila">
                    <Select size="sm" label="Día" value={f.dias} options={opciones} onChange={(v) => poner('dias')(Number(v))} />
                    <Input type="time" aria-label="Hora de Brasil" value={f.hora} onChange={(e) => poner('hora')(e.target.value)} />
                    <span className="ws-s">de Brasil</span>
                    <Select size="sm" label="Grupo" value={f.grupo} options={GRUPOS} onChange={poner('grupo')} />
                </div>
                <TextArea aria-label="Texto" rows={6} value={f.texto} placeholder="Lo que se pega en el grupo" onChange={(e) => poner('texto')(e.target.value)} />
                <span className="ws-s">Podés usar {'{horas}'} (la de cada país), {'{fecha}'}, {'{meet}'} y {'{grupo}'}: se completan al copiar.</span>
                <div className="ws-pie">
                    <Button variant="ghost" onClick={onClose}>Cancelar</Button>
                    <Button variant="primary" disabled={ocupado || !f.titulo.trim() || !f.hora || !f.texto.trim()} onClick={guardar}>{ocupado ? 'Agregando…' : 'Agregar'}</Button>
                </div>
            </div>
        </Modal>
    );
}
