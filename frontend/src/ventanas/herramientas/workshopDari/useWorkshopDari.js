// Los datos de «Workshop de la semana» (/api/workshop/dari): el taller de ahora, cómo viene, la campaña, los grupos que
// faltan y el siguiente. El servidor crea los talleres por delante (`talleres_auto`). Se vuelve a pedir cada minuto.
import { useCallback, useEffect, useState } from 'react';
import api from '../../../services/api';

const REFRESCO = 60000;

export const mensajeDe = (e, fallback) => e?.response?.data?.error || e?.response?.data?.message || fallback;

export const ZONA_TALLER = 'America/Argentina/Buenos_Aires';

// Las horas que se dicen en el grupo: Argentina primero (la del taller) y los países donde hay más leads.
export const ZONAS = [
    { zona: ZONA_TALLER, rotulo: 'ARG' },
    { zona: 'America/Bogota', rotulo: 'CO/PE' },
    { zona: 'America/Mexico_City', rotulo: 'MX' },
    { zona: 'America/New_York', rotulo: 'Miami' },
    { zona: 'Europe/Madrid', rotulo: 'ES' },
];

export const horaEn = (iso, zona) => (iso
    ? new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', timeZone: zona }).format(new Date(iso)) : '');

export const fechaLarga = (iso) => (iso
    ? new Intl.DateTimeFormat('es', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: ZONA_TALLER }).format(new Date(iso)) : '');

/** 'YYYY-MM-DD' -> 'sáb 12/12' (la fecha del taller no tiene hora: se lee en UTC). */
export const diaCorto = (fecha) => (fecha
    ? new Intl.DateTimeFormat('es', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(new Date(fecha)) : '');

/** El inicio en la hora de Argentina para un `<input type="datetime-local">`. */
export function inicioLocal(iso) {
    if (!iso) return '';
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
        timeZone: ZONA_TALLER, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function useWorkshopDari() {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(null);

    const pedir = useCallback(() => api.get('/workshop/dari')
        .then((r) => { setDatos(r.data); setError(null); })
        .catch((e) => setError(mensajeDe(e, 'No se pudo cargar el taller'))), []);

    useEffect(() => { pedir(); }, [pedir]);
    useEffect(() => {
        const cada = setInterval(pedir, REFRESCO);
        return () => clearInterval(cada);
    }, [pedir]);

    const id = datos?.taller?.id;
    return {
        datos, error, recargar: pedir,
        // Fecha, hora, Meet o grupos de este taller o del siguiente.
        guardarTaller: (tallerId, cambios) => api.put(`/workshop/dari/${tallerId}`, { ...cambios, zona: ZONA_TALLER }).then(pedir),
        sumarGrupo: (conjuntoId, url) => api.post(`/workshop/dari/${id}/grupos`, { conjunto_id: conjuntoId, whatsapp_url: url })
            .then((r) => setDatos(r.data)),
        saltear: (tallerId) => api.post(`/whatsapp/campana/talleres/${tallerId}/saltear`).then(pedir),
        historial: () => api.get(`/workshop/dari/${id}/historial`).then((r) => r.data.talleres),
        // El conteo se ve al instante; si el servidor lo rechaza, se vuelve a pedir el taller.
        anotar: (campo, valor) => {
            setDatos((d) => d && { ...d, taller: { ...d.taller, [campo]: valor } });
            return api.put(`/workshop/dari/${id}/vivo`, { campo, valor })
                .then((r) => setDatos((d) => d && { ...d, taller: r.data.taller }))
                .catch((e) => { pedir(); throw e; });
        },
    };
}
