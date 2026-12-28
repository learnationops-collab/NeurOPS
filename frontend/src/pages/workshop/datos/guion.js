// Los mensajes del grupo como los muestran la pista y la lista: en orden, con su día, su estado y qué hay que revisar.
import { AlertTriangle, Check, Circle, CircleSlash } from 'lucide-react';
import { TOLERANCIA, duracion, momentoDe, motivoDe } from './tiempo';
import { diaDe, hoyTaller, sumarDias } from './useMensajes';
import { ZONA_TALLER, horaEn } from './useWorkshopDari';

const DIA = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', timeZone: 'UTC' });
const LARGO = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1).replace(',', '');

/** 'YYYY-MM-DD' -> 'Hoy', 'Mañana' o 'Martes 29'. */
export function nombreDia(f) {
    const hoy = hoyTaller();
    if (f === hoy) return 'Hoy';
    return f === sumarDias(hoy, 1) ? 'Mañana' : mayus(DIA.format(new Date(f)));
}

export const diaLargo = (f) => mayus(LARGO.format(new Date(f)));

function estadoDe(m, momento, motivo, pasado, ahora) {
    if (m.enviado_at) return { c: 'sent', Icono: Check, color: 'ok', estado: `Enviado ${diaDe(m.enviado_at) === diaDe(new Date(momento)) ? '' : `${nombreDia(diaDe(m.enviado_at)).toLowerCase()} `}${horaEn(m.enviado_at, ZONA_TALLER)}`, nota: '' };
    if (pasado) return { c: 'wait', Icono: CircleSlash, color: 't2', estado: 'No se mandó', nota: 'no se mandó' };
    if (ahora - momento > TOLERANCIA) return { c: 'late', Icono: AlertTriangle, color: 'wa', estado: `Atrasado ${duracion(ahora - momento)}`, nota: 'atrasado' };
    if (motivo) return { c: 'fix', Icono: AlertTriangle, color: 'wa', estado: 'Para revisar', nota: 'revisar' };
    return { c: 'wait', Icono: Circle, color: 't2', estado: momento > ahora ? `En ${duracion(momento - ahora)}` : 'Ahora', nota: '' };
}

/** `pasado`: era de un día anterior y no se mandó. No cuenta como atrasado ni es el próximo. */
export function guionDe(mensajes, { fecha, inicio, ahora }) {
    const hoy = hoyTaller();
    return mensajes.map((m) => ({ ...m, f: sumarDias(fecha, m.dias), momento: momentoDe(m, fecha) })).sort((a, b) => a.momento - b.momento)
        .map((m, i, lista) => {
            const pasado = !m.enviado_at && m.f < hoy;
            const motivo = motivoDe(m, inicio);
            return { ...m, pasado, motivo, dia: nombreDia(m.f), abreDia: !i || lista[i - 1].f !== m.f, falta: !m.enviado_at && !pasado, ...estadoDe(m, m.momento, motivo, pasado, ahora) };
        });
}
