import { Bars, EmptyState, Skeleton, SkeletonPanel } from '../../../../components/standard';
import { PanelCab } from '../../../comercial/components/Shared';
import { Kpi } from '../anuncios/TablaAnuncios';
import { ErrorDeCarga, EsqueletoKpis } from '../esqueletos';
import { usePeriodoStories } from './CalendarioStories';
import { pct } from './storiesApi';
import './stories.css';

const ROTULO = { lead_magnet: 'Lead magnet', conversacion: 'Conversación' };
const promedio = (xs) => (xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : 0);

/** Respuestas promedio por día de cada objetivo cargado en la ficha. */
function PorObjetivo({ dias }) {
    const grupos = Object.keys(ROTULO).map((k) => ({ k, dias: dias.filter((d) => d.objetivo === k) })).filter((g) => g.dias.length);
    return (
        <section className="panel">
            <PanelCab titulo="Por objetivo" tip="Respuestas promedio por día, según el objetivo cargado en la ficha del día." />
            {grupos.length < 2 ? (
                <p className="sto-nota">Aparece cuando haya días con los dos objetivos cargados en su ficha (vista Day).</p>
            ) : (
                <Bars variant="rows" label="Respuestas por día según el objetivo" items={grupos.map((g) => {
                    const v = promedio(g.dias.map((d) => d.respuestas));
                    return { key: g.k, value: v, label: ROTULO[g.k], display: v.toFixed(1), detail: `${g.dias.length} días`,
                        color: g.k === 'lead_magnet' ? 'var(--ln-brand, #FF3FA4)' : 'var(--info)' };
                })} />
            )}
        </section>
    );
}

/** Respuestas sobre vistas de la story que pidió cada keyword. Solo las keywords con stories capturadas. */
function Conversion({ keywords }) {
    const medidas = keywords.filter((k) => k.tasa != null).slice(0, 10);
    return (
        <section className="panel">
            <PanelCab titulo="Conversión por keyword" tip="Respuestas con esa palabra sobre las vistas de la story que la pidió, sumando los días del período. Solo cuenta stories que Work capturó (desde el 18/12)." />
            {medidas.length ? (
                <Bars variant="rows" label="Conversión por keyword" items={medidas.map((k) => ({
                    key: k.clave, value: k.tasa, label: k.clave, display: pct(k.tasa, 1),
                    detail: `${k.respuestas} de ${k.vistas.toLocaleString('es')} vistas`,
                    color: k.campana ? 'var(--ln-brand, #FF3FA4)' : 'var(--warning)',
                }))} />
            ) : <p className="sto-nota">Aparece cuando haya keywords en stories capturadas.</p>}
        </section>
    );
}

/** Qué parte de los que vieron la primera story del día llegó a la última. */
function Retencion({ dias, cambiar }) {
    const medidos = dias.filter((d) => d.retencion != null);
    return (
        <section className="panel">
            <PanelCab titulo="Llegan al final" tip="Vistas de la última story del día sobre las de la primera. Lo que falta es el abandono de la secuencia. Tocá un día para ver dónde se cae." />
            {medidos.length ? (
                <Bars variant="rows" label="Retención de la secuencia por día" onSelect={(fecha) => cambiar({ s: 'stories', v: 'dia', fecha })}
                    items={medidos.map((d) => ({
                        key: d.fecha, value: d.retencion, label: `${d.fecha.slice(8)}/${d.fecha.slice(5, 7)}`, display: pct(d.retencion, 1),
                        detail: `${d.con_metricas} stories · ${d.vistas_story.toLocaleString('es')} vistas por story`, color: 'var(--info)',
                    }))} />
            ) : <p className="sto-nota">Aparece con días de 2 stories capturadas o más.</p>}
        </section>
    );
}

/** Las entradas de las campañas orgánicas del Inbox: lo que ADR-W464 sacó de Setting. */
function Organico({ organico }) {
    return (
        <section className="panel">
            <PanelCab titulo="Embudo orgánico" tip="Entradas de las campañas del Inbox de tipo orgánico (sin la por defecto). No cuentan en Setting (ADR-W464). Calificados: los que el flujo calificó; los flujos de historia hoy no preguntan." />
            <div className="sto-org">
                <div><span className="t-eyebrow">Entrantes</span><b>{organico.entrantes}</b></div>
                <div><span className="t-eyebrow">Calificados</span><b>{organico.calificados}</b><small>{pct(organico.calificados, organico.entrantes)}</small></div>
            </div>
            {organico.campanas.length > 0 && (
                <Bars variant="rows" label="Entrantes por campaña orgánica" items={organico.campanas.map((c) => ({
                    key: String(c.id), value: c.entrantes, label: c.nombre.replace(/^Orgánico · /, ''), display: String(c.entrantes),
                    detail: c.calificados ? `${c.calificados} calificados` : null, color: 'var(--ln-brand, #FF3FA4)',
                }))} />
            )}
        </section>
    );
}

