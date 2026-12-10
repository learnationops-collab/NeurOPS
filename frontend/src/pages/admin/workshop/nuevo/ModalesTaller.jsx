import { useState } from 'react';
import { Check, Loader2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../../services/api';
import { Button } from '../../../../components/standard';
import ModalPlan from '../planificar/ModalPlan';
import { aInicioUtc } from '../agendaTaller';
import CamposTaller, { cuerpoDe, formDe } from './CamposTaller';
import HorasPorPais from './HorasPorPais';

/** Cambiar día, hora y links de un taller programado, viendo la hora de cada país mientras se edita. */
export const ModalEditarTaller = ({ taller, onCerrar, onGuardado }) => {
    const [form, setForm] = useState(() => formDe(taller));
    const [enviando, setEnviando] = useState(false);
    const inicio = aInicioUtc(form.fecha, form.hora);

    const guardar = async () => {
        if (enviando || !inicio) return;
        setEnviando(true);
        try {
            await api.put(`workshop/events/${taller.id}`, cuerpoDe(form));
            toast.success('Workshop guardado');
            onGuardado();
            onCerrar();
        } catch (err) {
            toast.error(err.response?.data?.error || 'No se pudo guardar el workshop');
        } finally {
            setEnviando(false);
        }
    };

    return (
        <ModalPlan titulo="Editar workshop" bajada={taller.name} className="wp-modal--ancho" onCerrar={onCerrar} onSubmit={guardar} cerrable={!enviando}
            pie={(
                <>
                    <Button onClick={onCerrar} disabled={enviando}>Cancelar</Button>
                    <Button type="submit" variant="primary" disabled={enviando || !inicio}
                        icon={enviando ? <Loader2 className="mk-gira" aria-hidden="true" /> : <Check aria-hidden="true" />}>
                        Guardar
                    </Button>
                </>
            )}>
            <CamposTaller form={form} pasado onCambio={(clave, valor) => setForm((f) => ({ ...f, [clave]: valor }))} />
            <HorasPorPais inicio={inicio} />
        </ModalPlan>
    );
};

export const ModalBorrarTaller = ({ taller, onCerrar, onBorrado }) => {
    const [enviando, setEnviando] = useState(false);

    const borrar = async () => {
        if (enviando) return;
        setEnviando(true);
        try {
            await api.delete(`workshop/events/${taller.id}`);
            toast.success('Workshop eliminado');
            onBorrado();
            onCerrar();
        } catch (err) {
            toast.error(err.response?.data?.error || 'No se pudo eliminar el workshop');
            setEnviando(false);
        }
    };

    return (
        <ModalPlan titulo="¿Eliminar este workshop?" bajada={taller.name} onCerrar={onCerrar} onSubmit={borrar} cerrable={!enviando}
            pie={(
                <>
                    <Button onClick={onCerrar} disabled={enviando}>Cancelar</Button>
                    <Button type="submit" variant="dangerSolid" disabled={enviando} icon={<Trash2 aria-hidden="true" />}>Eliminar</Button>
                </>
            )}>
            <p className="t-sm mut">Sale de las landings y de la lista. No se puede deshacer.</p>
        </ModalPlan>
    );
};
