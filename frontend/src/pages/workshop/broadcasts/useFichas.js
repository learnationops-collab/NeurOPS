// Las plantillas de WhatsApp (/api/whatsapp/fichas, ADR-W688): las de Meta y los borradores, con su estado y dónde se usan.
import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../../../services/api';
import { mensajeDe } from '../datos/useWorkshopDari';

const REFRESCO = 60000;   // Meta aprueba en minutos: si hay una en revisión, se vuelve a mirar

export function subirArchivo(archivo) {
    const datos = new FormData();
    datos.append('file', archivo);
    return api.post('/whatsapp/archivos', datos).then((r) => r.data);
}

export function useFichas() {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState('');
    const pedir = useCallback(() => api.get('/whatsapp/fichas').then((r) => { setDatos(r.data); setError(''); })
        .catch((e) => setError(mensajeDe(e, 'No se pudieron cargar las plantillas'))), []);
    useEffect(() => { pedir(); }, [pedir]);
    const enRevision = !!datos?.fichas.some((f) => f.st === 'rev');
    useEffect(() => {
        if (!enRevision) return undefined;
        const cada = setInterval(() => { if (document.visibilityState === 'visible') pedir(); }, REFRESCO);
        return () => clearInterval(cada);
    }, [enRevision, pedir]);

    const acciones = useMemo(() => {
        /** La que vuelve reemplaza a la que se editó: un borrador mandado deja de ser borrador y cambia de id. */
        const quedo = (id) => (r) => {
            const f = r.data.ficha;
            const sobra = (x) => x.id === f.id || x.id === id || (x.st === 'no' && x.id === f.de);
            setDatos((d) => ({ ...d, fichas: [f, ...d.fichas.filter((x) => !sobra(x))] }));
            return f;
        };
        return {
            borrador: (f) => api.post('/whatsapp/fichas', f).then(quedo(f.id)),
            mandar: (f) => api.post('/whatsapp/fichas/mandar', f).then(quedo(f.id)),
            borrar: (id) => api.delete(`/whatsapp/fichas/${id}`).then(() => { setDatos((d) => ({ ...d, fichas: d.fichas.filter((x) => x.id !== id) })); pedir(); }),
            etiquetar: (nombre, etiquetas) => api.put(`/whatsapp/plantillas/${nombre}/etiquetas`, { etiquetas }).then((r) => setDatos((d) => ({
                ...d, etiquetas: { ...d.etiquetas, [nombre]: r.data.etiquetas }, catalogo: [...new Set([...d.catalogo, ...r.data.etiquetas])],
            }))),
        };
    }, [pedir]);
    /** La plantilla con ese nombre; null si no existe; undefined si todavía no se sabe. */
    const ficha = useCallback((nombre) => {
        if (!nombre || !datos || (datos.problema && !datos.fichas.some((f) => f.n === nombre))) return undefined;
        const lista = datos.fichas.filter((f) => f.n === nombre);
        return lista.find((f) => f.st === 'ok') || lista[0] || null;
    }, [datos]);
    return { ...(datos || { fichas: [], usos: {}, etiquetas: {}, catalogo: [] }), listo: !!datos, error, recargar: pedir, ficha, ...acciones };
}
