// Los huecos sin llamadas de los días a la vista (`GET /sales-max/bloques`, ADR-W694): de una persona o, para la dirección,
// de todo el equipo. Se recuerdan entre vistas; con cada cambio del mazo (`version`) se piden de nuevo.
import { useMemo } from 'react';
import api from '../services/api';
import { useDatosCacheados } from '../services/cacheDeVistas';

const NADA = [];
/** `de`: de quién se muestran; null = de nadie. → { bloques: [{inicio, fin}] en ms, dia(iso) → {pendientes, hechas, segundos} }. */
export function useBloques({ desde, hasta, de, equipo, activo, version = 0 }) {
    const clave = activo && desde ? `salesmax:bloques:${desde}:${hasta}:${equipo ? 1 : 0}` : null;
    const { datos } = useDatosCacheados(clave, (signal) => api.get('/sales-max/bloques', { params: { desde, hasta, equipo: equipo ? 1 : undefined }, signal, skipBugReport: true }).then((r) => r.data), { version });
    return useMemo(() => ({
        bloques: de == null ? NADA : (datos?.bloques || NADA).filter((b) => String(b.persona_id) === String(de)),
        dia: (iso) => datos?.dias?.[`${de}:${iso}`] || null,
    }), [datos, de]);
}
