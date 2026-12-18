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
 * orgánico. Lo que necesita muchas métricas (abandono por transición, ritmo de publicación) llega con más captura.
 */
export default function DashboardStories({ rango, version, cambiar }) {
    const { datos, error } = usePeriodoStories(rango, version);
    if (error && !datos) return <ErrorDeCarga titulo="No se pudieron cargar las stories" />;
    if (!datos) {
        return (
            <div className="vista mk-vista">
                <EsqueletoKpis titulos={['Respuestas por día', 'Stories por día', 'Entrantes orgánicos', 'Mejor keyword']} />
                <Skeleton label="Cargando el tablero…"><SkeletonPanel className="panel" rows={6} rowHeight={40} /></Skeleton>
            </div>
        );
    }
    const { dias, keywords, organico } = datos;
    if (!dias.length) return <div className="vista mk-vista"><EmptyState title="Sin stories en el período">Elegí otro período en el Filtro.</EmptyState></div>;
    const lider = keywords[0];
    const kpis = [
        { titulo: 'Respuestas por día', valor: promedio(dias.map((d) => d.respuestas)).toFixed(1), sub: `${dias.length} días con stories` },
        { titulo: 'Stories por día', valor: promedio(dias.map((d) => d.stories)).toFixed(1), sub: `${dias.reduce((a, d) => a + d.stories, 0)} en el período` },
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
                <Organico organico={organico} />
                <PorObjetivo dias={dias} />
            </div>
        </div>
    );
}
