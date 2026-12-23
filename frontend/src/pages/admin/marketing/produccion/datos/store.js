import { useSyncExternalStore } from 'react';
import { toast } from '../../../../../components/standard';
import { actualizarDoc, borrarDoc, guardarDoc, leerColeccion, mensajeDe } from './api';

// El estado de Producción, compartido por las cuatro secciones: las colecciones del almacén de
// Learnation Marketing en memoria, releídas por revisión (cada 4 s; 15 s con la pestaña oculta).
// Lo que se escribe se ve al instante (se fusiona como lo fusiona el servidor) y el documento queda
// «protegido» mientras tenga escrituras en curso: una lectura vieja no lo pisa.
export const COLECCIONES = ['creativos', 'piezas', 'ads', 'criterios'];
const INTERVALO = 4000;
const INTERVALO_OCULTA = 15000;

const estado = { listo: false, error: null, ...Object.fromEntries(COLECCIONES.map((c) => [c, {}])) };
const revs = {};
const enVuelo = {}; // `col/id` → escrituras pendientes
const oyentes = new Set();
const oyentesDeGuardado = new Set();
let foto = { ...estado };
let timer = null;
let cola = Promise.resolve();

const avisar = () => {
    foto = { ...estado };
    oyentes.forEach((f) => f());
};

const esObjeto = (v) => v && typeof v === 'object' && !Array.isArray(v);
/** La fusión del `update` del almacén: los objetos se fusionan; listas y valores reemplazan. */
export function fusionar(base, cambio) {
    const out = { ...(base || {}) };
    Object.entries(cambio || {}).forEach(([k, v]) => {
        out[k] = esObjeto(v) && esObjeto(out[k]) ? fusionar(out[k], v) : v;
    });
    return out;
}

async function leer(col) {
    const r = await leerColeccion(col, revs[col]);
    if (r.unchanged) return false;
    revs[col] = r.rev;
    const nuevos = {};
    r.docs.forEach((d) => {
        const clave = `${col}/${d.id}`;
        nuevos[d.id] = enVuelo[clave] ? estado[col][d.id] : d.data;
    });
    Object.keys(estado[col]).forEach((id) => {
        if (!(id in nuevos) && enVuelo[`${col}/${id}`]) nuevos[id] = estado[col][id];
    });
    estado[col] = nuevos;
    return true;
}

async function refrescar() {
    try {
        const cambios = await Promise.all(COLECCIONES.map(leer));
        const primera = !estado.listo;
        estado.listo = true;
        estado.error = null;
        if (primera || cambios.some(Boolean)) avisar();
    } catch (e) {
        estado.error = mensajeDe(e, 'No se pudo leer Producción');
        avisar();
    }
}

function programar() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
        await refrescar();
        if (oyentes.size) programar();
    }, document.hidden ? INTERVALO_OCULTA : INTERVALO);
}

function suscribir(f) {
    oyentes.add(f);
    if (oyentes.size === 1) {
        refrescar();
        programar();
    }
    return () => {
        oyentes.delete(f);
        if (!oyentes.size) clearTimeout(timer);
    };
}

/** Todo Producción: `{listo, error, creativos, piezas, ads, criterios}` (cada colección es `{id: data}`). */
export const useProduccion = () => useSyncExternalStore(suscribir, () => foto);

const guardando = () => Object.keys(enVuelo).length > 0;
const avisarGuardado = () => oyentesDeGuardado.forEach((f) => f());
/** Si queda algo viajando al servidor (para «Guardando…» / «Guardado»). */
export const useGuardando = () => useSyncExternalStore((f) => { oyentesDeGuardado.add(f); return () => oyentesDeGuardado.delete(f); }, guardando);

/** Las escrituras van de a una, en orden, como en Learnation Marketing. */
function encolar(col, id, tarea) {
    const clave = `${col}/${id}`;
    enVuelo[clave] = (enVuelo[clave] || 0) + 1;
    avisarGuardado();
    cola = cola.then(tarea).catch((e) => {
        toast(mensajeDe(e), 'error');
        delete revs[col]; // la próxima lectura trae la verdad del servidor
    }).finally(() => {
        enVuelo[clave] -= 1;
        if (!enVuelo[clave]) delete enVuelo[clave];
        avisarGuardado();
    });
    return cola;
}

/** Cambia campos de un documento que existe (fusión). */
export function actualizar(col, id, cambio) {
    estado[col] = { ...estado[col], [id]: fusionar(estado[col][id], cambio) };
    avisar();
    return encolar(col, id, () => actualizarDoc(col, id, cambio));
}

/** Escribe el documento entero (crear, o reemplazar para que una clave borrada no vuelva). */
export function guardar(col, id, data) {
    if (!COLECCIONES.includes(col)) return encolar(col, id, () => guardarDoc(col, id, data)); // p. ej. `historia`: no se tiene en memoria
    estado[col] = { ...estado[col], [id]: data };
    avisar();
    return encolar(col, id, () => guardarDoc(col, id, data));
}

/** Borra de verdad (la papelera usa `{borrado}`; esto es el purgado). */
export function purgar(col, id) {
    const resto = { ...estado[col] };
    delete resto[id];
    estado[col] = resto;
    avisar();
    return encolar(col, id, () => borrarDoc(col, id));
}

/** El documento como está ahora (para leer fuera de React, en una acción). */
export const docDe = (col, id) => estado[col][id];
export const coleccionDe = (col) => estado[col];
