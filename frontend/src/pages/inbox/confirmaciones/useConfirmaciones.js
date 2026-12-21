// Las llamadas de Inbox › Confirmaciones (ADR-W623): las del tablero de Confirmar del triage (`/closer/deck`, también
// «Ya pasaron» con `pasadas=1`, ADR-W580) más, de cada una, su conversación de WhatsApp del número de ventas y sus
// recordatorios (`/inbox/confirmaciones/datos`). Se vuelve a pedir cada minuto con la pestaña a la vista.
import { useCallback, useEffect, useState } from 'react';
import api from '../../../services/api';
import cadaVisible from '../../../hooks/cadaVisible';
import { inboxApi } from '../api';

const REFRESCO = 60000;
const dos = (n) => String(n).padStart(2, '0');
export const diaLocal = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

export default function useConfirmaciones() {
    const [llamadas, setLlamadas] = useState(null);
    const [pasadas, setPasadas] = useState(null);
    const [extra, setExtra] = useState({});
    const [activos, setActivos] = useState(true);
    const [error, setError] = useState(null);

    const pedir = useCallback(async () => {
        const fecha = diaLocal(new Date());
        try {
            const [a, b] = await Promise.all([
                api.get('/closer/deck', { params: { step: 'confirmations', selected_date: fecha } }),
                api.get('/closer/deck', { params: { step: 'confirmations', selected_date: fecha, pasadas: 1 } }),
            ]);
            setLlamadas(a.data || []);
            setPasadas(b.data || []);
            setError(null);
            const ids = [...(a.data || []), ...(b.data || [])].map((x) => x.id);
            if (ids.length) {
                const d = await inboxApi.confirmaciones(ids);
                setExtra(d.agendas || {});
                setActivos(!!d.recordatorios_activos);
            }
        } catch {
            setError('No se pudieron cargar las llamadas');
        }
    }, []);

    useEffect(() => {
        pedir();
        return cadaVisible(pedir, REFRESCO);
    }, [pedir]);

    // Después de prender o apagar un recordatorio: el servidor devuelve lo de esa llamada.
    const actualizar = useCallback((d) => setExtra((e) => ({ ...e, ...(d?.agendas || {}) })), []);

    return { llamadas, pasadas, extra, activos, error, recargar: pedir, actualizar };
}
