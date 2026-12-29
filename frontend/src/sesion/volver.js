// De dónde venís (ADR-W700): se recuerda el camino entre pantallas y la flecha de «Volver» lleva a la de antes, tal como estaba
// (la misma sección y los mismos filtros de la dirección). Moverse adentro de una pantalla no suma un paso. El camino es de la
// pestaña y de la cuenta: al simular a alguien empieza de cero.
import { useEffect, useSyncExternalStore } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

const CLAVE = 'ln_volver', MAX = 12;
const FUERA = ['/login', '/session-entry'];
const NOMBRES = { '/closer/deck': 'tus llamadas', '/sales-maximization': 'Sales Maximization', '/portal': 'el Portal', '/inbox': 'Inbox' };
const nada = (uid) => ({ uid, aca: null, pila: [] });

let estado = nada(null);
try { estado = JSON.parse(sessionStorage.getItem(CLAVE)) || estado; } catch { /* sin almacenamiento: dura lo que la página */ }
const subs = new Set();

/** El paso que sigue. `reemplaza`: una dirección que solo redirige no queda en el camino. */
export function andar({ aca, pila }, url, reemplaza) {
    const ruta = url.split('?')[0], de = aca?.split('?')[0];
    const camino = !aca || de === ruta || reemplaza ? pila : [...pila, aca].slice(-MAX);
    // Llegar a la pantalla de antes es volver, por la flecha, el navegador o un link.
    const vuelve = !reemplaza && de !== ruta && pila.at(-1)?.split('?')[0] === ruta;
    const queda = vuelve ? pila.slice(0, -1) : camino;
    return { aca: url, pila: queda.at(-1)?.split('?')[0] === ruta ? queda.slice(0, -1) : queda };
}

/** Va una vez en App.jsx. */
export function Camino({ uid }) {
    const { pathname, search } = useLocation(), tipo = useNavigationType();
    useEffect(() => {
        if (!uid || FUERA.includes(pathname)) return;
        const antes = estado.uid === uid ? estado : nada(uid);
        estado = { uid, ...andar(antes, pathname + search, tipo === 'REPLACE') };
        try { sessionStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* dura lo que la página */ }
        subs.forEach((f) => f());
    }, [uid, pathname, search, tipo]);
    return null;
}

const suscribir = (f) => { subs.add(f); return () => subs.delete(f); };
/** { label, ir } de la pantalla de antes; null si no hay (se entró directo acá). */
export function useVolver() {
    const navigate = useNavigate(), { pathname } = useLocation();
    const { pila } = useSyncExternalStore(suscribir, () => estado);
    // Hasta que se anote esta pantalla, la de antes todavía es la última en la que se estuvo.
    const antes = [...pila].reverse().find((u) => u.split('?')[0] !== pathname);
    if (!antes) return null;
    const nombre = NOMBRES[antes.split('?')[0]];
    return { label: nombre ? `Volver a ${nombre}` : 'Volver a donde estabas', ir: () => navigate(antes) };
}
