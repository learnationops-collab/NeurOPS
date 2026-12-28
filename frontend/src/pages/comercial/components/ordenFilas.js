/**
 * Ordenar las filas de Revisar por una columna.
 *
 * Funciones puras, sin React: el orden es lo último que se le aplica a la lista, DESPUÉS del filtro,
 * así que no cambia ni el "mostrando X de Y", ni los contadores de las facetas, ni la tira de
 * totales —que se calculan sobre el mismo conjunto de filas, en cualquier orden—. Tampoco pide nada
 * al backend: las filas ya están todas acá.
 *
 * Cada columna ordenable trae en `tablasDef.js` un `orden(fila)` que devuelve el valor a comparar
 * (un número, un texto, una marca de tiempo) o null si la fila no tiene el dato.
 *
 * ## Las filas sin dato van al final, en las dos direcciones
 *
 * Ordenar por horas de estudio de mayor a menor es buscar a los que más estudian; de menor a mayor,
 * a los que menos. En ninguno de los dos casos sirve empezar por los clientes sin cuenta en la
 * Academia, que no tienen horas: arriba quedarían decenas de "—" antes del primer dato.
 *
 * ## Estable
 *
 * Dos filas con el mismo valor conservan el orden en que venían del backend (lo vencido primero, lo
 * más reciente primero), que es un criterio en sí mismo y no hay por qué perderlo.
 */

import { parseUtcIso } from '../../../utils/datetime';

const sinDato = (v) => v === null || v === undefined || v === '' || (typeof v === 'number' && Number.isNaN(v));

const comparar = (a, b) => (typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a).localeCompare(String(b), 'es', { numeric: true, sensitivity: 'base' }));

/**
 * Cómo se lee cada dirección según lo que se ordena (Mario, 12/12/2026: «decir desde la más próxima a la
 * más alejada o lo opuesto»). Cada columna dice su `ordenTipo`; sin él, número. `inicial` es la dirección del
 * primer toque: lo que se busca casi siempre (la reunión más próxima, la venta más reciente, el que más debe,
 * los nombres de la A a la Z). Una columna puede cambiar los textos con `ordenTextos` ({ asc, desc } y sus
 * `corto`).
 */
export const SENTIDOS = {
    // Una fecha que se agenda o vence (la reunión, el próximo contacto, la cuota): por cercanía a hoy. Las que
    // vienen primero, de la más próxima a la más lejana; después las que ya pasaron, de la más reciente a la
    // más vieja. Al revés, de la más lejana a hoy a la más próxima.
    agenda: { inicial: 'asc', asc: 'Más próxima primero', desc: 'Más lejana primero', corto: { asc: 'Más próxima', desc: 'Más lejana' } },
    // Algo que ya pasó (se agendó, se vendió, la última actividad).
    pasado: { inicial: 'desc', desc: 'Más reciente primero', asc: 'Más antigua primero', corto: { desc: 'Más reciente', asc: 'Más antigua' } },
    numero: { inicial: 'desc', desc: 'De mayor a menor', asc: 'De menor a mayor', corto: { desc: 'Mayor', asc: 'Menor' } },
    texto: { inicial: 'asc', asc: 'De la A a la Z', desc: 'De la Z a la A', corto: { asc: 'A → Z', desc: 'Z → A' } },
    sino: { inicial: 'desc', desc: 'Primero los «sí»', asc: 'Primero los «no»', corto: { desc: 'Sí primero', asc: 'No primero' } },
};

/** { inicial, asc, desc, corto } de la columna, con sus textos propios si los trae. */
export const sentidoDe = (col) => {
    const base = SENTIDOS[col?.ordenTipo] || SENTIDOS.numero;
    const propio = col?.ordenTextos || {};
    return { ...base, ...propio, corto: { ...base.corto, ...(propio.corto || {}) } };
};

// Una fecha sin hora («2026-12-15») cuenta todo el día: la de hoy todavía viene.
const SOLO_DIA = /^\d{4}-\d{2}-\d{2}$/;
const aMarca = (v) => {
    if (typeof v === 'number') return v;
    const s = String(v);
    if (SOLO_DIA.test(s)) { const [y, m, d] = s.split('-').map(Number); return { t: new Date(y, m - 1, d).getTime(), dia: true }; }
    // Con hora y sin huso es un instante en UTC (la `fecha` de una agenda, ver `cuandoDe`).
    const d = parseUtcIso(s);
    return d ? d.getTime() : null;
};

/** La distancia a hoy de una fecha agendada: las que vienen antes (0…) que las que pasaron (1e15…). */
export const cercania = (v, ahora = Date.now()) => {
    const m = aMarca(v);
    if (m === null) return null;
    const { t, dia } = typeof m === 'number' ? { t: m, dia: false } : m;
    const hoy = dia ? new Date(new Date(ahora).setHours(0, 0, 0, 0)).getTime() : ahora;
    return t >= hoy ? t - hoy : 1e15 + (hoy - t);
};

/**
 * `de` es la columna (con su `orden` y su `ordenTipo`) o, como antes, la función que da el valor.
 */
export const ordenarFilas = (filas, de, dir = 'desc') => {
    const valor = typeof de === 'function' ? de : de?.orden;
    if (!valor || !filas) return filas;
    const ahora = Date.now();
    const leer = de?.ordenTipo === 'agenda' ? (f) => { const v = valor(f); return sinDato(v) ? null : cercania(v, ahora); } : valor;
    const signo = dir === 'asc' ? 1 : -1;
    return filas
        .map((fila, i) => ({ fila, i, v: leer(fila) }))
        .sort((a, b) => {
            const faltaA = sinDato(a.v);
            const faltaB = sinDato(b.v);
            if (faltaA || faltaB) return faltaA === faltaB ? a.i - b.i : (faltaA ? 1 : -1);
            return comparar(a.v, b.v) * signo || a.i - b.i;
        })
        .map(x => x.fila);
};

/**
 * Qué orden queda al tocar el encabezado de una columna: primero la dirección que se busca casi siempre
 * (`inicial` de su tipo: la reunión más próxima, el que más debe), después la otra, y al tercer toque se
 * vuelve al orden de la tabla.
 */
export const siguienteOrden = (actual, key, inicial = 'desc') => {
    const otra = inicial === 'desc' ? 'asc' : 'desc';
    if (!actual || actual.key !== key) return { key, dir: inicial };
    return actual.dir === inicial ? { key, dir: otra } : null;
};

/** Los grupos del menú «Ordenar», en este orden. Sin `ordenGrupo`, sale del tipo. */
export const GRUPOS_ORDEN = ['Fechas', 'Cantidades', 'Estado', 'Personas', 'Lead'];
export const grupoDe = (col) => col.ordenGrupo
    || ({ agenda: 'Fechas', pasado: 'Fechas', numero: 'Cantidades', sino: 'Estado' }[col.ordenTipo] || 'Lead');

/**
 * Las columnas por las que se puede ordenar, sin repetir: las de los DOS juegos de columnas de la
 * tabla (el de siempre y el de la Academia), para que "Ordenar" ofrezca todo aunque en pantalla
 * esté uno solo.
 */
export const columnasOrdenables = (def) => {
    const vistas = new Set();
    return [...(def?.cols || []), ...(def?.colsNuevos || []), ...(def?.colsAcademia || [])].filter(c => {
        if (!c.orden || vistas.has(c.key)) return false;
        vistas.add(c.key);
        return true;
    });
};
