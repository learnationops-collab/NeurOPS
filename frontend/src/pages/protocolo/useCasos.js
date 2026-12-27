// Los casos de un protocolo y lo que se les puede hacer. Cada paso se marca en el servidor y vuelve la etapa nueva;
// el aviso trae «Deshacer» (el servidor lo permite un rato, mientras nadie haya marcado otro paso).
import { useCallback, useState } from 'react';
import api from '../../services/api';
import { useDatosCacheados } from '../../services/cacheDeVistas';
import { toast } from '../../components/standard';
import { mensajeDeError } from '../../components/ficha/fichaApi';
import { ACCIONES } from './modelo';

export function useCasos(protocolo, { meses, alcance }) {
    const [version, setVersion] = useState(0);
    const [marcando, setMarcando] = useState(false);
    const clave = `protocolo:${protocolo}:${meses}:${alcance}`;
    const { datos, error, cargando, setDatos } = useDatosCacheados(clave,
        (signal) => api.get(`/protocolo/${protocolo}/casos`, { params: { meses, alcance }, signal }).then((r) => r.data), { version });

    const aplicar = useCallback((parciales) => {
        const por = Object.fromEntries(parciales.map((p) => [p.id, p]));
        setDatos((prev) => (prev ? { ...prev, casos: prev.casos.map((c) => (por[c.id] ? { ...c, vuelta: false, ...por[c.id] } : c)) } : prev));
    }, [setDatos]);

    const deshacer = useCallback((eventos) => {
        api.post(`/protocolo/${protocolo}/deshacer`, { eventos })
            .then((r) => { aplicar(r.data.casos); toast('Deshecho'); })
            .catch((e) => toast(mensajeDeError(e), 'error'));
    }, [protocolo, aplicar]);

    /** Marca un paso (`clave` de ACCIONES) en una o varias personas. Devuelve si salió bien. */
    const marcar = useCallback(async (casos, claveAccion, extra = {}) => {
        const def = ACCIONES[claveAccion];
        if (!def?.accion || !casos.length) return false;
        setMarcando(true);
        try {
            const agendas = Object.fromEntries(casos.filter((c) => c.appointment_id).map((c) => [c.id, c.appointment_id]));
            const r = await api.post(`/protocolo/${protocolo}/accion`, { client_ids: casos.map((c) => c.id), accion: def.accion, agendas, ...extra });
            aplicar(r.data.casos);
            const texto = casos.length > 1 ? `${def.hecho} · ${casos.length} personas` : def.hecho;
            toast(texto, 'success', { label: 'Deshacer', onClick: () => deshacer(r.data.eventos) });
            return true;
        } catch (e) {
            toast(mensajeDeError(e), 'error');
            return false;
        } finally {
            setMarcando(false);
        }
    }, [protocolo, aplicar, deshacer]);

    /** Agenda la call por Thalamus (la misma de la ficha) y deja el caso en «Agendada». */
    const agendar = useCallback(async (caso, { fecha, closer_id }) => {
        const r = await api.post(`/protocolo/${protocolo}/casos/${caso.id}/agendar`, { fecha, closer_id, appointment_id: caso.appointment_id });
        aplicar([r.data.caso]);
        toast(ACCIONES.agendar.hecho);
        return r.data.agenda;
    }, [protocolo, aplicar]);

    return { datos, error, cargando, marcando, marcar, agendar, recargar: () => setVersion((v) => v + 1) };
}
