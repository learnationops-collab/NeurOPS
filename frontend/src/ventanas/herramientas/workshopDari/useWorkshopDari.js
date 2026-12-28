// Los datos de «Workshop de la semana» (/api/workshop/dari): el taller de ahora, cómo viene, la campaña, los grupos que
// faltan y el siguiente. El servidor crea los talleres por delante (`talleres_auto`). Se vuelve a pedir cada minuto.
import { useCallback, useEffect, useState } from 'react';
import api from '../../../services/api';
import { NOMBRE_ZONA, ZONA_TALLER, aCamposLocales } from '../../../pages/admin/workshop/agendaTaller';

const REFRESCO = 60000;

export const mensajeDe = (e, fallback) => e?.response?.data?.error || e?.response?.data?.message || fallback;

// Todo va en la hora de Brasil, aunque Dari esté en Venezuela.
export { NOMBRE_ZONA, ZONA_TALLER };

// Las horas que se dicen en el grupo: los países donde hay más leads.
export const ZONAS = [
    { zona: 'America/Argentina/Buenos_Aires', rotulo: 'ARG' },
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

/** El inicio en la hora de Brasil para un `<input type="datetime-local">`. */
export function inicioLocal(iso) {
    const { fecha, hora } = aCamposLocales(iso);
    return fecha ? `${fecha}T${hora}` : '';
}

export function useWorkshopDari() {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(null);
    const [landings, setLandings] = useState(null);   // null mientras se revisan; {error} si no se pudo
    const [revisando, setRevisando] = useState(false);

    // Las landings con anuncios activos y a qué grupo mandan (ADR-W678). Aparte: el servidor abre cada página.
    const pedirLandings = useCallback((revisar = false) => {
        if (revisar) setRevisando(true);
        return api.get('/workshop/dari/landings', { params: revisar ? { revisar: 1 } : {} })
            .then((r) => setLandings(r.data))
            .catch((e) => setLandings((l) => (l?.landings ? l : { error: mensajeDe(e, 'No se pudieron revisar las landings') })))
            .finally(() => { if (revisar) setRevisando(false); });
    }, []);

    const pedir = useCallback(() => api.get('/workshop/dari')
        .then((r) => { setDatos(r.data); setError(null); })
        .catch((e) => setError(mensajeDe(e, 'No se pudo cargar el taller'))), []);

    useEffect(() => {
        const todo = () => { pedir(); pedirLandings(); };
        todo();
        const cada = setInterval(todo, REFRESCO);
        return () => clearInterval(cada);
    }, [pedir, pedirLandings]);

    const id = datos?.taller?.id;
    return {
        datos, error, recargar: pedir, landings, revisando, revisarLandings: () => pedirLandings(true),
        // Fecha, hora, Meet o grupos de este taller o del siguiente.
        guardarTaller: (tallerId, cambios) => api.put(`/workshop/dari/${tallerId}`, { ...cambios, zona: ZONA_TALLER })
            .then(() => { pedirLandings(true); return pedir(); }),
        sumarGrupo: (conjuntoId, url) => api.post(`/workshop/dari/${id}/grupos`, { conjunto_id: conjuntoId, whatsapp_url: url })
            .then((r) => setDatos(r.data)),
        saltear: (tallerId) => api.post(`/whatsapp/campana/talleres/${tallerId}/saltear`).then(pedir),
        historial: () => api.get(`/workshop/dari/${id}/historial`).then((r) => r.data.talleres),
    };
}
