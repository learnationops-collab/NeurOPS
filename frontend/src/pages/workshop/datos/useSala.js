// Los datos de «En vivo» (ADR-W652): quién está en la clase y, aparte porque tarda más, los horarios libres de los
// closers. Con la sala abierta se piden cada 20 s, que es cada cuánto el servidor vuelve a mirar el Meet.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api from '../../../services/api';
import { ZONA_TALLER, mensajeDe } from './useWorkshopDari';

const EN_VIVO = 20000;
const QUIETO = 5 * 60000;
const TURNOS = 2 * 60000;

/** Repite `pedir` cada `cada` ms mientras la pestaña del navegador se ve. */
function useCada(pedir, cada) {
    useEffect(() => { pedir(); }, [pedir]);
    useEffect(() => {
        const reloj = setInterval(() => { if (document.visibilityState === 'visible') pedir(); }, cada);
        return () => clearInterval(reloj);
    }, [pedir, cada]);
}

/** `cerca`: la clase está por empezar o empezó, aunque la sala todavía no se haya abierto. `con`: con qué clase se compara. */
export function useSala(tallerId, cerca, con) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState('');
    const params = useMemo(() => (con ? { con } : {}), [con]);
    const turno = useRef(0);   // la última que se pidió: una respuesta vieja no pisa la clase recién elegida
    const pedir = useCallback(() => {
        const mio = (turno.current += 1);
        return api.get(`/workshop/dari/${tallerId}/sala`, { params })
            .then((r) => { if (mio === turno.current) { setDatos(r.data); setError(''); } })
            .catch((e) => { if (mio === turno.current) setError(mensajeDe(e, 'No se pudo leer la sala')); });
    }, [tallerId, params]);
    useCada(pedir, cerca || datos?.minuto != null ? EN_VIVO : QUIETO);
    // Se anota en la clase que se está mirando, que puede ser la anterior.
    const id = datos?.taller?.id;
    const anotar = (que, cuerpo) => api.post(`/workshop/dari/${id}/${que}`, cuerpo, { params }).then((r) => { turno.current += 1; setDatos(r.data); });
    return {
        datos, error,
        marcarPitch: (momento) => anotar('pitch', { momento }),
        esEsta: (clave, personUuid) => anotar('asistente', { clave, person_uuid: personUuid }),
        noEs: (clave, personUuid) => anotar('asistente', { clave, no_es: personUuid }),
    };
}

/** Cuántos hay en la sala ahora, desde una hora antes hasta tres después: {abierta, dentro, anterior}. Es una cuenta sola. */
export function useVivo(taller) {
    const [vivo, setVivo] = useState(null);
    const inicio = Date.parse(taller.inicio_at);
    useEffect(() => {
        const pedir = () => {
            const t = Date.now();
            if (!(t >= inicio - 3600000 && t <= inicio + 3 * 3600000)) { setVivo(null); return; }
            api.get(`/workshop/dari/${taller.id}/en-vivo`).then((r) => setVivo(r.data.vivo)).catch(() => setVivo(null));
        };
        pedir();
        const cada = setInterval(pedir, 30000);
        return () => clearInterval(cada);
    }, [taller.id, inicio]);
    return vivo;
}

export function useTurnos() {
    const [dias, setDias] = useState(null);
    const [error, setError] = useState('');
    const pedir = useCallback(() => api.get('/workshop/dari/turnos')
        .then((r) => { setDias(r.data.dias || []); setError(''); })
        .catch((e) => setError(mensajeDe(e, 'No se pudieron leer los horarios'))), []);
    useCada(pedir, TURNOS);
    return { dias, error };
}

// --- Las cuentas ---

export const DESDE = -15;

/** El último minuto del eje: dos horas y diez, o hasta donde haya llegado la clase. */
export const finDelEje = (datos) => Math.min(180, Math.max(130, Math.ceil(datos.hasta || 0)));

/** Dónde cae un minuto en el eje, de 0 a 100. */
export const pct = (m, fin) => ((Math.min(Math.max(m, DESDE), fin) - DESDE) / (fin - DESDE)) * 100;

/** Cuántos había en ese minuto, o null si la curva no llega. */
export function enMinuto(curva, m) {
    if (!curva?.length || m > curva[curva.length - 1][0]) return null;
    if (m < curva[0][0]) return 0;
    return curva[Math.min(curva.length - 1, Math.round(m) - curva[0][0])]?.[1] ?? null;
}

export const adentro = (p) => p.tramos.some(([, hasta]) => hasta == null);
export const estaba = (p, m) => p.tramos.some(([a, b]) => a <= m && (b == null || m < b));
export const minutosDe = (p, hasta) => Math.round(p.tramos.reduce((s, [a, b]) => s + Math.max(0, (b ?? hasta) - a), 0));

const HORA = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: ZONA_TALLER });
/** La hora de Brasil de un minuto de la clase. */
export const horaDe = (inicio, m) => HORA.format(Date.parse(inicio) + m * 60000);

const LLAMADA = new Intl.DateTimeFormat('es', { weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: ZONA_TALLER });
/** 'Marlon, domingo, 10:00' */
export const llamadaDe = (a) => [a.closer, a.llamada_at && LLAMADA.format(new Date(a.llamada_at))].filter(Boolean).join(', ');

export const enMinutos = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`);
