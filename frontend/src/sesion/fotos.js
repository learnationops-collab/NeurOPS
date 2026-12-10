// Las fotos de las cuentas para los avatares (ADR-W477): se piden en tanda a `/auth/fotos` y quedan en memoria
// durante la sesión. Sin foto (o mientras carga), el avatar sigue con las iniciales.
import { useSyncExternalStore } from 'react';
import api from '../services/api';

const cache = new Map(); // id → data URL, o '' si no tiene
const pedidas = new Set();
const oyentes = new Set();
let espera = null;

const avisar = () => oyentes.forEach((fn) => fn());

function pedir() {
    espera = null;
    const ids = [...pedidas].filter((id) => !cache.has(id));
    pedidas.clear();
    if (!ids.length) return;
    ids.forEach((id) => cache.set(id, ''));
    api.get('/auth/fotos', { params: { ids: ids.join(',') } })
        .then((r) => {
            const fotos = r.data?.fotos || {};
            ids.forEach((id) => cache.set(id, fotos[String(id)] || ''));
            avisar();
        })
        .catch(() => ids.forEach((id) => cache.delete(id)));
}

function encolar(id) {
    if (!id || cache.has(id) || pedidas.has(id)) return;
    pedidas.add(id);
    if (!espera) espera = setTimeout(pedir, 30);
}

const suscribir = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn); };

/** La foto de esa cuenta ('' si no tiene o todavía no llegó). */
export function useFoto(id) {
    const clave = Number(id) || null;
    if (clave) encolar(clave);
    return useSyncExternalStore(suscribir, () => (clave ? cache.get(clave) || '' : ''));
}

/** Al cambiar la propia foto (Configuración), el avatar se actualiza sin recargar. */
export function ponerFoto(id, foto) {
    const clave = Number(id) || null;
    if (!clave) return;
    cache.set(clave, foto || '');
    avisar();
}
