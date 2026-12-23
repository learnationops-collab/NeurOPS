// Los repartos: tus entrantes, después de la agenda (con la comisión), los seguimientos por etapa y por canal.
// Cada fila abre su lista ya filtrada.
import { Dona, Tarjeta, fmt } from './Piezas';
import { grupoDe, medidas, pct, porGrupo } from './calculos';

export function Entrantes({ ag, canal, m, base, comparando, etiqueta, onAbrir }) {
    const g = porGrupo(ag, 'entrantes', canal);
    const gb = base?.grupos?.entrantes || {};
    const partes = ['cual', 'sin', 'nolead', 'inab'].map((k) => ({ ...grupoDe('entrantes', k), n: g[k] || 0 }));
    return (
        <Tarjeta titulo="Tus entrantes" ayuda="Cómo quedaron los que te escribieron en el período."
            extra={<span className="md-rot num">{fmt(m.entrantes)} entrantes</span>}>
            <div className="md-stack">
                {partes.filter((p) => p.n).map((p, i) => <i key={p.k} style={{ flex: p.n, background: p.c, animationDelay: `${i * 80}ms` }} title={`${p.l}: ${p.n}`} />)}
            </div>
            <div className="md-items">
                {partes.map((p) => (
                    <button key={p.k} type="button" className="md-item" onClick={() => onAbrir('entrantes', { filtro: [p.k] })}>
                        <i style={{ background: p.c }} />
                        <span>{p.l}{comparando && base && <em> · {etiqueta} {fmt(gb[p.k] || 0)} ({pct(gb[p.k] || 0, base.entrantes) ?? '—'}%)</em>}</span>
                        <b className="num">{fmt(p.n)}</b><small className="num">{pct(p.n, m.entrantes) ?? '—'}%</small>
                    </button>
                ))}
            </div>
        </Tarjeta>
    );
}

const ORDEN_DESPUES = ['venta', 'asistio', 'no_show', 'reagendo', 'cancelo', 'descalificada', 'sin_reporte', 'por_venir', 'otro'];

export function Despues({ ag, canal, m, comision, onAbrir }) {
    const g = porGrupo(ag, 'agendas', canal);
    const partes = ORDEN_DESPUES.filter((k) => g[k]).map((k) => ({ ...grupoDe('agendas', k), n: g[k] }));
    const dadas = m.agendas - (g.por_venir || 0);
    return (
        <Tarjeta titulo="Después de la agenda" ayuda="En qué terminaron las agendas que generaste en el período."
            extra={<span className="md-rot num">{fmt(dadas)} de {fmt(m.agendas)} ya se dieron</span>}>
            {partes.length ? (
                <div className="md-despues">
                    <Dona partes={partes} centro={m.tasas.showUp == null ? '—' : `${m.tasas.showUp}%`} sub="SHOW UP" size={132} />
                    <div className="md-items">
                        {partes.map((p) => (
                            <button key={p.k} type="button" className="md-item" onClick={() => onAbrir('agendas', { filtro: [p.k] })}>
                                <i style={{ background: p.c }} /><span>{p.l}</span><b className="num">{fmt(p.n)}</b><small>›</small>
                            </button>
                        ))}
                    </div>
                </div>
            ) : <p className="md-vacio">Sin agendas en el período.</p>}
            {comision && (
                <div className="md-comision">
                    <div><small>Comisión del mes</small><b className="num">$ {fmt(comision.commission)}</b></div>
                    <div style={{ textAlign: 'right' }}>
                        <small>{comision.rate != null ? `${Math.round(comision.rate * 100)}% de ` : ''}$ {fmt(comision.cash_neto)} netos</small>
                        <small>{fmt(m.ventas)} {m.ventas === 1 ? 'venta' : 'ventas'} · {pct(m.ventas, m.show) ?? '—'}% de los que se presentaron</small>
                    </div>
                </div>
            )}
        </Tarjeta>
    );
}

export function Seguimientos({ m, base, comparando, etiqueta, onAbrir }) {
    const tope = Math.max(1, ...m.porEtapa.map((e) => e.n), ...(comparando && base ? base.porEtapa.map((e) => e.n) : []));
    return (
        <Tarjeta titulo="Seguimientos" ayuda="Los que hiciste en cada etapa; en verde, la parte que respondió."
            extra={<span className="md-rot num">{fmt(m.seg)} · {m.tasas.seguimientos ?? '—'}% resp.</span>}>
            <div className="md-fu">
                {m.porEtapa.map((e, i) => {
                    const b = comparando && base ? base.porEtapa[i] : null;
                    return (
                        <button key={e.k} type="button" className="md-fu-col" onClick={() => onAbrir('seguimientos', { filtro: [`${e.k}:resp`, `${e.k}:sin`] })}
                            aria-label={`${e.l}: ${e.n} seguimientos, ${pct(e.resp, e.n) ?? '—'}% respondió`}>
                            <b className="num">{fmt(e.n)}{b && <small className="md-fu-cmp"> vs {fmt(b.n)}</small>}</b>
                            <span className="md-fu-pista">
                                <i style={{ height: `${(e.n / tope) * 100}%`, animationDelay: `${i * 80}ms` }}>
                                    <em style={{ height: `${pct(e.resp, e.n) || 0}%` }} />
                                </i>
                                {b && <span className="md-fu-marca" style={{ bottom: `${(b.n / tope) * 100}%` }} title={`${etiqueta}: ${Math.round(b.n)}`} />}
                            </span>
                            <small>{e.l}</small>
                            <span className="md-fu-r num">{pct(e.resp, e.n) ?? '—'}% resp.</span>
                        </button>
                    );
                })}
            </div>
        </Tarjeta>
    );
}

export function PorCanal({ ag }) {
    const a = medidas(ag, 'anuncios'), i = medidas(ag, 'inbound'), t = medidas(ag, null);
    const filas = [
        { n: 'Anuncios', c: 'var(--md-info)', t: `${a.tasas.cualificacion ?? '—'}% cualif.`,
            b: [['Entrantes', a.entrantes], ['Cualificados', a.cualificados], ['Agendas', a.agendas]] },
        { n: 'Inbound', c: 'var(--md-inb)', t: `${i.tasas.cualificacion ?? '—'}% cualif.`,
            b: [['Entrantes', i.entrantes], ['Cualificados', i.cualificados], ['Agendas', i.agendas]] },
        { n: 'Bienvenidas', c: 'var(--md-bnv)', t: `${t.tasas.bienvenidas ?? '—'}% resp.`,
            b: [['Hechas', t.bnv], ['Respondidas', t.bnvResp]] },
    ];
    const tope = Math.max(1, ...filas.flatMap((f) => f.b.map(([, v]) => v)));
    return (
        <Tarjeta titulo="Por canal" ayuda="Anuncios e inbound sobre sus entrantes; las bienvenidas, sobre las hechas. Las agendas sin conversación en tu Inbox no tienen canal.">
            <div className="md-canales">
                {filas.map((f) => (
                    <div key={f.n} className="md-canal" style={{ '--c': f.c }}>
                        <div><div className="md-canal-nom"><i />{f.n}</div><small>{f.t}</small></div>
                        <div className="md-barras">
                            {f.b.map(([l, v], k) => (
                                <div key={l} className="md-bar">
                                    <span>{l}</span>
                                    <span className="md-bar-p"><i style={{ width: `${(v / tope) * 100}%`, animationDelay: `${k * 80}ms` }} /></span>
                                    <b className="num">{fmt(v)}</b>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </Tarjeta>
    );
}
