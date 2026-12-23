import { criteriosDe, nuevoId } from './modelo';
import { coleccionDe, docDe, guardar } from './store';

// Administrar los criterios. Nada se borra: un valor sacado queda en `vOcultos` y se puede devolver.
const actual = (id) => criteriosDe(coleccionDe('criterios')).find((k) => k.id === id);
function escribir(id, cambio) {
    const k = actual(id);
    const doc = docDe('criterios', id) || { nombre: k.nombre, color: k.color, icono: k.icono, orden: k.orden, valores: [] };
    const { id: _id, ...resto } = doc;
    guardar('criterios', id, { ...resto, ...cambio(resto) });
}
export const ocultosDe = (id) => docDe('criterios', id)?.vOcultos || [];
export const renombrarCriterio = (id, nombre) => nombre.trim() && escribir(id, () => ({ nombre: nombre.trim() }));
export const sacarValor = (id, vid) => escribir(id, (d) => ({ vOcultos: [...new Set([...(d.vOcultos || []), vid])] }));
export const devolverValores = (id) => escribir(id, () => ({ vOcultos: [] }));
export const agregarValor = (id, label) => label.trim() && escribir(id, (d) => ({ valores: [...(d.valores || []), { id: nuevoId('v'), label: label.trim() }] }));
export function renombrarValor(id, vid, label) {
    if (!label.trim()) return;
    escribir(id, (d) => ((d.valores || []).some((v) => v.id === vid) && !d.vRetoques?.[vid]?.label
        ? { valores: d.valores.map((v) => (v.id === vid ? { ...v, label: label.trim() } : v)) }
        : { vRetoques: { ...(d.vRetoques || {}), [vid]: { ...(d.vRetoques?.[vid] || {}), label: label.trim() } } }));
}
export function crearCriterio(nombre) {
    const id = nuevoId('k');
    guardar('criterios', id, { nombre: nombre.trim(), color: '#9AA6BF', icono: 'etiqueta', orden: 100, varios: false, valores: [] });
    return id;
}
