// Arrastrar en el mapa: el fondo lo corre, una tarjeta se mueve, un «+» tira una línea y dos dedos acercan. Un toque corto sigue
// siendo un toque; después de arrastrar, el clic que manda el navegador no cuenta (`hubo`).
import { useCallback, useMemo, useRef, useState } from 'react';
import { ENTRA, linea } from '../mapa.js';

const UMBRAL = 6;
const GRACIA = 120;

/** `salDe('p1|b2')` -> {p, b}; 'ini' -> null (el principio del flujo). */
const salDe = (t) => { const i = t.indexOf('|'); return i < 0 ? null : { p: t.slice(0, i), b: t.slice(i + 1) }; };
const distancia = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y);

/** `dibujo`: un ref con lo que da `dibujar`. `soltar`: {tarjeta(id, xy), en(sal, id), vacio(sal, evento, xy)}. `empezar`: al arrancar, para cerrar lo que flota. */
export function useArrastre({ V, dibujo, empezar, soltar }) {
    const [movido, setMovido] = useState(null);   // {id, xy}: la tarjeta en la mano
    const d = useRef(null);
    const dedos = useRef(new Map());
    const fin = useRef(0);
    const hilo = useRef(null);
    const cuadro = useRef(0);
    const ultimo = useRef(null);
    ultimo.current = { dibujo, empezar, soltar };

    const hubo = useCallback(() => Date.now() < fin.current, []);
    const eventos = useMemo(() => {
        const pellizco = () => {
            const dos = [...dedos.current.values()];
            const c = V.mapa.current.getBoundingClientRect();
            const [lejos, x, y] = [distancia(dos), (dos[0].x + dos[1].x) / 2 - c.left, (dos[0].y + dos[1].y) / 2 - c.top];
            const antes = d.current.pinza;
            if (antes) {
                const a = V.vista.current;
                V.poner({ ...a, x: a.x + x - antes.x, y: a.y + y - antes.y });
                V.zoomEn(lejos / antes.lejos, x, y);
            }
            d.current = { ...d.current, mov: true, pinza: { lejos, x, y } };
        };
        return {
            onPointerDown: (e) => {
                if (e.button > 0) return;
                dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                if (dedos.current.size === 2) { setMovido(null); hilo.current?.setAttribute('d', ''); d.current = { pinza: null }; ultimo.current.empezar(); return; }
                d.current = { x: e.clientX, y: e.clientY, de: e.target.closest('[data-p]')?.dataset.p, id: e.target.closest('[data-n]')?.dataset.n, v: { ...V.vista.current }, puntero: e.pointerId };
            },
            onPointerMove: (e) => {
                const a = d.current;
                if (!a || !dedos.current.has(e.pointerId)) return;
                dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                if (dedos.current.size === 2) { pellizco(); return; }
                if ('pinza' in a) return;
                const [dx, dy] = [e.clientX - a.x, e.clientY - a.y];
                if (!a.mov) {
                    if (Math.hypot(dx, dy) < UMBRAL) return;
                    a.mov = true;
                    try { V.mapa.current.setPointerCapture(a.puntero); } catch { /* el dedo ya se levantó */ }
                    if (!a.de && a.id) a.desde = ultimo.current.dibujo.current.cajas[a.id]?.slice(0, 2);
                    ultimo.current.empezar();
                }
                if (a.de) hilo.current.setAttribute('d', linea(ultimo.current.dibujo.current.puertos[a.de], V.alLienzo(e)));
                else if (a.desde) {
                    a.xy = [Math.round(a.desde[0] + dx / a.v.z), Math.round(a.desde[1] + dy / a.v.z)];
                    cancelAnimationFrame(cuadro.current);
                    cuadro.current = requestAnimationFrame(() => d.current === a && setMovido({ id: a.id, xy: a.xy }));
                } else V.poner({ ...a.v, x: a.v.x + dx, y: a.v.y + dy });
            },
            onPointerUp: (e) => {
                const a = d.current;
                dedos.current.delete(e.pointerId);
                if (!a?.mov) { if (!dedos.current.size) d.current = null; return; }
                fin.current = Date.now() + GRACIA;
                if (dedos.current.size) return;
                d.current = null;
                if (a.de) {
                    hilo.current.setAttribute('d', '');
                    const id = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-n]')?.dataset.n.split('~')[0];
                    const sal = salDe(a.de);
                    if (id && sal && id !== sal.p) ultimo.current.soltar.en(sal, id);
                    else { const [x, y] = V.alLienzo(e); ultimo.current.soltar.vacio(sal, e, [Math.round(x), Math.round(y - ENTRA)]); }
                } else if (a.xy) { ultimo.current.soltar.tarjeta(a.id, a.xy); setMovido(null); }
            },
            onPointerCancel: (e) => { dedos.current.delete(e.pointerId); d.current = null; hilo.current?.setAttribute('d', ''); setMovido(null); },
        };
    }, [V]);
    return { movido, hilo, hubo, eventos };
}
