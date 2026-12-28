// Sumarle una tarea a una o varias personas (ADR-W694): qué, a quién y para qué día. Les aparece en el checklist de Sales
// Maximization de ese día, con un aviso.
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Check, ListChecks } from 'lucide-react';
import { Avatar, Button, Input, Modal, ModalHeader, Segmented } from '../../../../components/standard';
import { mensajeDeError } from '../../../../components/ficha/fichaApi';
import api from '../../../../services/api';
import { colorDe } from '../../../../salesMax/colas';
import { localDateFromNow, localToday } from '../../../../utils/datetime';

export default function NuevaTarea({ personas, iniciales, onCerrar, onLista }) {
    const [titulo, setTitulo] = useState('');
    const [quienes, setQuienes] = useState(() => new Set(iniciales));
    const [cuando, setCuando] = useState('hoy');
    const [fecha, setFecha] = useState('');
    const [guardando, setGuardando] = useState(false);
    const hoy = localToday(), dia = cuando === 'hoy' ? hoy : cuando === 'manana' ? localDateFromNow(1) : fecha;
    const puede = titulo.trim() && quienes.size > 0 && dia && !guardando;
    const alternar = (id) => setQuienes((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    const todos = quienes.size === personas.length;
    const guardar = async (e) => {
        e.preventDefault();
        if (!puede) return;
        setGuardando(true);
        try {
            await api.post('/sales-max/tareas', { titulo: titulo.trim(), personas: [...quienes], fecha: dia });
            toast.success(quienes.size === 1 ? 'Tarea agregada' : `Tarea agregada a ${quienes.size}`);
            onLista();
        } catch (err) { toast.error(mensajeDeError(err)); setGuardando(false); }
    };
    return (
        <Modal onClose={onCerrar} className="sme-modal" labelledBy="sme-tarea-t">
            <ModalHeader titleId="sme-tarea-t" icon={<span className="sme-ico" style={{ '--c': '#8B6CF0' }} aria-hidden="true"><ListChecks size={17} /></span>} title="Nueva tarea" onClose={onCerrar} />
            <form className="sme-form" onSubmit={guardar}>
                <Input aria-label="Tarea" name="tarea" placeholder="Qué hay que hacer" maxLength={200} autoComplete="off" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
                <div className="sme-form-f"><span>Para</span><button type="button" className="sme-todos" onClick={() => setQuienes(new Set(todos ? [] : personas.map((p) => p.id)))}>{todos ? 'Ninguno' : 'Todos'}</button></div>
                <div className="sme-gente" role="group" aria-label="Para quién">
                    {personas.map((p) => (
                        <button key={p.id} type="button" aria-pressed={quienes.has(p.id)} onClick={() => alternar(p.id)}>
                            {quienes.has(p.id) ? <span className="sme-ok" aria-hidden="true"><Check size={13} /></span> : <Avatar name={p.nombre} color={colorDe(p.id)} size="xs" />}{p.nombre}
                        </button>
                    ))}
                </div>
                <div className="sme-dia">
                    <Segmented label="Qué día" value={cuando} onChange={setCuando} options={[{ value: 'hoy', label: 'Hoy' }, { value: 'manana', label: 'Mañana' }, { value: 'otro', label: 'Otro día' }]} />
                    {cuando === 'otro' && <Input type="date" variant="date" aria-label="Día" min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} />}
                </div>
                <div className="sme-pie"><Button onClick={onCerrar}>Cancelar</Button><Button type="submit" variant="primary" disabled={!puede}>{quienes.size > 1 ? `Agregar a ${quienes.size}` : 'Agregar'}</Button></div>
            </form>
        </Modal>
    );
}
