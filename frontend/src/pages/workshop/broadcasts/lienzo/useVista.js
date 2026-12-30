// Por dónde se está mirando el mapa: arrastrar el fondo, la rueda, pellizcar y los botones. La posición vive afuera de React y se
// pinta directo: mover el mapa no vuelve a dibujar las tarjetas. Cada flujo se acuerda de dónde quedó.
import { useLayoutEffect, useMemo, useRef } from 'react';

const [MENOS, MAS] = [0.25, 1.5];
const PANEL = 388;
const BARRA = 74;   // lo que tapa la barra de abajo
const entre = (n, a, b) => Math.max(a, Math.min(b, n));
const guardadas = new Map();
const chico = (w) => w < 700;
const primera = (w) => (chico(w) ? { x: 16, y: 24, z: 0.7 } : { x: 28, y: 30, z: 0.86 });

/** `alMover`: se llama cuando la vista cambia por la rueda, para cerrar lo que flota encima. */
export function useVista(id, alMover) {
    const [mapa, lienzo, numero, vista, mover] = [useRef(null), useRef(null), useRef(null), useRef(null), useRef(alMover)];
    mover.current = alMover;
    const hacer = useMemo(() => {
        const tam = () => { const c = mapa.current?.getBoundingClientRect(); return { w: c?.width || 1200, h: c?.height || 600 }; };
        const poner = (v, suave) => {
            vista.current = v;
            guardadas.set(id, v);
            if (!lienzo.current) return;
            lienzo.current.style.transition = suave ? '' : 'none';
            lienzo.current.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`;
            if (numero.current) numero.current.textContent = `${Math.round(v.z * 100)}%`;
        };
        const zoomEn = (k, cx, cy, suave) => {
            const a = vista.current;
            const z = entre(a.z * k, MENOS, MAS);
            const f = z / a.z;
            poner({ x: cx - (cx - a.x) * f, y: cy - (cy - a.y) * f, z }, suave);
        };
        return {
            tam, poner, zoomEn,
            zoom: (k) => { const { w, h } = tam(); zoomEn(k, w / 2, h / 2, true); },
            /** Todo el flujo a la vista. `bordes`: [arriba, derecha, abajo]. */
            verTodo: ([y0, x1, y1]) => {
                const { w, h } = tam();
                const z = entre(Math.min((w - 56) / x1, (h - 110) / (y1 - y0), 1), MENOS, MAS);
                poner({ x: 28, y: Math.max(24, (h - 50 - (y1 - y0) * z) / 2) - y0 * z, z }, true);
            },
            /** Corre lo justo para que se vea la tarjeta entera, sin que la tape el panel. `escribe`: 'abre' o 'crece', para escribir en
             *  ella: a tamaño real y por encima de la barra; si crece y no entra, manda el pie, que es donde están las herramientas. */
            enfocar: ([x, y, ancho, alto], conPanel, escribe) => {
                const { w, h } = tam();
                const v = { ...vista.current };
                if (escribe && v.z < 1) { v.x += x * (v.z - 1); v.y += y * (v.z - 1); v.z = 1; }
                const der = conPanel && !chico(w) ? PANEL : 20;
                const abajo = conPanel && chico(w) ? h * 0.36 : h - (escribe ? BARRA : 16);
                const [an, al] = [ancho * v.z, alto * v.z];
                if (v.x + x * v.z + an > w - der) v.x -= v.x + x * v.z + an - (w - der) + 20;
                if (v.x + x * v.z < 14) v.x += 24 - (v.x + x * v.z);
                if (v.y + y * v.z + al > abajo) v.y -= v.y + y * v.z + al - abajo;
                if (v.y + y * v.z < 14 && (escribe !== 'crece' || al <= abajo - 14)) v.y += 14 - (v.y + y * v.z);
                poner(v, true);
            },
            /** De la pantalla al lienzo y al revés, contando desde la esquina del mapa. */
            alLienzo: (e) => { const c = mapa.current.getBoundingClientRect(); const a = vista.current; return [(e.clientX - c.left - a.x) / a.z, (e.clientY - c.top - a.y) / a.z]; },
            aPantalla: ([x, y]) => { const a = vista.current; return [a.x + x * a.z, a.y + y * a.z]; },
        };
    }, [id]);   // eslint-disable-line react-hooks/exhaustive-deps

    useLayoutEffect(() => {   // antes que el mapa enfoque algo
        const nodo = mapa.current;
        hacer.poner(guardadas.get(id) || primera(hacer.tam().w));
        const rueda = (e) => {
            e.preventDefault();
            const c = nodo.getBoundingClientRect();
            if (e.ctrlKey || e.metaKey) hacer.zoomEn(Math.exp(-e.deltaY * 0.01), e.clientX - c.left, e.clientY - c.top);
            else { const a = vista.current; hacer.poner({ ...a, x: a.x - (e.shiftKey ? e.deltaY : e.deltaX), y: a.y - (e.shiftKey ? 0 : e.deltaY) }); }
            mover.current?.();
        };
        // Al escribir abajo de todo el navegador desplaza la caja para mostrar el cursor: se pasa a la vista.
        const corrido = () => {
            const { scrollLeft: dx, scrollTop: dy } = nodo;
            if (!dx && !dy) return;
            nodo.scrollTo(0, 0);
            const a = vista.current;
            hacer.poner({ ...a, x: a.x - dx, y: a.y - dy });
        };
        nodo.addEventListener('wheel', rueda, { passive: false });
        nodo.addEventListener('scroll', corrido);
        return () => { nodo.removeEventListener('wheel', rueda); nodo.removeEventListener('scroll', corrido); };
    }, [hacer, id]);   // eslint-disable-line react-hooks/exhaustive-deps

    return useMemo(() => ({ mapa, lienzo, numero, vista, ...hacer }), [hacer]);   // eslint-disable-line react-hooks/exhaustive-deps
}