/**
 * Marketing › Stories › Dashboard (ADR-W608): el período entero. Respuestas día contra día, por objetivo y el embudo
 * orgánico; vistas por story, retención de la secuencia y conversión por keyword (t4 de Ventas). El ritmo de publicación
 * llega con más captura.
 */
export default function DashboardStories({ rango, version, cambiar }) {
    const { datos, error } = usePeriodoStories(rango, version);
    if (error && !datos) return <ErrorDeCarga titulo="No se pudieron cargar las stories" />;
    if (!datos) {
        return (
            <div className="vista mk-vista">
                <EsqueletoKpis titulos={['Vistas por story', 'Llegan al final', 'Respuestas por día', 'Entrantes orgánicos', 'Mejor keyword']} />
                <Skeleton label="Cargando el tablero…"><SkeletonPanel className="panel" rows={6} rowHeight={40} /></Skeleton>
            </div>
        );
    }
    const { dias, keywords, organico } = datos;
    if (!dias.length) return <div className="vista mk-vista"><EmptyState title="Sin stories en el período">Elegí otro período en el Filtro.</EmptyState></div>;
    const lider = keywords[0];
    const medidos = dias.filter((d) => d.vistas_story);
    const retenidos = dias.filter((d) => d.retencion != null);
    const kpis = [
        { titulo: 'Vistas por story', valor: medidos.length ? Math.round(promedio(medidos.map((d) => d.vistas_story))).toLocaleString('es') : '—',
            sub: medidos.length ? `${medidos.length} ${medidos.length === 1 ? 'día capturado' : 'días capturados'}` : 'Sin stories capturadas', tip: 'Promedio de vistas de cada story, en los días que Work capturó.' },
        { titulo: 'Llegan al final', valor: retenidos.length ? pct(promedio(retenidos.map((d) => d.retencion)), 1) : '—',
            sub: retenidos.length ? 'de la primera a la última story' : null, tip: 'Promedio por día: vistas de la última story sobre las de la primera.' },
        { titulo: 'Respuestas por día', valor: promedio(dias.map((d) => d.respuestas)).toFixed(1), sub: `${dias.length} días · ${promedio(dias.map((d) => d.stories)).toFixed(1)} stories por día` },
        { titulo: 'Entrantes orgánicos', valor: organico.entrantes, sub: `${organico.calificados} calificados`, tip: 'Entradas de las campañas orgánicas del Inbox.' },
        { titulo: 'Mejor keyword', valor: lider?.clave || '—', sub: lider ? `${lider.respuestas} respuestas en ${lider.dias} ${lider.dias === 1 ? 'día' : 'días'}` : null },
    ];
    const max = Math.max(1, ...dias.map((d) => d.respuestas));
    return (
        <div className="vista mk-vista">
            <div className="pareja mk-kpis" style={{ '--min': '200px', '--g': 'var(--s4)' }}>
                {kpis.map((k, i) => <Kpi key={k.titulo} {...k} i={i} />)}
            </div>
            <section className="panel">
                <PanelCab titulo="Día contra día" tip="Respuestas a las stories de cada día. Magenta: lead magnet; azul: conversación; gris: sin objetivo cargado. Tocá un día para abrirlo." />
                <Bars label="Respuestas por día" onSelect={(fecha) => cambiar({ s: 'stories', v: 'dia', fecha })} items={dias.map((d) => ({
                    key: d.fecha, value: d.respuestas, label: d.fecha.slice(8), display: String(d.respuestas),
                    tip: `${d.fecha.slice(8)}/${d.fecha.slice(5, 7)}|${d.keywords.map((k) => k.clave).join(', ') || 'sin keyword'}`,
                    color: d.objetivo === 'conversacion' ? 'var(--info)' : d.objetivo === 'lead_magnet' ? 'var(--ln-brand, #FF3FA4)' : 'var(--idle)',
                    title: `Abrir el ${d.fecha.slice(8)}/${d.fecha.slice(5, 7)}`,
                }))} scale="linear" style={{ '--ui-bars-h': `${Math.min(220, 60 + max)}px` }} />
            </section>
            <div className="sto-cal-par">
                <Conversion keywords={keywords} />
                <Retencion dias={dias} cambiar={cambiar} />
            </div>
            <div className="sto-cal-par">
                <Organico organico={organico} />
                <PorObjetivo dias={dias} />
            </div>
        </div>
    );
}
