import { useMemo } from 'react';
import { ErrorDeCarga } from '../esqueletos';
import EmbudosResumen from '../anuncios/EmbudosResumen';
import { useRegistrosMarketing } from '../anuncios/useRegistrosMarketing';
import ResumenTodos, { EsqueletoResumen } from '../todos/ResumenTodos';
import MetricaPorMetrica from '../todos/MetricaPorMetrica';
import { SETTING, WORKSHOP, gruposDe } from '../todos/comparacion';
import { abrirEtiquetar } from '../../../../ventanas/herramientas/marketing/abrir';

/**
 * Marketing › Resumen (ADR-W449, W454, W455): Setting contra Workshop (lo que era Todos › Resumen y Métrica por
 * métrica) y el gasto en Meta por embudo. Las cifras de cada embudo están en su Rendimiento.
 * Todo sale del tablero de anuncios que pide la cabecera (`tablero`), acotado al segmento elegido.
 */
const Resultados = ({ rango, base, tablero, recargar, ir }) => {
    const { datos, error } = tablero;
    const registros = useRegistrosMarketing(rango.desde, rango.hasta, datos?.moneda, base);
    const fuentes = datos?.fuentes?.fuentes;
    const setting = fuentes?.find((f) => f.key === SETTING.key) || null;
    const workshop = fuentes?.find((f) => f.key === WORKSHOP.key) || null;
    const grupos = useMemo(() => (setting && workshop ? gruposDe(setting, workshop, datos?.moneda) : null), [setting, workshop, datos?.moneda]);

    if (error && !datos) return <ErrorDeCarga titulo={error} onReintentar={recargar} />;
    if (!datos) return <EsqueletoResumen />;
    return (
        <div className="vista mk-vista">
            {grupos ? (
                <>
                    <ResumenTodos grupos={grupos} setting={setting} workshop={workshop} moneda={datos.moneda} onVer={registros.abrir} rango={rango} />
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
