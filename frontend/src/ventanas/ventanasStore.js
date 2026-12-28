// Las ventanas abiertas (herramientas que flotan sobre cualquier pantalla), como el `dockModals` de la
// Academia y Leadership. Un solo almacén para el host que las dibuja y el dock que lista las minimizadas.
// Sobreviven a la navegación (el host va en App.jsx) y, en esta pestaña, a recargar (sessionStorage).
import { useSyncExternalStore } from 'react';
import { contarHerramienta } from '../sesion/contadorNavegacion';
import { RUTAS } from './rutas';

const CLAVE = 'ventanas-abiertas';
const oyentes = new Set();

const leer = () => {
    try {
        const v = JSON.parse(sessionStorage.getItem(CLAVE) || '[]');
        return Array.isArray(v) ? v.filter(x => x && typeof x.key === 'string') : [];
    } catch {
        return [];
    }
};

let items = leer();          // [{key, estado: 'abierta' | 'minimizada', max, pos: {x, y} | null, z}]
let arriba = items.reduce((m, x) => Math.max(m, x.z || 0), 0);

// `?ventana=<clave>` abre esa herramienta al cargar (la extensión «Work» abre así «Workshop de la semana», ADR-W561).
try {
    const url = new URL(window.location.href);
    const pedida = url.searchParams.get('ventana');
    if (pedida && /^[a-z0-9_-]{1,40}$/i.test(pedida)) {
        url.searchParams.delete('ventana');
        // La que es una pantalla se abre directo ahí, antes de que «/» mande a cada rol a la suya.
        window.history.replaceState(window.history.state, '', RUTAS[pedida]?.() || url);
        if (!RUTAS[pedida] && !items.some(x => x.key === pedida)) {
            arriba += 1;
            items = [...items, { key: pedida, estado: 'abierta', max: false, pos: null, z: arriba }];
        }
    }
} catch { /* URL rara: se ignora */ }

const emitir = (nuevos) => {
    items = nuevos;
    try { sessionStorage.setItem(CLAVE, JSON.stringify(items)); } catch { /* sin storage, solo en memoria */ }
    oyentes.forEach(f => f());
};
const cambiar = (key, cambios) => emitir(items.map(x => (x.key === key ? { ...x, ...cambios } : x)));

/** `extra`: datos de esa ventana (Configuración: `{ tab }`, la pestaña con la que abre). */
export function abrirVentana(key, extra = {}) {
    if (!items.some(x => x.key === key && x.estado === 'abierta')) contarHerramienta(key);
    arriba += 1;
    if (items.some(x => x.key === key)) cambiar(key, { ...extra, estado: 'abierta', z: arriba });
    else emitir([...items, { ...extra, key, estado: 'abierta', max: false, pos: null, z: arriba }]);
}
export const enfocarVentana = (key) => { arriba += 1; cambiar(key, { z: arriba }); };
export const minimizarVentana = (key) => cambiar(key, { estado: 'minimizada', max: false });
export const minimizarTodas = () => emitir(items.map(x => ({ ...x, estado: 'minimizada', max: false })));
export const maximizarVentana = (key, max) => cambiar(key, { max, estado: 'abierta' });
export const moverVentana = (key, pos) => cambiar(key, { pos, max: false });
export const cerrarVentana = (key) => emitir(items.filter(x => x.key !== key));

const suscribir = (f) => { oyentes.add(f); return () => oyentes.delete(f); };
export const useVentanas = () => useSyncExternalStore(suscribir, () => items);
