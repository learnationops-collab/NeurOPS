// Los mensajes del día de un taller (ADR-W460, /api/workshop/dari/<id>/mensajes): el calendario del grupo, que Dari
// copia y pega, y los pasos del broadcast. Cada acción devuelve la lista entera.
import { useCallback, useEffect, useState } from 'react';
import api from '../../../services/api';
import { ZONA_TALLER, mensajeDe } from './useWorkshopDari';

export const GRUPOS = [
    { value: 'nuevos', label: 'Nuevos' },
    { value: 'antiguos', label: 'Antiguos' },
    { value: 'ambos', label: 'Ambos' },
];

/** 'YYYY-MM-DD' + n días. */
export function sumarDias(fecha, n) {
    const d = new Date(`${fecha}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
}

/** El día (en Argentina) de un instante ISO. */
export const diaDe = (iso) => (iso ? new Date(iso).toLocaleDateString('en-CA', { timeZone: ZONA_TALLER }) : null);

export const hoyArg = () => new Date().toLocaleDateString('en-CA', { timeZone: ZONA_TALLER });

/** El texto listo para pegar: {fecha}, {hora}, {meet} y {grupo} (el link del grupo del mensaje). */
export function textoFinal(m, variables) {
    const grupo = m.grupo === 'antiguos' ? variables.antiguos : variables.nuevos;
    return (m.texto || '').replace(/\{(fecha|hora|meet|grupo)\}/g, (_, k) => (k === 'grupo' ? grupo : variables[k]) || '');
}

export function useMensajes(tallerId) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(null);
    const ruta = `/workshop/dari/${tallerId}/mensajes`;

    const pedir = useCallback(() => api.get(ruta)
        .then((r) => { setDatos(r.data); setError(null); })
        .catch((e) => setError(mensajeDe(e, 'No se pudieron cargar los mensajes'))), [ruta]);
    useEffect(() => { pedir(); }, [pedir]);

    return {
        datos, error,
        guardar: (mensajes) => api.put(ruta, { mensajes }).then((r) => { setDatos(r.data); return r.data; }),
        estandar: () => api.post(`${ruta}/estandar`).then((r) => r.data),
        marcar: (id, enviado) => api.post(`/workshop/dari/mensajes/${id}/enviado`, { enviado })
            .then((r) => setDatos((d) => ({ ...d, mensajes: d.mensajes.map((m) => (m.id === id ? r.data : m)) }))),
    };
}
