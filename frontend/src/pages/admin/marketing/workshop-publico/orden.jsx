import { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { SIN } from './datos';

const ULTIMOS = [SIN, 'otros'];

/**
 * Ordenar una tabla por columna (Mario, 31/12/2026): el primer toque va de mayor a menor, el segundo al revés y el tercero vuelve al
 * orden de siempre. `valores`: {columna: (fila) => número | null}. Sin dato, «Sin país» y «Otros» quedan siempre al final.
 */
export const useOrden = (filas, valores) => {
    const [orden, setOrden] = useState(null);
    const tocar = (k) => setOrden((o) => (o?.k !== k ? { k, baja: true } : o.baja ? { k, baja: false } : null));
    if (!orden || !valores[orden.k]) return { filas, orden: null, tocar };
    const de = valores[orden.k];
    const fondo = (f) => (ULTIMOS.includes(f.key) ? 2 : de(f) == null ? 1 : 0);
    return { filas: [...filas].sort((a, b) => fondo(a) - fondo(b) || (orden.baja ? de(b) - de(a) : de(a) - de(b)) || 0), orden, tocar };
};

/** El título de una columna que ordena. */
export const ThOrden = ({ k, orden, tocar, className = '', children }) => {
    const activo = orden?.k === k;
    const Flecha = activo && !orden.baja ? ArrowUp : ArrowDown;
    return (
        <th scope="col" className={`wp-th ${className}`} aria-sort={activo ? (orden.baja ? 'descending' : 'ascending') : 'none'}>
            <button type="button" data-activo={activo || undefined} onClick={() => tocar(k)} title={activo && !orden.baja ? 'Volver al orden de siempre' : `Ordenar de ${activo ? 'menor a mayor' : 'mayor a menor'}`}>
                <Flecha size={12} strokeWidth={2.6} aria-hidden="true" />{children}
            </button>
        </th>
    );
};
