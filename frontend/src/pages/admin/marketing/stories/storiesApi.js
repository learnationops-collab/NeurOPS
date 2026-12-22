import api from '../../../../services/api';

// Marketing › Stories (ADR-W608): `stories_tablero_service` en el backend.
export const pedirPeriodo = (desde, hasta, config) => api.get('/marketing/stories', { params: { desde, hasta }, ...config }).then((r) => r.data);
export const pedirDia = (fecha, config) => api.get('/marketing/stories/dia', { params: { fecha }, ...config }).then((r) => r.data);
export const guardarFicha = (fecha, cambios) => api.put('/marketing/stories/dia', { fecha, ...cambios }).then((r) => r.data);
export const pedirFlujosKeyword = () => api.get('/marketing/stories/keyword/flujos').then((r) => r.data);
export const crearKeyword = (datos) => api.post('/marketing/stories/keyword', datos).then((r) => r.data);
export const urlImagen = (id) => `/api/marketing/stories/${id}/imagen`;

const DIA_AR = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const HORA_AR = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' });
export const diaLargo = (fecha) => DIA_AR.format(new Date(`${fecha}T12:00:00Z`)).replace(/^./, (c) => c.toUpperCase());
export const horaAR = (iso) => HORA_AR.format(new Date(iso));
export const hoyAR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
export const correrDia = (fecha, n) => {
    const d = new Date(`${fecha}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
};
export const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(1)}%` : '—');
export const OBJETIVOS = [{ value: 'lead_magnet', label: 'Lead magnet' }, { value: 'conversacion', label: 'Conversación' }];

/** Abre Inbox › Campañas con una campaña nueva para `clave` (la lee `Campanas.jsx`). */
export const crearCampanaDe = (navigate, clave) => {
    try {
        window.localStorage.setItem('inbox-seccion', 'campanas');
        window.localStorage.setItem('inbox-campana-nueva', clave);
    } catch { /* sin almacenamiento: abre la última sección */ }
    navigate('/inbox');
};
