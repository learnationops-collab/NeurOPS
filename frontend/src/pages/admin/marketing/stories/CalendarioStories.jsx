import { useMemo } from 'react';
import toast from 'react-hot-toast';
import { Chip, EmptyState, Skeleton, SkeletonPanel } from '../../../../components/standard';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { PanelCab } from '../../../comercial/components/Shared';
import { Kpi } from '../anuncios/TablaAnuncios';
import { ErrorDeCarga, EsqueletoKpis } from '../esqueletos';
import { mensajeDeError } from '../anuncios/marketingApi';
import { hoyAR, pedirPeriodo } from './storiesApi';
import KeywordsPeriodo from './KeywordsPeriodo';
import './stories.css';

const SEMANA = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];

/** Las semanas (lunes a domingo) que cubren [desde, hasta], con cada día como 'AAAA-MM-DD' o null fuera del rango. */
function semanas(desde, hasta) {
    const ini = new Date(`${desde}T12:00:00Z`);
    ini.setUTCDate(ini.getUTCDate() - ((ini.getUTCDay() + 6) % 7));
    const fin = new Date(`${hasta}T12:00:00Z`);
    const celdas = [];
    for (const d = ini; d <= fin || celdas.length % 7; d.setUTCDate(d.getUTCDate() + 1)) {
        const f = d.toISOString().slice(0, 10);
        celdas.push(f >= desde && f <= hasta ? f : null);
    }
    return celdas;
}

export const usePeriodoStories = (rango, version) => useDatosCacheados(`mk:stories:${rango.desde}:${rango.hasta}`,
    (signal) => pedirPeriodo(rango.desde, rango.hasta, { signal }),
    { version, onError: (e) => toast.error(mensajeDeError(e, 'No se pudieron cargar las stories.')) });

function Dia({ fecha, dia, max, hoy, onAbrir }) {
    if (!fecha) return <div className="sto-dia sto-dia--fuera" aria-hidden="true" />;
    const n = Number(fecha.slice(8));
    if (!dia) return <div className="sto-dia sto-dia--vacio"><span className="sto-dia-n">{n}</span></div>;
    const llenado = Math.max(8, Math.sqrt(dia.respuestas / max) * 100);
    const tip = `${n}/${fecha.slice(5, 7)}|${dia.stories} stories · ${dia.respuestas} respuestas${dia.con_metricas ? ` · ${dia.vistas ?? 0} vistas` : ' · sin métricas de Meta'}${dia.pieza ? ` · pieza ${dia.pieza.nombre}` : ''}`;
    return (
        <button type="button" className={`sto-dia${fecha === hoy ? ' sto-dia--hoy' : ''}`} style={{ '--f': llenado }}
            data-tip={tip} onClick={() => onAbrir(fecha)}>
            <span className="sto-dia-fill" aria-hidden="true" />
            <span className="sto-dia-n">{n}{dia.con_metricas > 0 && <i className="sto-dia-meta" aria-label="con métricas" />}</span>
            <span className="sto-dia-kws">
                {dia.keywords.slice(0, 2).map((k) => (
                    <span key={k.clave} className={`sto-kw${dia.objetivo === 'conversacion' ? ' sto-kw--o' : ''}${k.campana ? '' : ' sto-kw--sin'}`}>{k.clave}</span>
                ))}
                {dia.keywords.length > 2 && <small>+{dia.keywords.length - 2}</small>}
            </span>
            <span className="sto-dia-r">{dia.respuestas}<small>resp.</small></span>
        </button>
    );
}

/**
 * Marketing › Stories › Calendar (ADR-W608): cada día del período se llena por las respuestas a sus stories, con sus
 * keywords (las que no tienen campaña en el Inbox, punteadas). Un día abre su vista Day.
 */
export default function CalendarioStories({ rango, version, cambiar }) {
    const { datos, error, cargando } = usePeriodoStories(rango, version);
    const porFecha = useMemo(() => Object.fromEntries((datos?.dias || []).map((d) => [d.fecha, d])), [datos]);
    const celdas = useMemo(() => semanas(rango.desde, rango.hasta), [rango.desde, rango.hasta]);
    const abrir = (fecha) => cambiar({ s: 'stories', v: 'dia', fecha });

    if (error && !datos) return <ErrorDeCarga titulo="No se pudieron cargar las stories" />;
    if (!datos) {
        return (
            <div className="vista mk-vista">
                <EsqueletoKpis titulos={['Respuestas', 'Días con stories', 'Mejor día', 'Keyword líder']} />
                <Skeleton label="Cargando el calendario…"><SkeletonPanel className="panel" rows={5} rowHeight={84} /></Skeleton>
            </div>
        );
    }
    const dias = datos.dias;
    const total = dias.reduce((a, d) => a + d.respuestas, 0);
    const max = Math.max(1, ...dias.map((d) => d.respuestas));
    const mejor = [...dias].sort((a, b) => b.respuestas - a.respuestas)[0];
    const lider = datos.keywords[0];
    const kpis = [
        { titulo: 'Respuestas', valor: total, sub: 'a stories, contadas en el Inbox', tip: 'Una por persona y story. Cuentan para el día de la story, aunque lleguen al día siguiente.' },
        { titulo: 'Días con stories', valor: dias.length, sub: `${dias.filter((d) => d.con_metricas).length} con métricas de Meta`, tip: 'Las métricas se capturan desde el 18/12/2026: Instagram borra la story a las 24 h.' },
        { titulo: 'Mejor día', valor: mejor ? `${mejor.fecha.slice(8)}/${mejor.fecha.slice(5, 7)}` : '—', sub: mejor ? `${mejor.respuestas} respuestas · ${mejor.keywords[0]?.clave || ''}` : null },
        { titulo: 'Keyword líder', valor: lider?.clave || '—', sub: lider ? `${lider.respuestas} respuestas` : null },
    ];

    return (
        <div className={`vista mk-vista${cargando ? ' mk-recargando' : ''}`}>
            <div className="pareja mk-kpis" style={{ '--min': '200px', '--g': 'var(--s4)' }}>
                {kpis.map((k, i) => <Kpi key={k.titulo} {...k} i={i} />)}
            </div>
            <div className="sto-cal-par">
                <section className="panel">
                    <PanelCab titulo="Calendario" tip="Cada día se llena por las respuestas a sus stories. El punto verde: tiene métricas de Meta. Keyword punteada: no tiene campaña en el Inbox.">
                        <span className="sto-leyenda"><Chip color="var(--success)" subtle>con métricas</Chip><Chip color="var(--warning)" subtle>sin campaña</Chip></span>
                    </PanelCab>
                    {dias.length === 0 ? (
                        <EmptyState title="Sin stories en el período">Elegí otro período en el Filtro.</EmptyState>
                    ) : (
                        <div className="sto-cal">
                            {SEMANA.map((d) => <span key={d} className="sto-cal-dw">{d}</span>)}
                            {celdas.map((f, i) => <Dia key={f || `x${i}`} fecha={f} dia={f && porFecha[f]} max={max} hoy={hoyAR()} onAbrir={abrir} />)}
                        </div>
                    )}
                </section>
                <KeywordsPeriodo keywords={datos.keywords} />
            </div>
        </div>
    );
}
