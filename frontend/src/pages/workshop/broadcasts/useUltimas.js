// Cómo le fue a cada mensaje en una clase anterior (`/whatsapp/flujos/ultimas`). Se reconoce por el nombre: al copiarse de una
// clase a otra lo conserva.
import { useCallback, useEffect, useState } from 'react';
import api from '../../../services/api';
import { esPlantilla } from './revisar';

export const POCOS = 20;   // el mismo tope que `flujo_historial.POCOS`
export const parte = (n, de) => Math.round((n / de) * 100);

export function useUltimas(tallerId) {
    const [datos, setDatos] = useState(null);   // null mientras llega; false si no se pudo
    useEffect(() => {
        let sigue = true;
        setDatos(null);
        api.get('/whatsapp/flujos/ultimas', { params: { taller: tallerId } }).then((r) => sigue && setDatos(r.data.ultimas))
            .catch((e) => { console.error('No se pudo leer cómo les fue antes', e); if (sigue) setDatos(false); });
        return () => { sigue = false; };
    }, [tallerId]);
    /** Lo de ese mensaje, null si nunca salió, undefined si no se sabe. */
    return useCallback((p) => (datos ? datos[`${esPlantilla(p) ? 'p' : 'm'}|${p.n.trim().toLowerCase()}`] || null : undefined), [datos]);
}
