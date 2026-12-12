// Los broadcasts sobre cualquier cosa (ADR-W522, /api/whatsapp/broadcasts): la lista, uno abierto y sus fuentes.
// Mientras alguno está saliendo, la lista se vuelve a pedir cada pocos segundos.
import { useCallback, useEffect, useState } from 'react';
import api from '../../../services/api';

const REFRESCO = 8000;
export const mensajeDe = (e, fallback) => e?.response?.data?.message || fallback;

export function useListaBroadcasts() {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(null);
    const pedir = useCallback(() => api.get('/whatsapp/broadcasts')
        .then((r) => { setDatos(r.data); setError(null); })
        .catch((e) => setError(mensajeDe(e, 'No se pudieron cargar los broadcasts'))), []);
    useEffect(() => { pedir(); }, [pedir]);
    const saliendo = (datos?.broadcasts || []).some((b) => b.estado === 'saliendo' || b.estado === 'programado');
    useEffect(() => {
        if (!saliendo) return undefined;
        const cada = setInterval(pedir, REFRESCO);
        return () => clearInterval(cada);
    }, [saliendo, pedir]);
    const crear = (nombre, categoria) => api.post('/whatsapp/broadcasts', { nombre, categoria }).then((r) => { pedir(); return r.data; });
    return { datos, error, recargar: pedir, crear };
}

/** Uno abierto: cada acción devuelve el broadcast al día (con su audiencia) y lo deja en `b`. */
export function useBroadcastAbierto(id) {
    const [b, setB] = useState(null);
    const [error, setError] = useState(null);
    const url = `/whatsapp/broadcasts/${id}`;
    const pedir = useCallback(() => (id ? api.get(url).then((r) => setB(r.data))
        .catch((e) => setError(mensajeDe(e, 'No se pudo abrir el broadcast'))) : Promise.resolve()), [id, url]);
    useEffect(() => { pedir(); }, [pedir]);
    const saliendo = b?.estado === 'saliendo' || b?.estado === 'programado';
    useEffect(() => {
        if (!saliendo) return undefined;
        const cada = setInterval(pedir, REFRESCO);
        return () => clearInterval(cada);
    }, [saliendo, pedir]);
    const con = (p) => p.then((r) => { setB(r.data); return r.data; });
    return {
        b, error, recargar: pedir,
        guardar: (cambios) => con(api.put(url, cambios)),
        sumar: (fuente) => con(api.post(`${url}/sumar`, fuente)),
        mandar: () => con(api.post(`${url}/mandar`)),
        frenar: () => con(api.post(`${url}/frenar`)),
        borrar: () => api.delete(url),
    };
}

/** Lo que pide cada paso al abrirse (`que`: listas, academia, flujos), cada uno con su esqueleto. */
export function useFuentes(...que) {
    const [listas, setListas] = useState(null);
    const [academia, setAcademia] = useState(null);
    const [flujos, setFlujos] = useState(null);
    const clave = que.join(',');
    useEffect(() => {
        if (clave.includes('listas')) api.get('/whatsapp/broadcasts/listas').then((r) => setListas(r.data.listas || [])).catch(() => setListas([]));
        if (clave.includes('academia')) api.get('/whatsapp/broadcasts/academia').then((r) => setAcademia({ grupos: r.data.grupos || {}, ok: !!r.data.academia_ok })).catch(() => setAcademia({ grupos: {}, ok: false }));
        if (clave.includes('flujos')) api.get('/whatsapp/broadcasts/flujos').then((r) => setFlujos(r.data.flujos || [])).catch(() => setFlujos([]));
    }, [clave]);
    return { listas, academia, flujos };
}

/** Cuántos salen cada día: hoy lo que queda del tope y después el tope entero (hasta 7 días a la vista). */
export function plan(porMandar, hoy) {
    const libres = Math.max(0, (hoy?.tope || 0) - (hoy?.usados || 0));
    const dias = [];
    let resto = porMandar;
    let cupo = libres;
    while (resto > 0 && dias.length < 7) {
        const n = Math.min(resto, cupo);
        dias.push(n);
        resto -= n;
        cupo = hoy?.tope || 0;
        if (!cupo) break;
    }
    return { dias, resto, libres };
}
