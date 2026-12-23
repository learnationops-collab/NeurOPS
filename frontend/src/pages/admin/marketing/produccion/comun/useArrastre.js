import { useState } from 'react';

/**
 * Ordenar arrastrando de la manija. `ids`: el orden de hoy; `onMover(id, hasta)`: la posición nueva, contada sin el que
 * se mueve. Con el foco en la manija, las flechas arriba y abajo hacen lo mismo.
 * `manija(id)` va en la manija y `zona(id)` en cada elemento (su `data-marca` dice de qué lado va a caer).
 */
export function useArrastre(ids, onMover) {
    const [lleva, setLleva] = useState(null);
    const [sobre, setSobre] = useState(null);
    const soltar = () => { setLleva(null); setSobre(null); };

    const manija = (id, nombre) => ({
        role: 'button', tabIndex: 0, draggable: true, 'aria-label': `Mover ${nombre}: arrastrá o usá las flechas`,
        onDragStart: (e) => {
            e.stopPropagation();
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(id));
            const caja = e.currentTarget.closest('[data-arrastre]');
            if (caja) e.dataTransfer.setDragImage(caja, 12, 12);
            setLleva(id);
        },
        onDragEnd: soltar,
        onKeyDown: (e) => {
            const paso = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
            const i = ids.indexOf(id) + paso;
            if (!paso || i < 0 || i >= ids.length) return;
            e.preventDefault();
            onMover(id, i);
        },
    });
    const zona = (id) => ({
        'data-arrastre': '',
        'data-marca': lleva != null && lleva !== id && sobre?.id === id ? (sobre.antes ? 'antes' : 'despues') : undefined,
        onDragOver: (e) => {
            if (lleva == null) return;
            e.preventDefault();
            const r = e.currentTarget.getBoundingClientRect();
            const antes = e.clientY < r.top + r.height / 2;
            if (sobre?.id !== id || sobre.antes !== antes) setSobre({ id, antes });
        },
        onDrop: (e) => {
            if (lleva == null) return;
            e.preventDefault();
            if (lleva !== id && sobre) {
                const sin = ids.filter((x) => x !== lleva);
                const hasta = sin.indexOf(id) + (sobre.antes ? 0 : 1);
                if (hasta !== ids.indexOf(lleva)) onMover(lleva, hasta);
            }
            soltar();
        },
    });
    return { manija, zona };
}
