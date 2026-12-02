import { useCallback, useRef, useState } from 'react';
import api from '../../../../services/api';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';

/** Los parámetros del pedido para el filtro único de Workshop (`filtroTalleres.js`). */
export const consultaDeFiltro = (filtro) => {
    switch (filtro?.modo) {
        case 'ultimos': return { ultimos: filtro.n };
        case 'periodo': return filtro.desde && filtro.hasta ? { desde: filtro.desde, hasta: filtro.hasta } : {};
        case 'elegidos': return { ids: (filtro.ids || []).join(',') || '0' };
        default: return {};
    }
};

/**
 * Pide las correlaciones al backend (recordadas por filtro, ver `cacheDeVistas`: ir y volver entre
 * pestañas no las vuelve a pedir). `datos` queda en null hasta la primera respuesta; al cambiar
 * el filtro se deja a la vista lo anterior (`recargando`) en vez de vaciar la pantalla.
 */
export default function useCorrelaciones(filtro) {
    const [intento, setIntento] = useState(0);
    const consulta = consultaDeFiltro(filtro);
    const clave = new URLSearchParams(consulta).toString() || 'todos';
    const { datos: actuales, error, cargando } = useDatosCacheados(`workshop:correlaciones:${clave}`,
        (signal) => api.get('workshop/correlaciones', { params: consulta, signal }).then((res) => res.data),
        { version: intento, onError: (err) => console.error('Error cargando correlaciones:', err) });
    // Mientras llega otro filtro que no se vio, queda a la vista el anterior.
    const anterior = useRef(null);
    if (actuales) anterior.current = actuales;

    const reintentar = useCallback(() => setIntento((n) => n + 1), []);
    return { datos: actuales ?? anterior.current, falla: Boolean(error), recargando: cargando, reintentar };
}
