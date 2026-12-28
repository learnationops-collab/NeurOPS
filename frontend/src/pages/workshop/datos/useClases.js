// Las clases que ya pasaron, con todos sus números (/api/workshop/dari/<id>/historial). Se piden recién cuando hacen falta.
import { useCallback, useEffect, useState } from 'react';
import api from '../../../services/api';
import { mensajeDe } from './useWorkshopDari';

export function useClases(tallerId, hacenFalta) {
    const [lista, setLista] = useState(null);
    const [error, setError] = useState('');
    const pedir = useCallback(() => api.get(`/workshop/dari/${tallerId}/historial`)
        .then((r) => { setLista(r.data.talleres); setError(''); }).catch((e) => setError(mensajeDe(e, 'No se pudieron cargar las clases'))), [tallerId]);
    useEffect(() => { if (hacenFalta) pedir(); }, [hacenFalta, pedir]);
    return { lista, error };
}
