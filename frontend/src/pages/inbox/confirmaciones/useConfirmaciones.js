// Las llamadas de Confirmar (ADR-W623, ADR-W689): las del tablero de Confirmar del triage (`/closer/deck`, también
// «Ya pasaron» con `pasadas=1`, ADR-W580) más, de cada una, su conversación de WhatsApp del número de ventas y sus
// recordatorios (`/inbox/confirmaciones/datos`). Se vuelve a pedir cada minuto con la pestaña a la vista.
import { useCallback, useEffect, useState } from 'react';
import api from '../../../services/api';
import cadaVisible from '../../../hooks/cadaVisible';
import { ejecutarAccion, mensajeDeError } from '../../../components/ficha/fichaApi';
import { toast } from '../../../components/standard';
import { ETAPAS_CONFIRMACION, etapaDeConfirmacion } from '../../closer/confirmar/etapas';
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

    const enLasDos = useCallback((f) => { setLlamadas((l) => l && f(l)); setPasadas((l) => l && f(l)); }, []);
    const quitar = useCallback((id) => enLasDos((l) => l.filter((x) => x.id !== id)), [enLasDos]);

    // Cambiar la etapa desde el Embudo, con las mismas acciones que la ficha (`PATCH /ficha/<id>/confirmacion`). A
    // Confirmado es «Listo»; sacarla de Confirmado es «Deshacer» y, si va a Sin confirmar, además baja la etapa. Se ve al
    // instante y, si no se guarda, vuelve a su columna.
    const mover = useCallback(async (lead, destino) => {
        const desde = etapaDeConfirmacion(lead);
        if (desde === destino) return;
        const aplicar = (campos) => enLasDos((l) => l.map((x) => (x.id === lead.id ? { ...x, ...campos } : x)));
        aplicar(destino === 'confirmado' ? { result: 'Confirmado', confirmation_stage: 'confirmado' }
            : { result: destino === 'por_contactar' ? 'por_confirmar' : 'conversando', confirmation_stage: destino });
        try {
            if (destino === 'confirmado') {
                await ejecutarAccion('cerrar_confirmacion', lead.id);
            } else {
                if (desde === 'confirmado') await ejecutarAccion('etapa_confirmacion', lead.id, { cerrada: false });
                if (destino === 'por_contactar' || desde !== 'confirmado') await ejecutarAccion('etapa_confirmacion', lead.id, { etapa: destino });
            }
            toast(`${lead.lead_name || 'Lead'}: ${ETAPAS_CONFIRMACION.find((e) => e.clave === destino).titulo}`, 'success');
        } catch (e) {
            aplicar({ result: lead.result, confirmation_stage: lead.confirmation_stage });
            toast(mensajeDeError(e) || 'No se pudo cambiar la etapa', 'error');
        }
        await pedir();
    }, [enLasDos, pedir]);

    return { llamadas, pasadas, extra, activos, error, recargar: pedir, actualizar, mover, quitar };
}
