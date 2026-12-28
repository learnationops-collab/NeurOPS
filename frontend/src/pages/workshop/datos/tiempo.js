// Las cuentas del tablero de la clase (ADR-W650): cuánto falta, cuándo sale cada mensaje, qué horas escritas a mano
// no coinciden con la de la clase y cómo le fue a cada broadcast.
import { useEffect, useState } from 'react';
import { PAISES_LANDING, horaEn as hora24 } from '../../admin/workshop/nuevo/zonas';
import { aInicioUtc } from '../../admin/workshop/agendaTaller';
import { hoyTaller, sumarDias } from './useMensajes';

const VIVO_MS = 2 * 3600000;

/** La hora actual, que se renueva cada `cada` ms. */
export function useAhora(cada = 1000) {
    const [ahora, setAhora] = useState(() => Date.now());
    useEffect(() => {
        const reloj = setInterval(() => setAhora(Date.now()), cada);
        return () => clearInterval(reloj);
    }, [cada]);
    return ahora;
}

/** ms -> [['3', 'd'], ['4', 'h']], [['2', 'h'], ['05', 'min']], [['14', 'min'], ['09', 's']]. */
export function partesDe(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const [d, h, m] = [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60)];
    const dos = (n) => String(n).padStart(2, '0');
    if (d) return [[String(d), 'd'], [String(h), 'h']];
    if (h) return [[String(h), 'h'], [dos(m), 'min']];
    return [[String(m), 'min'], [dos(s % 60), 's']];
}

/** ms -> '3 d 4 h', '2 h 05 min', '14 min', '40 s'. */
export function duracion(ms) {
    const [[a, ua], [b, ub]] = partesDe(ms);
    if (ua === 'min') return a === '0' ? `${Number(b)} s` : `${a} min`;
    return ua === 'd' && b === '0' ? `${a} d` : `${a} ${ua} ${b} ${ub}`;
}

/** 'antes', 'vivo' (2 h desde que empieza) o 'termino'. */
export function faseDe(inicio, ahora) {
    const t = Date.parse(inicio);
    if (ahora < t) return 'antes';
    return ahora < t + VIVO_MS ? 'vivo' : 'termino';
}

/** El instante (ms) en que toca un mensaje del grupo: su día y su hora son los de Brasil. */
export const momentoDe = (m, fecha) => Date.parse(aInicioUtc(sumarDias(fecha, m.dias), m.hora));

/** Un mensaje que pasó su hora hace más de esto está atrasado. */
export const TOLERANCIA = 3 * 60000;

/** Los mensajes del grupo sin mandar de hoy en adelante, en orden: el que toca y los que siguen. */
export function porMandar(mensajes, fecha) {
    const hoy = hoyTaller();
    return mensajes.filter((m) => !m.enviado_at && sumarDias(fecha, m.dias) >= hoy)
        .sort((a, b) => momentoDe(a, fecha) - momentoDe(b, fecha));
}

const HORA = /\b([01]?\d|2[0-3]):([0-5]\d)\b/g;
const en12 = (h, m) => `${Number(h) % 12}:${m}`;

/** Las horas escritas a mano en un texto que no son la de la clase en ningún país de la landing, Brasil ni Los Ángeles. */
export function horasAjenas(texto, inicio) {
    if (!inicio) return [];
    const validas = new Set([...PAISES_LANDING.map((p) => p.zona), 'America/Sao_Paulo', 'America/Los_Angeles']
        .map((z) => en12(...hora24(inicio, z).split(':'))));
    return [...new Set([...(texto || '').matchAll(HORA)].filter((x) => !validas.has(en12(x[1], x[2]))).map((x) => x[0]))];
}

/** Qué hay que revisar en un mensaje sin mandar, o ''. Con «Está bien» deja de marcarse hasta que cambie. */
export function motivoDe(m, inicio) {
    if (m.enviado_at || m.revisado) return '';
    if (!(m.texto || '').trim()) return 'No tiene texto';
    const horas = horasAjenas(m.texto, inicio);
    return horas.length ? `Dice ${horas.join(', ')} y no es la hora de la clase` : '';
}
