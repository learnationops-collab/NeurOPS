import { useMemo } from 'react';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { ErrorDeCarga } from '../esqueletos';
import EmbudosResumen from '../anuncios/EmbudosResumen';
import { useRegistrosMarketing } from '../anuncios/useRegistrosMarketing';
import ResumenTodos, { EsqueletoResumen } from '../todos/ResumenTodos';
import MetricaPorMetrica from '../todos/MetricaPorMetrica';
import { SETTING, WORKSHOP, gruposDe } from '../todos/comparacion';
import { pedirCierreDe } from '../setting-analizar/TilesCierre';
import { div } from '../setting-analizar/cuentas';
import { abrirEtiquetar } from '../../../../ventanas/herramientas/marketing/abrir';

/**
 * Marketing › Resumen (ADR-W449, W454, W455): Setting contra Workshop (lo que era Todos › Resumen y Métrica por
 * métrica) y el gasto en Meta por embudo. Las cifras de cada embudo están en su Rendimiento.
 * Todo sale del tablero de anuncios que pide la cabecera (`tablero`), acotado al segmento elegido, salvo las llamadas (`cierre`).
 */
const Resultados = ({ rango, base, tablero, recargar, ir, segmento, version = 0 }) => {
    const { datos, error } = tablero;
    const registros = useRegistrosMarketing(rango.desde, rango.hasta, datos?.moneda, base);
    const fuentes = datos?.fuentes?.fuentes;
    // Las llamadas del período (show up, close rate y recorrido) no se parten por segmento.
    const { datos: cierre } = useDatosCacheados(segmento ? null : `mk:cierre:todos:${rango.desde}:${rango.hasta}`,
        (signal) => pedirCierreDe('todos', rango.desde, rango.hasta, { signal }), { version });
    const [setting, workshop] = useMemo(() => [SETTING.key, WORKSHOP.key].map((key) => {
        const f = fuentes?.find((x) => x.key === key);
        const c = segmento ? null : cierre?.por_fuente?.[key];
        return f ? { ...f, ...(c && { cierres: c.cierres, presentes: c.asistieron, close_rate: div(c.cierres, c.asistieron) }) } : null;
    }), [fuentes, cierre, segmento]);
    const grupos = useMemo(() => (setting && workshop ? gruposDe(setting, workshop, datos?.moneda) : null), [setting, workshop, datos?.moneda]);

    if (error && !datos) return <ErrorDeCarga titulo={error} onReintentar={recargar} />;
    if (!datos) return <EsqueletoResumen />;
    return (
        <div className="vista mk-vista">
            {grupos ? (
                <>
                    <ResumenTodos grupos={grupos} setting={setting} workshop={workshop} moneda={datos.moneda} onVer={registros.abrir} rango={rango}
                        cierre={cierre} sinLlamadas={Boolean(segmento)} />
                    <MetricaPorMetrica grupos={grupos} moneda={datos.moneda} onVer={registros.abrir} />
                </>
            ) : (
                <section className="panel" role="status">
                    <p className="t-h3">Todavía no hay datos de Setting y Workshop para comparar</p>
                    <p className="t-sm mut">Probá con otro período.</p>
                </section>
            )}
            <EmbudosResumen embudos={datos.embudos || []} desde={rango.desde} hasta={rango.hasta} moneda={datos.moneda}
                onElegir={(key) => ir('rendimiento', key)} cuentas={datos.meta?.cuentas || []} irAMeta={() => abrirEtiquetar(rango)} />
            {registros.panel}
        </div>
    );
};

export default Resultados;
