// «Conectá todo para recibir agendas» (ADR-W723): no hay leads de ejemplo. Se hace en la Configuración propia y cada paso
// avanza cuando quedó hecho de verdad. El estado sale de los mismos pedidos que hace la pantalla (sin consultar de más).
import api from '../../../services/api';

const horas = (horario) => Object.values(horario || {}).flat()
    .reduce((n, r) => { const [a, b] = r.map((h) => { const [x, y] = h.split(':').map(Number); return x + y / 60; }); return n + Math.max(0, b - a); }, 0);

const LEE = {
    '/google/calendars': (S, d) => { S.google = Boolean(d.connected); },
    '/auth/me/whatsapp': (S, d) => { S.whatsapp = Boolean(d.confirmado); },
    '/auth/me/disponibilidad': (S, d) => { S.horas = Math.round(horas(d.horario)); },
};

/** Lee cómo está la cuenta. Lo que no se pudo leer queda como estaba. */
async function leer(S) {
    await Promise.all(Object.entries(LEE).map(([ruta, poner]) => api.get(ruta, { skipBugReport: true }).then((r) => poner(S, r.data)).catch(() => {})));
    return S;
}

/** Sigue lo que la persona hace en la pantalla. Devuelve cómo dejar de escuchar. */
function escuchar(S) {
    const id = api.interceptors.response.use((r) => {
        const ruta = String(r.config?.url || '').split('?')[0], metodo = r.config?.method;
        if (ruta === '/auth/me/whatsapp/prueba') S.prueba = true;
        else if (ruta === '/auth/me/whatsapp/confirmar') LEE['/auth/me/whatsapp'](S, r.data || {});
        else if (LEE[ruta] && (metodo === 'get' || metodo === 'put')) LEE[ruta](S, r.data || {});
        return r;
    });
    return () => api.interceptors.response.eject(id);
}

const esperas = [
    { value: 'configuracion', label: 'Abre Configuración', ok: () => Boolean(document.querySelector('.cu-hoja')) },
    { value: 'google', label: 'Conecta Google Calendar', ok: (S) => S.google },
    { value: 'prueba', label: 'Se manda el WhatsApp de prueba', ok: (S) => S.prueba || S.whatsapp },
    { value: 'whatsapp', label: 'Confirma su WhatsApp', ok: (S) => S.whatsapp },
    { value: 'sigue', label: 'Toca Siguiente', ok: () => false },
];

const evaluar = (S) => [
    { id: 'google', nombre: 'Google Calendar', ok: S.google, texto: S.google ? 'Conectado.' : 'Falta conectar tu cuenta.' },
    { id: 'whatsapp', nombre: 'WhatsApp', ok: S.whatsapp, texto: S.whatsapp ? 'Confirmado.' : 'Falta tocar «Sí, me llegó».' },
    { id: 'horario', nombre: 'Tu horario', ok: S.horas > 0, texto: S.horas > 0 ? `${S.horas} horas por semana.` : 'No tenés ningún horario cargado y guardado.' },
];

/** Por qué paso se sigue: el primero de lo que falta. Lo ya conectado no se vuelve a pedir. */
function desdeDonde(S, pasos) {
    const falta = !S.google ? 'google' : !S.whatsapp ? 'whatsapp' : null;
    const sec = falta ? pasos.find((p) => p.espera === falta)?.sec : pasos[pasos.length - 1].sec;
    return Math.max(0, pasos.findIndex((p) => p.sec === sec));
}

export default {
    label: 'Recibir agendas (en su cuenta)', enVivo: true,
    crear: () => ({ google: false, whatsapp: false, prueba: false, horas: 0 }),
    leer, escuchar, esperas, evaluar, desdeDonde,
};
