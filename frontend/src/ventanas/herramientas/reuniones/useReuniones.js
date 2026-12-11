import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../../services/api';
import { toast } from '../../../components/standard';

const SILENCIOSO = { skipBugReport: true };
export const mensajeDe = (e, porDefecto) => e?.response?.data?.mensaje || porDefecto;

/** La lista de reuniones analizadas (`GET /api/reuniones-learnito`) y el detalle de la elegida, con sus acciones. */
export default function useReuniones(inicial) {
    const [lista, setLista] = useState(null);     // null = cargando
    const [error, setError] = useState(null);
    const [sel, setSel] = useState(inicial || null);
    const [detalle, setDetalle] = useState(null);
    const [haciendo, setHaciendo] = useState(false);
    const pedido = useRef(0);

    const cargar = useCallback(async () => {
        try {
            const { data } = await api.get('/reuniones-learnito', SILENCIOSO);
            setLista(data);
            setError(null);
        } catch (e) {
            setError(mensajeDe(e, 'No se pudieron cargar las reuniones.'));
        }
    }, []);
    useEffect(() => { cargar(); }, [cargar]);

    useEffect(() => {
        if (!sel) return;
        const n = ++pedido.current;
        api.get(`/reuniones-learnito/${sel}`, SILENCIOSO)
            .then(({ data }) => { if (n === pedido.current) setDetalle(data); })
            .catch((e) => { if (n === pedido.current) { setDetalle(null); toast(mensajeDe(e, 'No se pudo abrir la reunión.'), 'error'); } });
    }, [sel]);

    const reemplazar = (data) => {
        setDetalle(data);
        setLista(l => (l ? { ...l, reuniones: l.reuniones.map(r => (r.id === data.id ? { ...r, ...data } : r)) } : l));
    };

    const accion = async (cuerpo, ok) => {
        if (!detalle || haciendo) return;
        setHaciendo(true);
        try {
            const { data } = await api.post(`/reuniones-learnito/${detalle.id}/accion`, cuerpo, SILENCIOSO);
            reemplazar(data);
            if (ok) toast(ok, 'success');
        } catch (e) {
            toast(mensajeDe(e, 'No se pudo hacer.'), 'error');
        } finally {
            setHaciendo(false);
        }
    };

    const reintentar = async () => {
        try {
            const { data } = await api.post(`/reuniones-learnito/${detalle.id}/reintentar`, {}, SILENCIOSO);
            toast(data.mensaje, 'success');
        } catch (e) {
            toast(mensajeDe(e, 'No se pudo reintentar.'), 'error');
        }
    };

    return { lista, error, sel, setSel, detalle: detalle && detalle.id === sel ? detalle : null, accion, haciendo, reintentar, recargar: cargar };
}
