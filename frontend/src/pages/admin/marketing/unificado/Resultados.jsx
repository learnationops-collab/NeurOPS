import { useMemo } from 'react';
import { ErrorDeCarga } from '../esqueletos';
import OtrasVista from '../OtrasVista';
import EmbudosResumen from '../anuncios/EmbudosResumen';
import { TarjetasFuente } from '../anuncios/FuentesResumen';
import { useRegistrosMarketing } from '../anuncios/useRegistrosMarketing';
import ResumenTodos, { EsqueletoResumen } from '../todos/ResumenTodos';
import MetricaPorMetrica from '../todos/MetricaPorMetrica';
import { SETTING, WORKSHOP, gruposDe } from '../todos/comparacion';

/**
 * Marketing › Resultados (ADR-W449): cuánto se gasta y cuánto vuelve. Con todas las fuentes, Setting contra Workshop
 * (lo que era Todos › Resumen y Métrica por métrica) y el gasto en Meta por embudo; con una fuente, sus cifras.
 * Todo sale del tablero de anuncios que pide la cabecera (`tablero`), acotado al segmento elegido.
 */
const Resultados = ({ fuente, rango, base, tablero, recargar, segmento, segmentos, ir }) => {
    const { datos, error } = tablero;
    const registros = useRegistrosMarketing(rango.desde, rango.hasta, datos?.moneda, base);
    const fuentes = datos?.fuentes?.fuentes;
    const setting = fuentes?.find((f) => f.key === SETTING.key) || null;
    const workshop = fuentes?.find((f) => f.key === WORKSHOP.key) || null;
    const grupos = useMemo(() => (setting && workshop ? gruposDe(setting, workshop, datos?.moneda) : null), [setting, workshop, datos?.moneda]);

    if (fuente === 'otras') {
        return <OtrasVista datos={datos} error={error} rango={rango} base={base} segmento={segmento} segmentos={segmentos} recargar={recargar} />;
    }
    if (error && !datos) return <ErrorDeCarga titulo={error} onReintentar={recargar} />;
    if (fuente === 'setting' || fuente === 'workshop') {
        return (
            <div className="vista mk-vista">
                <TarjetasFuente fuente={fuente === 'setting' ? setting : workshop} moneda={datos?.moneda} sinRepetidos
                    onVer={(metrica, titulo) => registros.abrir(fuente, metrica, titulo)} />
                {registros.panel}
            </div>
        );
    }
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
                onElegir={(key) => ir('rendimiento', key)} cuentas={datos.meta?.cuentas || []} irAMeta={() => ir('ajustes')} />
            {registros.panel}
        </div>
    );
};

export default Resultados;
