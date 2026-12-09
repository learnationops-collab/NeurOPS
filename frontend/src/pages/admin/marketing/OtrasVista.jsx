import { ErrorDeCarga, EsqueletoKpis } from './esqueletos';
import OrigenDeOtras from './OrigenDeOtras';
import { Kpi } from './anuncios/TablaAnuncios';
import { formatear } from './anuncios/metricas';
import { BASES } from './anuncios/baseDeConteo';
import { useRegistrosMarketing } from './anuncios/useRegistrosMarketing';

/**
 * Lo de adentro de Otras (sus cifras, cómo suman las agendas y de dónde vienen), sin cabecera: lo usan la página de Otras y
 * Marketing › Resultados con la fuente Otras (ADR-W449). `datos` es el tablero (null mientras carga); `segmento`, el filtro
 * elegido (coma) y `segmentos`, su lista para el título de las listas.
 */
const OtrasVista = ({ datos, error, rango, base, segmento = '', segmentos = [], recargar }) => {
    // Con un segmento elegido las listas son las del segmento (`segmento` vacío = todos los segmentos).
    const registros = useRegistrosMarketing(rango.desde, rango.hasta, datos?.moneda, base);
    const abrirLista = (fuente, metrica, titulo, origen) => registros.abrir(fuente, metrica, titulo, segmento ? segmento : undefined,
        segmento ? segmentos.join(' + ') : '', origen);

    const otras = datos?.fuentes?.otras;
    const fuentes = datos?.fuentes?.fuentes || [];
    const porBase = BASES.find((b) => b.key === base)?.label.toLowerCase();
    const kpis = (() => {
        if (!otras) return [];
        const dinero = (v) => formatear(v, 'money', datos.moneda);
        return [
            { titulo: 'Agendas', valor: formatear(otras.agendas, 'num'), sub: `por ${porBase}`, metrica: 'agendas',
              tip: 'Agendas que no son de Setting ni de Workshop: entrevistas, VSL, Momentum, referidos, sin fuente.' },
            { titulo: 'Show up', valor: otras.pct_show_up === null ? '—' : `${otras.pct_show_up}%`,
              sub: `${otras.show_up} de ${otras.reportadas} con resultado`, metrica: 'reportadas',
              tip: 'Asistieron ÷ citas con resultado (asistieron + no show).' },
            { titulo: 'Ventas', valor: formatear(otras.ventas, 'num'), sub: 'pago completo o split', metrica: 'ventas',
              tip: 'Pagos de venta nueva del período de clientes que no son de Setting ni de Workshop.' },
            { titulo: 'New Cash', valor: dinero(otras.new_cash), sub: 'venta nueva del período', metrica: 'new_cash',
              tip: 'Lo cobrado en pagos de venta nueva de estos clientes.' },
            { titulo: 'Cash total', valor: dinero(otras.cash_total), sub: `${otras.cobros} ${otras.cobros === 1 ? 'cobro' : 'cobros'}`, metrica: 'cash_total',
              tip: 'Todo lo cobrado del período de estos clientes (ventas, cuotas, señas, upsells).' },
        ];
    })();

    const suma = fuentes.map((f) => f.agendas).concat(otras ? [otras.agendas] : []);

    return (
        <>
            {error && !datos ? <ErrorDeCarga titulo={error} onReintentar={recargar} /> : !datos ? (
                <EsqueletoKpis titulos={['Agendas', 'Show up', 'Ventas', 'New Cash', 'Cash total']} lineas={2}
                    label="Cargando las agendas de Otras…" />
            ) : !otras ? (
                <section className="panel" role="status">
                    <p className="t-h3">Todavía no hay datos de Otras</p>
                    <p className="t-sm mut">Probá con otro período.</p>
                </section>
            ) : (
                <div className="vista mk-vista">
                    <div className="pareja mk-fuente-kpis mk-fuente-kpis--cinco" style={{ '--min': '170px', '--g': 'var(--s4)' }}>
                        {kpis.map((k, i) => (
                            <Kpi key={k.titulo} titulo={k.titulo} valor={k.valor} sub={k.sub} tip={k.tip} i={i}
                                onVer={() => abrirLista('otras', k.metrica, k.titulo)} />
                        ))}
                    </div>
                    <section className="panel" aria-label="Cómo suman las agendas">
                        <p className="t-body td-fuerte" style={{ margin: 0 }}>
                            {fuentes.map((f) => `${f.label} ${formatear(f.agendas, 'num')}`).join(' + ')}
                            {` + Otras ${formatear(otras.agendas, 'num')} = ${formatear(suma.reduce((a, b) => a + b, 0), 'num')} agendas`}
                        </p>
                        <p className="t-sm mut" style={{ margin: 'var(--s2) 0 0' }}>
                            {base === 'reunion'
                                ? 'Por fecha de reunión es el total de Closing, Analizar y Revisar (con las descartadas).'
                                : 'Por fecha de alta: personas con agenda creada en el período, sin las repetidas de una reprogramación.'}
                        </p>
                    </section>
                    <OrigenDeOtras otras={otras} desde={rango.desde} hasta={rango.hasta} moneda={datos.moneda} base={base} segmento={segmento || undefined}
                        abrir={(metrica, titulo, origen) => abrirLista('otras', metrica, titulo, origen)} />
                    {registros.panel}
                </div>
            )}
        </>
    );
};

export default OtrasVista;
