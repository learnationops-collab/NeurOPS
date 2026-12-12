// La campaña del taller y los próximos talleres (ADR-W539, /api/whatsapp/campana). Cada acción devuelve todo al día.
import { useCallback, useEffect, useState } from 'react';
import api from '../../../services/api';
import { mensajeDe } from './useBroadcasts';

export const ZONA = 'America/Argentina/Buenos_Aires';
const DIA_LARGO = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
const DIA_CORTO = new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
const HORA_AR = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA });

const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Las fechas «YYYY-MM-DD» se leen en UTC para que no cambie el día según dónde esté quien mira.
export const diaLargo = (iso) => mayus(DIA_LARGO.format(new Date(`${iso}T12:00:00Z`)));
export const diaCorto = (iso) => mayus(DIA_CORTO.format(new Date(`${iso}T12:00:00Z`)).replace('.', ''));
export const horaAr = (inicio) => (inicio ? HORA_AR.format(new Date(inicio)) : null);
export const nombreDia = (iso) => diaLargo(iso).split(' ')[0].replace(',', '');

export function useCampana() {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(null);
    const pedir = useCallback(() => api.get('/whatsapp/campana')
        .then((r) => { setDatos(r.data); setError(null); return r.data; })
        .catch((e) => setError(mensajeDe(e, 'No se pudo cargar la campaña'))), []);
    useEffect(() => { pedir(); }, [pedir]);
    const con = (p) => p.then((r) => { setDatos(r.data); return r.data; });
    return {
        datos, error, recargar: pedir,
        guardar: (cambios) => con(api.put('/whatsapp/campana', cambios)),
        pegarGrupo: (id, url) => con(api.post(`/whatsapp/campana/talleres/${id}/grupo`, { url })),
        saltear: (id) => con(api.post(`/whatsapp/campana/talleres/${id}/saltear`)),
        // Como en Marketing › Workshop: la hora se carga en la de Argentina.
        cambiarFecha: (id, fecha, hora) => api.put(`/workshop/events/${id}`, { date: fecha, inicio_at: `${fecha}T${hora}`, zona: ZONA })
            .catch((e) => { throw new Error(e?.response?.data?.error || 'No se pudo cambiar la fecha'); })
            .then(pedir),
        sumarLista: (csv) => api.post('/whatsapp/campana/lista', { csv }).then((r) => { pedir(); return r.data.carga; }),
    };
}
