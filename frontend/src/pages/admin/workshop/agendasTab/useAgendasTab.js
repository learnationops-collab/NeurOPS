import { useCallback, useMemo } from 'react';
import { aplicarFiltros, hayCondiciones } from '../../../comercial/components/filtroFacetas';
import { useAgendasTaller } from '../agendas/useAgendasTaller';
import { contar, porCloser, porDia } from './calculos';
import { DEF_AGENDAS_WS, baseDe, colorDe, escribirFiltro, leerFiltro } from './defAgendas';

// El backend acepta hasta 60 talleres por pedido (`workshop_agendas_service.MAX_TALLERES`): se piden los más nuevos.
export const MAX_TALLERES = 60;

/**
 * Los datos de la pestaña Agendas: las agendas de los talleres que deja el filtro único (`analizados`), filtradas por
 * el filtro de agendas de la URL (`af`), y sus cuentas. La base de fecha (`ab`) y el color de las barras (`ac`)
 * también viven en la URL, así una vista guardada los recuerda.
 */
export default function useAgendasTab(params, escribir, analizados) {
    const talleres = useMemo(() => [...(analizados || [])].sort((a, b) => (b.date || '').localeCompare(a.date || '')),
        [analizados]);
    const ids = useMemo(() => talleres.slice(0, MAX_TALLERES).map((t) => t.id), [talleres]);
    const { datos, fallo, recargar } = useAgendasTaller(ids);

    const af = params.get('af');
    const filtro = useMemo(() => leerFiltro(af), [af]);
    const base = baseDe(params.get('ab'));
    const color = colorDe(params.get('ac'));

    const filas = datos?.filas ?? null;
    const filtradas = useMemo(() => (filas ? aplicarFiltros(filas, DEF_AGENDAS_WS, '', filtro.facetas, filtro.modo) : null),
        [filas, filtro]);
    const totales = useMemo(() => (filtradas ? contar(filtradas) : null), [filtradas]);
    const dias = useMemo(() => (filtradas ? porDia(filtradas, base, color) : null), [filtradas, base, color]);
    const closers = useMemo(() => (filtradas ? porCloser(filtradas) : null), [filtradas]);

    const cambiarFiltro = useCallback((nuevo) => escribir({ af: escribirFiltro(nuevo) }), [escribir]);
    const cambiarBase = useCallback((v) => escribir({ ab: v === 'creacion' ? null : v }), [escribir]);
    const cambiarColor = useCallback((v) => escribir({ ac: v === 'closer' ? null : v }), [escribir]);

    return {
        filas, filtradas, totales, dias, closers, fallo, recargar,
        filtro, conCondiciones: hayCondiciones(DEF_AGENDAS_WS, filtro.facetas), base, color,
        cambiarFiltro, cambiarBase, cambiarColor,
        recortados: Math.max(0, talleres.length - MAX_TALLERES),
    };
}
