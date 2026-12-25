// Interruptor de los días sin setters (ADR-W648): prendido, cada palabra clave contesta con los mensajes que
// invitan a la clase del sábado y mandan el grupo de WhatsApp (app/automatizaciones/inactividad.py).
import { useEffect, useState } from 'react';
import { Moon } from 'lucide-react';
import { Switch, toast } from '../../../components/standard';
import { inboxApi } from '../api';

const TIP = {
    si: 'Inactividad prendida|Los leads nuevos reciben la invitación a la clase del sábado y el link del grupo de WhatsApp.',
    no: 'Inactividad|Prendela cuando no hay setters: los leads nuevos van a la clase del sábado y al grupo de WhatsApp.',
};

export default function Inactividad({ puedeEditar }) {
    const [estado, setEstado] = useState(null);
    const [guardando, setGuardando] = useState(false);
    useEffect(() => { inboxApi.inactividad().then(setEstado).catch(() => setEstado(null)); }, []);
    if (!estado?.disponible) return null;

    const cambiar = async (activa, deshacer = true) => {
        setGuardando(true);
        try {
            const nuevo = await inboxApi.cambiarInactividad(activa);
            setEstado(nuevo);
            const falta = activa && nuevo.sin_mensajes.length ? `. Siguen igual: ${nuevo.sin_mensajes.join(', ')}` : '';
            toast(`${activa ? 'Inactividad prendida' : 'Inactividad apagada'}${falta}`, 'success',
                deshacer ? { label: 'Deshacer', onClick: () => cambiar(!activa, false) } : null);
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo cambiar la inactividad', 'error');
        } finally {
            setGuardando(false);
        }
    };

    return (
        <span className={`cp-inactividad${estado.activa ? ' es-activa' : ''}`} data-tip={TIP[estado.activa ? 'si' : 'no']}>
            <Moon size={15} aria-hidden="true" />
            <span>Inactividad</span>
            <Switch label="Inactividad" checked={estado.activa} onChange={cambiar} disabled={guardando || !puedeEditar} />
        </span>
    );
}
