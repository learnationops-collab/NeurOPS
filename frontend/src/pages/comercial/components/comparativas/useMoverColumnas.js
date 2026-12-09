// Mover columnas de las Comparativas (ADR-W448, pedido de Mario): se arrastra el encabezado a la izquierda o a la
// derecha de otro; con el teclado, Alt + flecha. La columna movida destella al llegar. El orden queda guardado.
import { useEffect, useRef, useState } from 'react';
import { moverKey } from '../rankingConfig';

export function useMoverColumnas(keys, onReordenar) {
    const [arrastre, setArrastre] = useState(null); // { desde, sobre, lado }
    const [movida, setMovida] = useState(null);
    const reloj = useRef(null);
    useEffect(() => () => clearTimeout(reloj.current), []);

    const soltar = (desde, destino, lado) => {
        const nuevas = moverKey(keys, desde, destino, lado);
        setArrastre(null);
        if (nuevas.join() === keys.join()) return;
        onReordenar(nuevas);
        setMovida(desde);
        clearTimeout(reloj.current);
        reloj.current = setTimeout(() => setMovida(null), 700);
    };

    /** Lo que va en el botón del encabezado (lo que se arrastra). */
    const asa = (key) => ({
        draggable: true,
        onDragStart: (e) => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', key);
            setArrastre({ desde: key, sobre: null, lado: null });
        },
        onDragEnd: () => setArrastre(null),
        onKeyDown: (e) => {
            if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
            e.preventDefault();
            const i = keys.indexOf(key);
            const j = e.key === 'ArrowLeft' ? i - 1 : i + 1;
            if (j < 0 || j >= keys.length) return;
            soltar(key, keys[j], e.key === 'ArrowLeft' ? 'izq' : 'der');
        },
    });

    /** Lo que va en el `th`: dónde caería y el soltar. */
    const destino = (key) => ({
        onDragOver: (e) => {
            if (!arrastre) return;
            e.preventDefault();
            const r = e.currentTarget.getBoundingClientRect();
            const lado = e.clientX < r.left + r.width / 2 ? 'izq' : 'der';
            if (arrastre.sobre !== key || arrastre.lado !== lado) setArrastre({ ...arrastre, sobre: key, lado });
        },
        onDrop: (e) => {
            if (!arrastre) return;
            e.preventDefault();
            soltar(arrastre.desde, key, arrastre.lado || 'izq');
        },
    });

    /** Clases de la columna: la que se arrastra, dónde caería y la recién movida. */
    const clase = (key) => {
        if (arrastre?.desde === key) return ' ctab-arrastrada';
        if (arrastre?.sobre === key && arrastre.desde !== key) return ` ctab-cae-${arrastre.lado}`;
        return movida === key ? ' ctab-movida' : '';
    };

    return { asa, destino, clase, arrastrando: Boolean(arrastre) };
}
