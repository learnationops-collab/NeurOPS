import { Chip } from '../../../../components/standard';
import { PanelCab } from '../../../comercial/components/Shared';
import { horaAR, pct, urlImagen } from './storiesApi';

const NAV = [
    { k: 'tap_forward', label: 'adelante', color: 'var(--info)' },
    { k: 'tap_exit', label: 'salió', color: 'var(--danger)' },
    { k: 'swipe_forward', label: 'deslizó', color: 'var(--warning)' },
    { k: 'tap_back', label: 'atrás', color: 'var(--idle)' },
];

function Navegacion({ m }) {
    const total = NAV.reduce((a, n) => a + (m[n.k] || 0), 0);
    if (!total) return null;
    return (
        <>
            <div className="sto-nav" aria-hidden="true">
                {NAV.map((n) => <i key={n.k} style={{ width: `${((m[n.k] || 0) / total) * 100}%`, background: n.color }} />)}
            </div>
            <div className="sto-navt">{NAV.map((n) => <span key={n.k}>{m[n.k] || 0} {n.label}</span>)}</div>
        </>
    );
}

function Story({ s, n, max, bloque }) {
    const m = s.metricas || {};
    const kw = s.palabras.filter((p) => p.respuestas >= 1 && p.clave !== '(sin texto)');
    const caliente = s.respuestas > 0;
    return (
        <div className={`sto-st${caliente ? ' sto-st--k' : ''}`}>
            {s.imagen ? (
                <a className="sto-thumb" href={s.permalink || urlImagen(s.id)} target="_blank" rel="noreferrer" aria-label={`Ver la story ${n}`}>
                    <img src={urlImagen(s.id)} alt="" loading="lazy" />
                    <span>S{n}<small>{horaAR(s.momento)}</small></span>
                </a>
            ) : (
                <div className="sto-thumb sto-thumb--vacia"><span>S{n}<small>{s.metricas ? horaAR(s.momento) : 'sin captura'}</small></span></div>
            )}
            <div className="sto-st-main">
                <div className="sto-trk">
                    <div className="sto-bar" style={{ width: `${m.views ? (m.views / max) * 100 : 0}%` }} />
                    {caliente && (
                        <span className="sto-tag" data-tip={`Respuestas|${s.respuestas} en el Inbox${s.meta_respuestas != null ? ` · Meta: ${s.meta_respuestas}` : ''}`}>
                            {kw.slice(0, 2).map((p) => <span key={p.clave} className={`sto-kw${p.campana ? '' : ' sto-kw--sin'}`}>{p.clave}</span>)}
                            {s.respuestas} resp.{m.views ? ` · ${pct(s.respuestas, m.views)}` : ''}
                        </span>
                    )}
                </div>
                {s.metricas ? <Navegacion m={m} /> : <p className="sto-nota">Sin métricas: Work no la llegó a leer (story de antes de la captura o borrada). Se conoce por sus respuestas.</p>}
                {bloque?.texto && <p className="sto-bloque" data-tip={bloque.se_ve ? `Se ve|${bloque.se_ve}` : undefined}>{bloque.texto}</p>}
            </div>
            <div className="sto-val">{m.views ?? '—'}<small>{m.reach ? `${m.reach} personas` : ''}</small></div>
        </div>
    );
}

/** La secuencia del día: vistas por story, lo que se pierde entre una y otra, qué hizo la gente y el texto de LM. */
export default function RecorridoStories({ stories, pieza }) {
    const conVistas = stories.filter((s) => s.metricas?.views);
    const max = Math.max(1, ...conVistas.map((s) => s.metricas.views));
    // La caída de cada story contra la anterior con vistas.
    const caidas = {};
    let mayor = null;
    conVistas.forEach((s, i) => {
        if (!i) return;
        const caida = 1 - s.metricas.views / conVistas[i - 1].metricas.views;
        caidas[s.id] = caida;
        if (!mayor || caida > mayor.caida) mayor = { caida, id: s.id };
    });
    // El bloque de LM que va con cada story: por orden, entre las capturadas.
    const bloques = pieza?.bloques || [];
    return (
        <section className="panel">
            <PanelCab titulo="Recorrido de la secuencia" tip="Vistas de cada story y cuánto se pierde de una a la siguiente. Abajo, qué hizo la gente: pasó adelante, salió, deslizó a la cuenta siguiente o volvió atrás. Con una pieza de LM, el texto de cada story.">
                {pieza && <Chip subtle>{pieza.nombre}</Chip>}
            </PanelCab>
            <div className="sto-rec">
                {stories.map((s, i) => {
                    const caida = s.id ? caidas[s.id] ?? null : null;
                    const orden = conVistas.indexOf(s);
                    return (
                        <div key={s.id || s.momento}>
                            {caida != null && (
                                <div className="sto-perd"><span className={mayor?.id === s.id ? 'sto-perd--max' : undefined}>▼ {pct(caida, 1)}</span><hr /></div>
                            )}
                            <Story s={s} n={i + 1} max={max} bloque={orden >= 0 ? bloques[orden] : null} />
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
