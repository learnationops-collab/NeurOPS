import { useMemo, useState } from 'react';
import { Columnas } from './SerieDiaria';
import { Kpi } from './TablaAnuncios';
import { ErrorDeCarga, EsqueletoKpis, HuesosSerie } from '../esqueletos';
import { dinero, formatear } from './metricas';
import { serieDeFuente } from './fuentes';
import { EsqueletoTarjetasFuente } from './FuentesResumen';
import TilesWorkshop from './TilesWorkshop';
import PublicoWorkshop from '../workshop-publico/PublicoWorkshop';
import { useRegistrosMarketing } from './useRegistrosMarketing';
import { mensajeDeError, pedirWorkshopDelPeriodo } from './marketingApi';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';

/**
 * Rendimiento › Workshop: las cifras de la fuente, el tráfico que trajeron sus anuncios (embudo «workshop»), las series por día y
 * el público. La tabla por campaña, conjunto y anuncio se retiró (Mario, 31/12/2026).
 *
 * Su pedido sale apenas se abre, sin esperar al tablero; el gráfico por día (que sale de los `embudos` del tablero) espera solo
 * a ese dato.
 */
const pct = (v) => (v == null ? '—' : `${Number(v).toFixed(2)}%`);

// Los clics al grupo de WhatsApp son los Leads de la tarjeta de la fuente (arriba): no se repiten acá.
const KPIS = ['Clics', 'Visitas a la landing'];

const RendimientoWorkshop = ({ desde, hasta, moneda, embudos, fuente, version = 0, base }) => {
    const registros = useRegistrosMarketing(desde, hasta, moneda, base);
    const [intento, setIntento] = useState(0);

    // Recordado por período (cacheDeVistas): volver a Workshop no lo vuelve a pedir.
    const { datos, error: fallo } = useDatosCacheados(`mk:workshop:${desde}:${hasta}`,
        (signal) => pedirWorkshopDelPeriodo(desde, hasta, { signal }), { version: version + intento });
    const error = fallo ? mensajeDeError(fallo, 'No se pudieron traer los anuncios de Workshop.') : null;

    // Gasto, agendas y costo por agenda por día: la serie de Workshop con lo mismo que la de Setting.
    const dias = useMemo(() => (embudos && fuente ? serieDeFuente(embudos, fuente, desde, hasta) : null),
        [embudos, fuente, desde, hasta]);

    const grafico = (titulo, key, label, color, formato, vacio) => (
        <section className="panel mk-panel-serie">
            <div className="panel-cab">
                <div className="mk-cab-txt">
                    <p className="t-eyebrow">{titulo} · Workshop</p>
                </div>
            </div>
            {!dias ? <HuesosSerie /> : (
                <Columnas dias={dias} capas={[{ key, label, color }]} formato={formato}
                    etiqueta={`${titulo} de Workshop`} vacio={vacio} />
            )}
        </section>
    );
    const serie = (
        <div className="mk-series3">
            {grafico('Importe gastado por día', 'gasto', 'Gastado', 'var(--info)', (v) => dinero(v, moneda),
                'Los anuncios de Workshop no gastaron en estos días.')}
            {grafico('Agendas por día', 'agendas', 'Agendas', 'var(--cat-2)', (v) => Number(v).toLocaleString('en-US'),
                'No se agendó nadie de Workshop en el período.')}
            {grafico('Costo por agenda por día', 'costo_agenda', 'Costo por agenda', 'var(--warning)', (v) => dinero(v, moneda),
                'Sin agendas o sin gasto en estos días.')}
        </div>
    );

    if (error && !datos) {
        return <ErrorDeCarga titulo={error} onReintentar={() => setIntento((n) => n + 1)} />;
    }
    if (!datos) {
        return (
            <div className="vista mk-vista">
                <EsqueletoTarjetasFuente />
                <EsqueletoKpis titulos={KPIS} lineas={2} label="Cargando los anuncios de Workshop…" />
                {serie}
            </div>
        );
    }

    const t = datos.totales;
    // El gasto ya está en las tarjetas de la fuente (arriba): acá, el tráfico que trajo.
    const kpis = [
        { titulo: KPIS[0], valor: formatear(t.clics, 'num'),
          sub: `CTR ${pct(t.ctr)} · ${formatear(t.cpc, 'money', moneda)} por clic · CPM ${formatear(t.cpm, 'money', moneda)}`,
          tip: 'Todos los clics. El CPC es por clic en el enlace.' },
        { titulo: KPIS[1], valor: formatear(t.visitas, 'num'),
          sub: 'de los anuncios de Workshop (utm_campaign)',
          tip: 'Visitas a la landing desde estas campañas.' },
    ];

    return (
        <div className="vista mk-vista">
            {embudos && !fuente ? null : (
                <TilesWorkshop fuente={fuente} desde={desde} hasta={hasta} version={version}
                    onVer={(metrica, titulo) => registros.abrir('workshop', metrica, titulo)} />
            )}
            {registros.panel}
            <div className="pareja mk-kpis" style={{ '--min': '220px', '--g': 'var(--s4)' }}>
                {kpis.map((k, i) => <Kpi key={k.titulo} {...k} i={i} />)}
            </div>

            {serie}

            <PublicoWorkshop desde={desde} hasta={hasta} moneda={moneda} base={base} version={version} />
        </div>
    );
};

export default RendimientoWorkshop;
