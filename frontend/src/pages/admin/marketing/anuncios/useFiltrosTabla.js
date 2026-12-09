import { useCallback, useMemo } from 'react';
import { useEstadoGuardado } from '../../../../hooks/useEstadoGuardado';
import { claveDeAnuncio } from './metricas';
import { AGRUPAR } from './arbolDeFilas';

/**
 * Los filtros de la tabla de Rendimiento, recordados por usuario (norma del 28/10/2026, `useEstadoGuardado`):
 * búsqueda, archivadas, «solo con gasto», «solo activas», orden, cómo se agrupa (en árbol por campaña o sin
 * agrupar, ADR-W458), las ramas abiertas y las palabras clave elegidas para el gráfico. Se guardan como
 * listas y se devuelven como `Set`; las elegidas que ya no existen en el período se descartan al
 * devolverlas, para que no filtren en silencio.
 */
const CLAVE = 'mk_rendimiento_filtros';
const AGRUPAR_VALIDOS = AGRUPAR.map((a) => a.key);
const ORDEN_INICIAL = { clave: 'entrantes', dir: 'desc' };
const INICIAL = {
    busqueda: '', verArchivados: false, soloConGasto: false, soloActivas: false, orden: ORDEN_INICIAL,
    agrupar: 'campanas', abiertos: [], elegidas: [],
};

const textos = (v) => (Array.isArray(v) ? v.filter((k) => typeof k === 'string') : []);

const normalizar = (m) => ({
    busqueda: typeof m.busqueda === 'string' ? m.busqueda : '',
    verArchivados: m.verArchivados === true,
    soloConGasto: m.soloConGasto === true,
    soloActivas: m.soloActivas === true,
    orden: m.orden && typeof m.orden.clave === 'string' && ['asc', 'desc'].includes(m.orden.dir) ? m.orden : ORDEN_INICIAL,
    agrupar: AGRUPAR_VALIDOS.includes(m.agrupar) ? m.agrupar : INICIAL.agrupar,
    abiertos: textos(m.abiertos),
    // Antes (por nivel) era { campanas, conjuntos, anuncios }: de eso quedan las palabras clave.
    elegidas: textos(Array.isArray(m.elegidas) ? m.elegidas : m.elegidas?.anuncios),
});
const OPCIONES = { normalizar };

/** `filas`: las palabras clave del período; con ellas se descartan las elegidas que ya no existen. */
export const useFiltrosTabla = (filas) => {
    const [f, poner] = useEstadoGuardado(CLAVE, INICIAL, OPCIONES);

    const elegidas = useMemo(() => {
        const todas = new Set(filas.map(claveDeAnuncio));
        return new Set(f.elegidas.filter((k) => todas.has(k)));
    }, [filas, f.elegidas]);
    const abiertos = useMemo(() => new Set(f.abiertos), [f.abiertos]);

    // Mismo contrato que un `useState`: valor o función de lo anterior.
    const set = useMemo(() => Object.fromEntries(['busqueda', 'verArchivados', 'soloConGasto', 'soloActivas', 'orden', 'agrupar']
        .map((nombre) => [nombre, (v) => poner((prev) => ({ [nombre]: typeof v === 'function' ? v(prev[nombre]) : v }))])), [poner]);
    // Los `Set` entran y salen como listas.
    const conjunto = useCallback((nombre) => (v) => poner((prev) => {
        const nuevo = typeof v === 'function' ? v(new Set(prev[nombre])) : v;
        return { [nombre]: [...nuevo] };
    }), [poner]);
    const setElegidas = useMemo(() => conjunto('elegidas'), [conjunto]);
    const setAbiertos = useMemo(() => conjunto('abiertos'), [conjunto]);

    return {
        busqueda: f.busqueda, setBusqueda: set.busqueda,
        verArchivados: f.verArchivados, setVerArchivados: set.verArchivados,
        soloConGasto: f.soloConGasto, setSoloConGasto: set.soloConGasto,
        soloActivas: f.soloActivas, setSoloActivas: set.soloActivas,
        orden: f.orden, setOrden: set.orden,
        agrupar: f.agrupar, setAgrupar: set.agrupar,
        abiertos, setAbiertos,
        elegidas, setElegidas,
    };
};

export default useFiltrosTabla;
