// El Flowmodoro de Sales Maximization (ADR-W694): se arranca, cuenta hacia arriba y al parar propone un descanso de la quinta
// parte. Vive fuera de las pantallas: sigue contando al ir al mazo o a un chat, y en otra pestaña de Work se ve lo mismo.
// El servidor guarda cada tramo; acá se le avisa cada minuto que la persona sigue (`latido`). Con la compu cerrada, el
// tramo termina en el último aviso. Con 45 minutos sin tocar Work, se para solo y ese rato no se cuenta.
import { useEffect, useState, useSyncExternalStore } from 'react';
import avisar from 'react-hot-toast';
import api from '../services/api';

const LATIDO_MS = 60000;
const VIVO_MS = 170000;       // un poco menos que `VIVO_S` del servidor (180 s)
const QUIETO_MS = 45 * 60000;
const NADA = { abierto: null, hoy: { segundos: 0, por_foco: {}, tramos: [] }, descanso: null };

let estado = NADA, uid = null, latido = null, movimiento = Date.now(), anotado = 0, enCurso = false;
const subs = new Set();
const clave = () => `ln_sm_foco_${uid}`;
const guardado = () => { try { return JSON.parse(localStorage.getItem(clave()) || 'null'); } catch { return null; } };
const guardar = (cambios) => { try { localStorage.setItem(clave(), JSON.stringify({ ...guardado(), ...cambios })); } catch { /* sin almacenamiento: dura lo que la pestaña */ } };

function poner(cambios) {
    estado = { ...estado, ...cambios };
    if (estado.abierto && !latido) latido = setInterval(latir, LATIDO_MS);
    if (!estado.abierto && latido) { clearInterval(latido); latido = null; }
    subs.forEach((f) => f());
}
/** Lo que respondió el servidor: el total del día y, si hay uno contando, desde cuándo. */
export function recibir(foco) {
    if (!foco) return;
    // Sin `uid` se está simulando a alguien: se ven sus totales, pero acá no corre nada a su nombre.
    const abierto = uid ? foco.abierto : null, desde = abierto ? Date.now() - abierto.segundos * 1000 : null;
    const por_foco = { ...foco.por_foco };
    if (abierto) por_foco[abierto.foco] = Math.max(0, (por_foco[abierto.foco] || 0) - abierto.segundos);
    guardar({ abierto: abierto ? { foco: abierto.foco, desde } : null, visto: Date.now() });
    poner({ abierto: abierto ? { foco: abierto.foco, desde } : null,
        hoy: { segundos: foco.segundos - (abierto?.segundos || 0), por_foco, tramos: foco.tramos.filter((t) => !t.abierto) } });
}
const mensaje = (e) => e?.response?.data?.message || 'No se pudo guardar el tiempo';

/** Arranca a contar en una cola. Si ya contaba en otra, sigue en esta sin perder nada. */
export async function empezar(foco) {
    if (estado.abierto?.foco === foco) return;
    const antes = estado;
    movimiento = Date.now();
    guardar({ descanso: null });
    poner({ abierto: { foco, desde: Date.now() }, descanso: null });
    enCurso = true;
    try { recibir((await api.post('/sales-max/foco', { accion: 'empezar', foco })).data.foco); } catch (e) {
        poner({ abierto: antes.abierto, hoy: antes.hoy });
        avisar.error(mensaje(e));
    } finally { enCurso = false; }
}
/** Si está contando, sigue en esta otra cola (se pasó de una sección a otra). */
export const seguirEn = (foco) => { if (estado.abierto && !enCurso) empezar(foco); };

/** Termina el tramo. `descansar`: propone el descanso. `hace`: milisegundos sin nadie, que no se cuentan. */
export async function parar({ descansar = false, hace = 0 } = {}) {
    const { abierto } = estado;
    if (!abierto) return;
    const trabajado = Date.now() - abierto.desde - hace;
    const descanso = descansar && trabajado > 300000 ? { hasta: Date.now() + trabajado / 5, total: trabajado / 5 } : null;
    guardar({ abierto: null, descanso });
    poner({ abierto: null, descanso });
    try { recibir((await api.post('/sales-max/foco', { accion: 'parar', hace_s: Math.round(hace / 1000) })).data.foco); } catch (e) { avisar.error(mensaje(e)); }
}
export const terminarDescanso = () => { guardar({ descanso: null }); poner({ descanso: null }); };

function latir() {
    const quieta = Date.now() - Math.max(movimiento, guardado()?.mov || 0);
    if (quieta > QUIETO_MS) {
        parar({ hace: quieta });
        avisar('El Flowmodoro se paró: 45 minutos sin actividad');
        return;
    }
    guardar({ visto: Date.now() });
    api.post('/sales-max/foco', { accion: 'latido' }, { skipBugReport: true })
        .then((r) => { if (!r.data.abierto && estado.abierto && !enCurso) { guardar({ abierto: null }); poner({ abierto: null }); } })
        .catch(() => { /* sin conexión un minuto: el próximo aviso lo retoma */ });
}
function seMovio() {
    movimiento = Date.now();
    if (estado.abierto && movimiento - anotado > 20000) { anotado = movimiento; guardar({ mov: movimiento }); }
}
/** Toma lo que estaba contando esta persona (otra pestaña, o esta antes de recargar). Lo llama la pastilla, una vez por sesión. */
export function iniciar(id) {
    if (uid === id) return undefined;
    uid = id;
    const leer = () => {
        const g = guardado(), vivo = g?.abierto && Date.now() - (g.visto || 0) < VIVO_MS;
        const descanso = g?.descanso?.hasta > Date.now() ? g.descanso : null;
        poner({ abierto: vivo ? g.abierto : null, descanso });
    };
    const otra = (e) => { if (e.key === clave()) leer(); };
    poner(NADA);
    leer();
    window.addEventListener('storage', otra);
    ['pointerdown', 'keydown', 'wheel'].forEach((e) => window.addEventListener(e, seMovio, { passive: true }));
    return () => {
        uid = null;
        poner(NADA);
        window.removeEventListener('storage', otra);
        ['pointerdown', 'keydown', 'wheel'].forEach((e) => window.removeEventListener(e, seMovio));
    };
}

const suscribir = (f) => { subs.add(f); return () => subs.delete(f); };
export const useFoco = () => useSyncExternalStore(suscribir, () => estado);
/** La hora, cada segundo mientras `activo`. */
export function useAhora(activo) {
    const [t, setT] = useState(() => Date.now());
    useEffect(() => {
        if (!activo) return undefined;
        setT(Date.now());
        const id = setInterval(() => setT(Date.now()), 1000);
        return () => clearInterval(id);
    }, [activo]);
    return t;
}
