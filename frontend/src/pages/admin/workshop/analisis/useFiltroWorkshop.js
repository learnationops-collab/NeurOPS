import { useCallback, useEffect, useMemo } from 'react';
import { esFecha } from '../../../comercial/components/RangoFechas';
import { PERIODOS, rangoDePeriodo } from '../../marketing/anuncios/metricas';
import {
    comparacionDeParams, filtrarTalleres, filtroDeParams, paramsDeComparacion, paramsDeFiltro, talleresComparados,
    ventanaDeSeleccion,
} from '../filtroTalleres';

const SIN_TALLERES = [];

/**
 * Un link o una pestaña recordada de antes del filtro único traen el período propio de Anuncios de Meta
 * y Tráfico (`periodo`, `desde`, `hasta`): se pasa a «Período» del filtro, con las mismas fechas, si
 * todavía no se eligieron talleres. null si no hay nada que pasar.
 */
const periodoViejo = (params) => {
    if (!params.has('periodo') && !params.has('desde') && !params.has('hasta')) return null;
    const limpiar = { periodo: null, desde: null, hasta: null };
    if (params.has('rf')) return limpiar;
    const periodo = params.get('periodo');
    const desde = params.get('desde');
    const hasta = params.get('hasta');
    const rango = esFecha(desde) && esFecha(hasta) ? { desde, hasta }
        : PERIODOS.some((p) => p.key === periodo && p.key !== 'personalizado') ? rangoDePeriodo(periodo) : null;
    return rango ? { ...limpiar, rf: 'periodo', rd: rango.desde, rh: rango.hasta } : limpiar;
};

/**
 * El filtro único de Workshop (02/12/2026): qué talleres se analizan y contra qué se comparan, leído de la
 * URL de la página (`rf…ri`, `vs…vi`, ver filtroTalleres.js). Lo comparten todas las pestañas de análisis:
 * Resumen y Talleres usan los talleres, Anuncios de Meta y Tráfico su ventana de días, Correlaciones los
 * mismos talleres. Antes cada pestaña tenía el suyo y al cambiar de pestaña se perdía lo que se miraba.
 *
 * `realizados` en null = los talleres no llegaron todavía (`analizados` y `ventana` quedan en null).
 */
export default function useFiltroWorkshop(params, setParams, realizados, listo = true) {
    const filtro = useMemo(() => filtroDeParams(params), [params]);
    const comparacion = useMemo(() => comparacionDeParams(params, filtro), [params, filtro]);
    const lista = realizados || SIN_TALLERES;
    const cargando = realizados == null;

    const escribir = useCallback((claves) => {
        const siguiente = new URLSearchParams(params);
        Object.entries(claves).forEach(([k, v]) => (v ? siguiente.set(k, v) : siguiente.delete(k)));
        setParams(siguiente, { replace: true });
    }, [params, setParams]);

    // `listo`: no mientras la página restaura la URL de la última vez (`useParamsGuardados`).
    useEffect(() => {
        if (!listo) return;
        const cambios = periodoViejo(params);
        if (cambios) escribir(cambios);
    }, [listo, params, escribir]);

    // Al cambiar qué se analiza, la comparación elegida a mano se conserva. La que sale por defecto
    // NO se congela: «Sin comparar» de «Todos» no debe quedar pegado al pasar a «Últimos N».
    const eligioComparacion = params.has('vs');
    const cambiarFiltro = useCallback((nuevo) => escribir({
        ...paramsDeFiltro(nuevo), ...paramsDeComparacion(eligioComparacion ? comparacion : null, nuevo),
    }), [escribir, eligioComparacion, comparacion]);
    const cambiarComparacion = useCallback((nueva) => escribir(paramsDeComparacion(nueva, filtro)), [escribir, filtro]);

    const analizados = useMemo(() => (cargando ? null : filtrarTalleres(lista, filtro)), [cargando, lista, filtro]);
    const comparado = useMemo(
        () => (cargando ? null : talleresComparados(lista, filtro, comparacion)),
        [cargando, lista, filtro, comparacion]
    );
    const ventana = useMemo(() => (cargando ? null : ventanaDeSeleccion(lista, filtro)), [cargando, lista, filtro]);

    return { filtro, comparacion, analizados, comparado, ventana, cambiarFiltro, cambiarComparacion, escribir };
}
