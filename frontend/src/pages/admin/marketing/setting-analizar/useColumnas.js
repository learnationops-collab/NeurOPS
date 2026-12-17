import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * El orden, el ancho y cuáles se ven de las columnas de una tabla, elegidos por quien la mira (Mario, 10/12/2026). Se
 * agarra el encabezado y la columna se desliza en vivo mientras se mueve el mouse (o Alt + flechas con el foco en él);
 * el borde derecho cambia el ancho (o flechas con el foco en el borde). Queda guardado en este navegador.
 * `columnas`: [{ key, ancho, min?, fija? }] con el orden y el ancho por defecto. Una `fija` (la palabra) no se mueve ni
 * se oculta, pero se achica. `arrastre(key, w0)`: opcional, devuelve `(dx) => ancho` para el borde (la tabla que reparte el
 * ancho de la pantalla lo usa para que el borde siga al mouse).
 */
const MIN = 56;
const MAX = 900;
const UMBRAL = 5; // px que hay que mover el mouse para que agarrar sea arrastrar

const leer = (llave) => {
    try { return JSON.parse(localStorage.getItem(llave)) || {}; } catch { return {}; }
};

export const useColumnas = (llave, columnas, { arrastre } = {}) => {
    const porDefecto = columnas.filter((c) => !c.fija).map((c) => c.key);
    const [guardado] = useState(() => leer(llave));
    const [orden, setOrden] = useState(() => {
        const previo = (guardado.orden || []).filter((k) => porDefecto.includes(k));
        // Una columna nueva entra después de la que la precede por defecto, no al final del orden guardado.
        const orden = [...previo];
        porDefecto.forEach((k, i) => {
            if (orden.includes(k)) return;
            const antes = porDefecto.slice(0, i).reverse().find((x) => orden.includes(x));
            orden.splice(antes ? orden.indexOf(antes) + 1 : 0, 0, k);
        });
        return orden;
    });
    const [anchos, setAnchos] = useState(() => guardado.anchos || {});
    const [ocultas, setOcultas] = useState(() => (guardado.ocultas || []).filter((k) => porDefecto.includes(k)));
    const [arrastrada, setArrastrada] = useState(null);
    const achicando = useRef(false);
    const ultimoArrastre = useRef(0);

    useEffect(() => {
        try { localStorage.setItem(llave, JSON.stringify({ orden, anchos, ocultas })); } catch { /* sin almacenamiento: queda por esta visita */ }
    }, [llave, orden, anchos, ocultas]);

    const def = (key) => columnas.find((c) => c.key === key);
    const minDe = (key) => def(key)?.min ?? MIN;
    const ancho = (key) => anchos[key] ?? def(key)?.ancho ?? 100;
    const visibles = orden.filter((k) => !ocultas.includes(k));
    const cambiado = Object.keys(anchos).length > 0 || ocultas.length > 0 || orden.some((k, i) => k !== porDefecto[i]);

    /** Pone `desde` en el lugar de `hacia`: a su derecha si viene de la izquierda, a su izquierda si no. */
    const moverA = useCallback((desde, hacia) => setOrden((o) => {
        const i = o.indexOf(desde);
        const j = o.indexOf(hacia);
        if (i < 0 || j < 0 || i === j) return o;
        const n = o.filter((k) => k !== desde);
        n.splice(n.indexOf(hacia) + (i < j ? 1 : 0), 0, desde);
        return n;
    }), []);
    const fijarAncho = (key, px) => {
        const min = minDe(key);
        setAnchos((a) => ({ ...a, [key]: Math.round(Math.min(Math.max(px, min), MAX)) }));
    };
    const restablecer = () => { setOrden(porDefecto); setAnchos({}); setOcultas([]); };
    const alternarOculta = (key) => setOcultas((o) => (o.includes(key) ? o.filter((k) => k !== key) : [...o, key]));
    const mostrarTodas = () => setOcultas([]);

    /** Props del <th> de una columna que se mueve: se agarra y, pasada la mitad de la vecina, cambia de lugar con ella. */
    const propsCabecera = (key) => ({
        tabIndex: 0,
        'data-col': key,
        'data-arrastrando': arrastrada === key || undefined,
        onPointerDown: (e) => {
            if (e.button !== 0 || achicando.current) return;
            const th = e.currentTarget;
            const fila = th.parentElement;
            const caja = th.closest('.sa-tw');
            const x0 = e.clientX;
            let activo = false;
            const mov = (ev) => {
                if (!activo) {
                    if (Math.abs(ev.clientX - x0) < UMBRAL) return;
                    activo = true;
                    setArrastrada(key);
                    document.body.classList.add('sa-arrastrando');
                }
                const ths = [...fila.querySelectorAll('th[data-col]')];
                const yo = ths.findIndex((t) => t.dataset.col === key);
                const otro = ths.findIndex((t) => { const r = t.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX < r.right; });
                if (otro >= 0 && otro !== yo) {
                    const r = ths[otro].getBoundingClientRect();
                    const mitad = r.left + r.width / 2;
                    if ((otro > yo && ev.clientX > mitad) || (otro < yo && ev.clientX < mitad)) moverA(key, ths[otro].dataset.col);
                }
                const c = caja?.getBoundingClientRect();
                if (c && ev.clientX > c.right - 48) caja.scrollLeft += 16;
                else if (c && ev.clientX < c.left + 48) caja.scrollLeft -= 16;
            };
            const fin = () => {
                if (activo) ultimoArrastre.current = Date.now();
                window.removeEventListener('pointermove', mov);
                window.removeEventListener('pointerup', fin);
                window.removeEventListener('pointercancel', fin);
                document.body.classList.remove('sa-arrastrando');
                setArrastrada(null);
            };
            window.addEventListener('pointermove', mov);
            window.addEventListener('pointerup', fin);
            window.addEventListener('pointercancel', fin);
        },
        onKeyDown: (e) => {
            if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
            e.preventDefault();
            const v = visibles.indexOf(key);
            const vecina = visibles[v + (e.key === 'ArrowLeft' ? -1 : 1)];
            if (vecina) moverA(key, vecina);
        },
    });

    /** Props del borde que cambia el ancho. */
    const propsBorde = (key, rotulo) => ({
        role: 'separator',
        tabIndex: 0,
        'aria-orientation': 'vertical',
        'aria-label': `Ancho de ${rotulo}`,
        'aria-valuenow': ancho(key),
        'aria-valuemin': minDe(key),
        'aria-valuemax': MAX,
        onPointerDown: (e) => {
            e.preventDefault();
            e.stopPropagation();
            achicando.current = true;
            document.body.classList.add('sa-achicando');
            const x0 = e.clientX;
            const w0 = ancho(key);
            const nuevo = arrastre ? arrastre(key, w0) : (dx) => w0 + dx;
            const mov = (ev) => fijarAncho(key, nuevo(ev.clientX - x0));
            const fin = () => {
                achicando.current = false;
                document.body.classList.remove('sa-achicando');
                window.removeEventListener('pointermove', mov);
                window.removeEventListener('pointerup', fin);
            };
            window.addEventListener('pointermove', mov);
            window.addEventListener('pointerup', fin);
        },
        onKeyDown: (e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            e.stopPropagation();
            fijarAncho(key, ancho(key) + (e.key === 'ArrowLeft' ? -16 : 16));
        },
        onDoubleClick: () => setAnchos((a) => { const { [key]: _, ...resto } = a; return resto; }),
    });

    /** Si el clic que llega es el final de un arrastre (y no un toque para ver el nombre). */
    const acabaDeArrastrar = () => Date.now() - ultimoArrastre.current < 250;

    return { orden, fijarOrden: setOrden, moverA, acabaDeArrastrar, visibles, ocultas, ancho, cambiado, arrastrada, restablecer, alternarOculta, mostrarTodas,
        propsCabecera, propsBorde };
};
