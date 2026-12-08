import { useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bars, EmptyState, Grid, Kpi, Panel, Skeleton, SkeletonKpi, SkeletonPanel, useVerRegistros } from '../../../../components/standard';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { pedirSettingAnalisis } from '../../../direccion-marketing/direccionMarketingApi';
import ListaDeCifra from '../../../direccion-marketing/ListaDeCifra';
import { formatear } from '../anuncios/metricas';
import { mensajeDeError } from '../anuncios/marketingApi';
import { SETTING } from '../todos/comparacion';
import DemoraAgenda from './DemoraAgenda';
import PorQueNoCalifican from './PorQueNoCalifican';
import './analizarSetting.css';

const fecha = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/**
 * Marketing › Setting › Analizar (reunión de estrategia del 07/12/2026, mockup docs/mockups/dock-marketing): cómo va Setting
 * en el período. Arriba los costos; después el embudo desde los mensajes de Meta, por qué no califican y la demora hasta
 * la agenda. Toda cifra abre la lista que la suma (las de Dirección › Marketing). El equipo de setters como personas se
 * mira en Ventas › Analizar: acá va solo el acceso.
 */
const AnalizarSetting = ({ desde, hasta, version = 0 }) => {
    const { datos, error } = useDatosCacheados(`mk:setting:${desde}:${hasta}`,
        (signal) => pedirSettingAnalisis({ desde, hasta }, { signal }), { version });
    const { abrir, panel } = useVerRegistros();
    const moneda = datos?.moneda;
    const d = useCallback((v) => formatear(v, 'money', moneda), [moneda]);

    const ver = useCallback((metrica, titulo) => abrir({
        titulo, subtitulo: `Setting · ${fecha(desde)} a ${fecha(hasta)}`,
        contenido: <ListaDeCifra key={metrica} fuentes={['setting']} metrica={metrica} desde={desde} hasta={hasta} moneda={moneda} />,
    }), [abrir, desde, hasta, moneda]);

    const items = useMemo(() => (datos?.embudo || []).map((p) => ({
        key: p.metrica, value: p.n, label: p.label, color: SETTING.color, display: formatear(p.n, 'num'),
        detail: [p.pct != null && `${formatear(p.pct, 'pct')} pasan`, p.costo != null && `${d(p.costo)} c/u`].filter(Boolean).join(' · '),
        // Los mensajes los cuenta Meta: no hay personas para listar.
        disabled: p.metrica === 'mensajes',
        title: p.metrica === 'mensajes' ? 'Lo cuenta Meta: no hay lista de personas' : `Ver la lista: ${p.label}`,
    })), [datos, d]);

    if (error && !datos) return <EmptyState title={mensajeDeError(error, 'No se pudo cargar el análisis de Setting.')} />;
    if (!datos) {
        return (
            <Skeleton label="Cargando el análisis de Setting…" className="sa-vista">
                <div className="ui-grid ui-grid--kpis">{[0, 1, 2, 3].map((i) => <SkeletonKpi key={i} className="ui-kpi" step={i} />)}</div>
                <SkeletonPanel className="ui-panel" rows={6} rowHeight={36} step={1} />
                <div className="sa-dos"><SkeletonPanel className="ui-panel" rows={4} step={2} /><SkeletonPanel className="ui-panel" rows={4} step={3} /></div>
            </Skeleton>
        );
    }
    const { cifras } = datos;
    const kpis = [
        { label: 'Gasto en Meta', valor: d(cifras.gasto), metrica: 'gasto', detalle: `${formatear(cifras.leads, 'num')} entrantes reales` },
        { label: 'Costo por calificado', valor: d(cifras.calificados ? cifras.gasto / cifras.calificados : null), metrica: 'calificados',
          detalle: `${formatear(cifras.calificados, 'num')} calificados` },
        { label: 'Costo por agenda', valor: d(cifras.agendas ? cifras.gasto / cifras.agendas : null), metrica: 'agendas',
          detalle: `${formatear(cifras.agendas, 'num')} agendas` },
        { label: 'ROAS New Cash', valor: formatear(cifras.roas_new_cash, 'veces'), metrica: 'new_cash', detalle: `${d(cifras.new_cash)} de New Cash` },
    ];
    const mensajesIncompletos = datos.mensajes_desde !== datos.desde;
    return (
        <div className="sa-vista">
            <Grid variant="kpis">
                {kpis.map((k) => (
                    <Kpi key={k.label} label={k.label} value={k.valor} onSelect={() => ver(k.metrica, k.label)} selectLabel="Ver lista">
                        <small>{k.detalle}</small>
                    </Kpi>
                ))}
            </Grid>
            <Panel className="sa-embudo">
                <div className="sa-cab">
                    <h3 className="t-h3" style={{ color: SETTING.color }}>Embudo de Setting</h3>
                    <span className="t-cap mut">Costo por paso: gasto ÷ el paso</span>
                </div>
                <Bars variant="rows" scale="sqrt" label="Embudo de Setting" items={items} onSelect={(m) => ver(m, items.find((i) => i.key === m)?.label)} />
                {mensajesIncompletos && (
                    <p className="t-cap mut sa-nota">
                        {datos.mensajes_desde
                            ? `Meta cuenta los mensajes desde el ${fecha(datos.mensajes_desde)}: los días anteriores del período no los tienen.`
                            : 'Todavía no hay mensajes de Meta en este período: se guardan desde el 08/12/2026.'}
                    </p>
                )}
            </Panel>
            <div className="sa-dos">
                <PorQueNoCalifican datos={datos.por_que} ver={ver} />
                <DemoraAgenda demora={datos.demora} />
            </div>
            <p className="t-cap mut sa-nota">
                Cómo trabaja cada setter (cualificación, follow-ups, constancia) se mira en{' '}
                <Link className="link-btn" to={`/admin/comercial?s=analizar&rol=setters&p=custom&d=${desde}&h=${hasta}`}>Ventas › Analizar</Link>.
            </p>
            {panel}
        </div>
    );
};

export default AnalizarSetting;
