import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * El orden y el ancho de las columnas de una tabla, elegidos por quien la mira (Mario, 10/12/2026: «mover, achicar,
 * alejar»). Se arrastra el encabezado para moverlo (o Alt + flechas con el foco en él) y el borde derecho para cambiar
 * el ancho (o flechas con el foco en el borde). Queda guardado en este navegador.
 * `columnas`: [{ key, ancho }] con el orden y el ancho por defecto.
 */
const MIN = 56;
const MAX = 420;

const leer = (llave) => {
    try { return JSON.parse(localStorage.getItem(llave)) || {}; } catch { return {}; }
};

export const useColumnas = (llave, columnas) => {
    const porDefecto = columnas.map((c) => c.key);
    const [guardado] = useState(() => leer(llave));
    const [orden, setOrden] = useState(() => {
        const previo = (guardado.orden || []).filter((k) => porDefecto.includes(k));
        return [...previo, ...porDefecto.filter((k) => !previo.includes(k))];
    });
    const [anchos, setAnchos] = useState(() => guardado.anchos || {});
    const [arrastrada, setArrastrada] = useState(null);
    const achicando = useRef(false);

    useEffect(() => {
        try { localStorage.setItem(llave, JSON.stringify({ orden, anchos })); } catch { /* sin almacenamiento: queda por esta visita */ }
    }, [llave, orden, anchos]);

    const ancho = (key) => anchos[key] ?? columnas.find((c) => c.key === key)?.ancho ?? 100;
    const cambiado = Object.keys(anchos).length > 0 || orden.some((k, i) => k !== porDefecto[i]);

    const mover = useCallback((desde, hacia) => {
        if (!desde || desde === hacia) return;
        setOrden((o) => {
            const sin = o.filter((k) => k !== desde);
            const i = hacia === null ? sin.length : sin.indexOf(hacia);
            return [...sin.slice(0, i), desde, ...sin.slice(i)];
        });
    }, []);
    const correr = useCallback((key, paso) => setOrden((o) => {
        const i = o.indexOf(key);
        const j = Math.min(Math.max(i + paso, 0), o.length - 1);
        if (i === j) return o;
        const n = [...o];
        [n[i], n[j]] = [n[j], n[i]];
        return n;
    }), []);
    const fijarAncho = useCallback((key, px) => setAnchos((a) => ({ ...a, [key]: Math.round(Math.min(Math.max(px, MIN), MAX)) })), []);
    const restablecer = () => { setOrden(porDefecto); setAnchos({}); };

    /** Props del <th> de una columna que se puede mover. */
    const propsCabecera = (key) => ({
        draggable: true,
        tabIndex: 0,
        'data-arrastrando': arrastrada === key || undefined,
        onDragStart: (e) => {
            if (achicando.current) { e.preventDefault(); return; }
            setArrastrada(key); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', key); },
        onDragOver: (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; },
        onDrop: (e) => { e.preventDefault(); mover(e.dataTransfer.getData('text/plain'), key); setArrastrada(null); },
        onDragEnd: () => setArrastrada(null),
        onKeyDown: (e) => {
            if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
            e.preventDefault();
            correr(key, e.key === 'ArrowLeft' ? -1 : 1);
        },
    });

    /** Props del borde que cambia el ancho. */
    const propsBorde = (key, rotulo) => ({
        role: 'separator',
        tabIndex: 0,
        'aria-orientation': 'vertical',
        'aria-label': `Ancho de ${rotulo}`,
        'aria-valuenow': ancho(key),
        'aria-valuemin': MIN,
        'aria-valuemax': MAX,
        draggable: false,
        onDragStart: (e) => { e.preventDefault(); e.stopPropagation(); },
        onPointerDown: (e) => {
            e.preventDefault();
            e.stopPropagation();
            achicando.current = true;
            const x0 = e.clientX;
            const w0 = ancho(key);
            const mov = (ev) => fijarAncho(key, w0 + ev.clientX - x0);
            const fin = () => { achicando.current = false; window.removeEventListener('pointermove', mov); window.removeEventListener('pointerup', fin); };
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

    return { orden, ancho, cambiado, restablecer, propsCabecera, propsBorde };
};
