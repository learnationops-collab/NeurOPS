// El modo práctica (ADR-W660): las pantallas reales con leads de ejemplo. Casi todo el frontend pasa por
// `services/api.js`; mientras se practica, su adapter responde con el escenario:
//   · lectura con ejemplo → el ejemplo; sin ejemplo → el servidor, salvo que nombre un id de práctica (negativo).
//   · escritura → solo cambia el ejemplo en memoria; sin ejemplo se rechaza. Pasan las de la propia guía y la sesión.
// Entrar, repetir y salir cambian `version`, que remonta las rutas (App.jsx): ningún ejemplo queda junto a un lead real.
import { useSyncExternalStore } from 'react';
import axios from 'axios';
import api from '../../services/api';
import { limpiarCache } from '../../services/cacheDeVistas';

export const NO_SE_PRACTICA = 'Esto no se practica acá';
/** Lo que el escenario no deja hacer, con el motivo que ve la persona. */
export class NoSePractica extends Error {}

const LECTURA = new Set(['get', 'head', 'options']);
const PASAN = [/^\/guias(\/|$)/, /^\/auth\//];
const CLAVE = 'guia_practica_almacen';
const original = api.defaults.adapter;

let activa = null; // { escenario, S }
let version = 0;
const oyentes = new Set();
const avisar = () => oyentes.forEach((f) => f());
const suscribir = (f) => { oyentes.add(f); return () => oyentes.delete(f); };

export const enPractica = () => activa !== null;
export const useVersionPractica = () => useSyncExternalStore(suscribir, () => version);
/** `f` corre después de cada pedido que respondió el escenario. */
export const alCambiar = suscribir;

const nombraEjemplo = (v) => /(^|[^\w-])-\d/.test(String(v ?? ''));

function pedidoDe(config) {
    const url = new URL(config.url, 'http://practica');
    let cuerpo = {};
    if (typeof config.data === 'string') { try { cuerpo = JSON.parse(config.data) || {}; } catch { /* no es JSON */ } }
    return {
        metodo: (config.method || 'get').toLowerCase(),
        ruta: url.pathname.replace(/^\/api(?=\/)/, ''),
        params: { ...Object.fromEntries(url.searchParams), ...(config.params || {}) },
        cuerpo,
    };
}

const respuesta = (config, status, data) => ({ data, status, statusText: '', headers: {}, config, request: null });
const rechazar = (config, status, message) => Promise.reject(
    new axios.AxiosError(message, 'ERR_BAD_REQUEST', config, null, respuesta(config, status, { message })));

async function adaptador(config) {
    const real = () => axios.getAdapter(original, config)(config);
    if (!activa) return real(); // un reintento que quedó en espera al salir
    const { metodo, ruta, params, cuerpo } = pedidoDe(config);
    const lee = LECTURA.has(metodo);
    if (PASAN.some((p) => p.test(ruta))) return real();
    for (const [m, patron, responder] of activa.escenario.rutas) {
        const partes = m === metodo && ruta.match(patron);
        if (!partes) continue;
        try {
            const data = responder(activa.S, { id: Number(partes[1]) || null, params, cuerpo });
            if (data === undefined) break;
            setTimeout(avisar, 0);
            return respuesta(config, 200, structuredClone(data));
        } catch (e) {
            if (e instanceof NoSePractica) return rechazar(config, 400, e.message);
            throw e;
        }
    }
    if (!lee) return rechazar(config, 409, NO_SE_PRACTICA);
    if (nombraEjemplo(ruta.replace(/\//g, ' ')) || Object.values(params).some(nombraEjemplo)) return rechazar(config, 404, NO_SE_PRACTICA);
    return real();
}

// Lo que el escenario fija en el navegador (qué sección abre el Inbox, con qué filtro), en localStorage y en
// sessionStorage: hay pantallas que miran primero la de la pestaña. Lo anterior se guarda para reponerlo, también
// si se recarga la página a mitad de la práctica.
function fijarAlmacen(valores) {
    try {
        const antes = Object.keys(valores).map((k) => [k, localStorage.getItem(k), sessionStorage.getItem(k)]);
        sessionStorage.setItem(CLAVE, JSON.stringify(antes));
        Object.entries(valores).forEach(([k, v]) => { localStorage.setItem(k, v); sessionStorage.setItem(k, v); });
    } catch { /* sin almacenamiento: la persona elige la sección */ }
}
function reponerAlmacen() {
    try {
        const antes = JSON.parse(sessionStorage.getItem(CLAVE) || 'null');
        sessionStorage.removeItem(CLAVE);
        const poner = (donde, k, v) => (v === null ? donde.removeItem(k) : donde.setItem(k, v));
        (antes || []).forEach(([k, local, pestana]) => { poner(localStorage, k, local); poner(sessionStorage, k, pestana); });
    } catch { /* sin almacenamiento */ }
}
reponerAlmacen();

const cambiar = (escenario) => { limpiarCache(); escenario.limpiar?.(); version += 1; avisar(); };

/** Entra a la práctica con el estado `S`, o la vuelve a empezar con otro. */
export function entrar(escenario, S) {
    if (activa) reponerAlmacen();
    fijarAlmacen(typeof escenario.almacen === 'function' ? escenario.almacen(S) : escenario.almacen || {});
    activa = { escenario, S };
    api.defaults.adapter = adaptador;
    cambiar(escenario);
}

export function salir() {
    if (!activa) return;
    const { escenario } = activa;
    activa = null;
    api.defaults.adapter = original;
    reponerAlmacen();
    cambiar(escenario);
}
