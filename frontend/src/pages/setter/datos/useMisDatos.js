import { useEffect, useMemo, useState } from 'react';
import api from '../../../services/api';
import { agregar } from './calculos';

/**
 * Mis datos del período (`/setter/mis-datos`) y, si se eligió, con qué se compara (`/setter/mis-datos/comparar`).
 * Cada pedido tiene su estado: al cambiar el período, lo anterior queda a la vista (atenuado) hasta que llega lo nuevo.
 */
export default function useMisDatos(desde, hasta, con) {
    const [datos, setDatos] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState(null);
    const [cmp, setCmp] = useState(null);
    const [cargandoCmp, setCargandoCmp] = useState(false);

    useEffect(() => {
        let vivo = true;
        setCargando(true);
        setError(null);
        api.get('/setter/mis-datos', { params: { desde, hasta } })
            .then((r) => { if (vivo) setDatos(r.data); })
            .catch((e) => { if (vivo) setError(e?.response?.data?.error || 'No se pudieron cargar tus datos.'); })
            .finally(() => { if (vivo) setCargando(false); });
        return () => { vivo = false; };
    }, [desde, hasta]);

    useEffect(() => {
        if (!con) { setCmp(null); return undefined; }
        let vivo = true;
        setCargandoCmp(true);
        api.get('/setter/mis-datos/comparar', { params: { desde, hasta, con } })
            .then((r) => { if (vivo) setCmp(r.data); })
            .catch(() => { if (vivo) setCmp(null); })
            .finally(() => { if (vivo) setCargandoCmp(false); });
        return () => { vivo = false; };
    }, [desde, hasta, con]);

    const agregado = useMemo(() => (datos ? agregar(datos.listas) : null), [datos]);
    return { datos, agregado, cargando, error, cmp, cargandoCmp };
}
