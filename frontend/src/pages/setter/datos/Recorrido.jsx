// Tu recorrido: de los que te escribieron hasta las ventas, en una cinta que se angosta etapa por etapa. Cada etapa
// abre su lista. Con algo elegido en Comparar, el contorno punteado es eso; si no, las diferencias son contra el
// período anterior.
import { Ayuda, Cuenta, Delta, fmt, useAncho } from './Piezas';
import { pct } from './calculos';

function pasosDe(m, comision) {
    return [
        { k: 'entrantes', l: 'Entrantes', n: m.entrantes, c: 'var(--md-ent)', lista: 'entrantes',
            pie: `${fmt(m.noLead)} no leads · ${fmt(m.inab)} in-abribles` },
        { k: 'cualificados', l: 'Cualificados', n: m.cualificados, c: 'var(--md-cual)', lista: 'cualificados',
            pie: `${pct(m.cualificados, m.entrantes) ?? '—'}% de los entrantes` },
        { k: 'dolor', l: 'Dolor', n: m.dolor, c: 'var(--md-dolor)', lista: 'dolor',
            pie: `${pct(m.dolor, m.cualificados) ?? '—'}% de los cualificados` },
        { k: 'ofertas', l: 'Ofertas', n: m.ofertas, c: 'var(--md-oferta)', lista: 'ofertas',
            pie: `${pct(m.ofertas, m.dolor) ?? '—'}% de los que llegaron a Dolor` },
        { k: 'links', l: 'Links', n: m.links, c: 'var(--md-link)', lista: 'links',
            pie: `${pct(m.links, m.ofertas) ?? '—'}% de las ofertas` },
        { k: 'agendas', l: 'Agendas', n: m.agendas, c: 'var(--md-ag)', lista: 'agendas',
            pie: `${pct(m.agendas, m.links) ?? '—'}% de los links` },
        { k: 'show', l: 'Show up', n: m.show, c: 'var(--md-show)', lista: 'agendas', filtro: ['asistio', 'venta'],
            pie: `${m.tasas.showUp ?? '—'}% de las que tuvieron resultado` },
        { k: 'ventas', l: 'Ventas', n: m.ventas, c: 'var(--md-venta)', lista: 'agendas', filtro: ['venta'],
            pie: comision ? `$ ${fmt(comision.commission)} de comisión en el mes` : `${pct(m.ventas, m.show) ?? '—'}% de los que se presentaron` },
    ];
}

function Cinta({ pasos, base, comparando }) {
    const [ref, W] = useAncho();
    const H = 150, mid = H / 2, max = Math.max(1, pasos[0].n, ...(comparando && base ? [base.entrantes] : []));
    const col = W / pasos.length;
    const alto = (n) => Math.max(6, Math.sqrt(n / max) * (H - 10));
    return (
        <svg ref={ref} className="md-cinta" viewBox={`0 0 ${W || 1} ${H}`} aria-hidden="true">
            {W > 0 && (
                <>
                    <defs>
                        {pasos.map((p, i) => (
                            <linearGradient key={`g${i}`} id={`md-gc${i}`} x1="0" x2="1">
                                <stop offset="0" stopColor={p.c} stopOpacity=".95" /><stop offset="1" stopColor={p.c} stopOpacity=".7" />
                            </linearGradient>
                        ))}
                        {pasos.slice(0, -1).map((p, i) => (
                            <linearGradient key={`l${i}`} id={`md-gl${i}`} x1="0" x2="1">
                                <stop offset="0" stopColor={p.c} stopOpacity=".45" /><stop offset="1" stopColor={pasos[i + 1].c} stopOpacity=".45" />
                            </linearGradient>
                        ))}
                    </defs>
                    {pasos.map((p, i) => {
                        const h = alto(p.n), x0 = i * col + 14, x1 = (i + 1) * col - 14;
                        const q = pasos[i + 1];
                        const hb = comparando && base ? alto(base[p.k]) : null;
                        return (
                            <g key={p.k}>
                                <rect x={x0} y={mid - h / 2} width={Math.max(0, x1 - x0)} height={h} rx={Math.min(12, h / 2)} fill={`url(#md-gc${i})`}
                                    style={{ transformOrigin: `${x0}px ${mid}px`, animation: `md-crece .8s ${i * 110}ms var(--md-out) backwards` }} />
                                {hb != null && (
                                    <rect x={x0 - 3} y={mid - hb / 2} width={Math.max(0, x1 - x0 + 6)} height={hb} rx={Math.min(13, hb / 2)} fill="none"
                                        stroke="var(--md-cmp)" strokeWidth="1.6" strokeDasharray="4 3" />
                                )}
                                {q && (() => {
                                    const h2 = alto(q.n), xb = (i + 1) * col + 14, cx = (x1 + xb) / 2;
                                    return <path d={`M${x1},${mid - h / 2} C${cx},${mid - h / 2} ${cx},${mid - h2 / 2} ${xb},${mid - h2 / 2} L${xb},${mid + h2 / 2} C${cx},${mid + h2 / 2} ${cx},${mid + h / 2} ${x1},${mid + h / 2}Z`} fill={`url(#md-gl${i})`} />;
                                })()}
                            </g>
                        );
                    })}
                </>
            )}
        </svg>
    );
}

