import { reloj } from '../datos/modelo';

// El pie de la tabla: cada columna elige qué cuenta lleva abajo.
const MODOS = { nada: ['Nada', ''], cuantos: ['Cuántos', 'Cuántos'], total: ['Total', 'Tot'], promedio: ['Promedio', 'Prom'], distintos: ['Distintos', 'Dist'] };
export const PIE_BASE = { nombre: 'cuantos', duracion: 'promedio', versiones: 'total', armados: 'total' };
const modosDe = (col) => (col.key === 'nombre' ? ['nada', 'cuantos'] : col.num ? ['nada', 'total', 'promedio', 'cuantos'] : ['nada', 'cuantos', 'distintos']);
export const opcionesPie = (col) => modosDe(col).map((m) => ({ value: m, label: MODOS[m][0] }));

/** `{ corto, valor }` de una columna, o null si no hay nada que contar. */
export function cuentaPie(col, modo, filas) {
    if (!modo || modo === 'nada') return null;
    const corto = MODOS[modo]?.[1];
    if (col.key === 'nombre') return { corto, valor: filas.length };
    if (!col.num) {
        const vals = filas.map((c) => col.valores(c)).filter((l) => l.length);
        const n = modo === 'distintos' ? new Set(vals.flat()).size : vals.length;
        return n ? { corto, valor: n } : null;
    }
    const nums = filas.map(col.num).filter((n) => n != null);
    if (!nums.length) return null;
    const suma = nums.reduce((a, b) => a + b, 0);
    if (modo === 'cuantos') return { corto, valor: nums.length };
    const v = modo === 'total' ? suma : suma / nums.length;
    return { corto, valor: col.key === 'duracion' ? reloj(Math.round(v)) : v.toLocaleString('es-AR', { maximumFractionDigits: 1 }) };
}