export default function Recorrido({ m, base, comparando, etiqueta, comision, onAbrir }) {
    const pasos = pasosDe(m, comision);
    const final = pct(m.ventas, m.entrantes);
    return (
        <section className="md-card md-heroe" aria-label="Tu recorrido">
            <div className="md-card-cab">
                <div className="md-tit"><h2>Tu recorrido</h2>
                    <Ayuda titulo="Tu recorrido" texto="De los que te escribieron hasta las ventas. Entre etapa y etapa, cuántos pasan. Tocá una etapa para ver quiénes son." />
                </div>
            </div>
            <div className="md-recorrido">
                <Cinta pasos={pasos} base={base} comparando={comparando} />
                {pasos.map((p, i) => {
                    const b = base ? base[p.k] : null;
                    const conv = i ? pct(p.n, pasos[i - 1].n) : null;
                    const convB = i && base && comparando ? pct(b, base[pasos[i - 1].k]) : null;
                    return (
                        <button key={p.k} type="button" className="md-paso" style={{ '--c': p.c }} onClick={() => onAbrir(p.lista, { filtro: p.filtro })}
                            aria-label={`${p.l}: ${p.n}. Ver la lista`}>
                            {i > 0 && (
                                <span className={`md-conv${convB != null ? ' md-conv--cmp' : ''}`}>
                                    {conv == null ? '—' : `${conv}%`}{convB != null && <small>{convB}%</small>}
                                </span>
                            )}
                            <span className="md-rot"><i />{p.l}</span>
                            <span className="md-paso-n num"><Cuenta valor={Math.round(p.n)} /></span>
                            <span className="md-paso-meta">
                                <Delta actual={p.n} base={b} />
                                {b != null && <span className={`md-vs num${comparando ? ' md-vs--cmp' : ''}`} title={`${etiqueta}: ${fmt(b)}`}>vs {fmt(b)}</span>}
                            </span>
                            <span className="md-paso-espacio" />
                            <span className="md-paso-pie"><span>{p.pie}</span><span className="md-paso-ver">Ver ›</span></span>
                        </button>
                    );
                })}
            </div>
            <div className="md-heroe-pie">
                {comparando ? (
                    <span className="md-ley">
                        <span><i style={{ background: 'linear-gradient(90deg,var(--md-ent),var(--md-venta))' }} />Vos</span>
                        <span><i className="md-ley-cmp" />{etiqueta}</span>
                    </span>
                ) : <span>{base ? `Cada número se compara con ${etiqueta}.` : ''}</span>}
                <span>De punta a punta: <b>{fmt(m.entrantes)} → {fmt(m.ventas)} {m.ventas === 1 ? 'venta' : 'ventas'}{final != null ? ` · ${final}%` : ''}</b></span>
            </div>
        </section>
    );
}
