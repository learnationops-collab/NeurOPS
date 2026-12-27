// Estadísticas del protocolo: contacto, respuesta, cierre (entró al grupo o aceptó pagar) y cash; el embudo con lo que se pierde en cada paso, en qué
// intento responden, por qué se apagan, la actividad por día y lo que hizo cada persona. Los títulos dicen qué se mide;
// la lectura está en la lamparita.
import { useMemo } from 'react';
import { Lightbulb } from 'lucide-react';
import { EmptyState, Kpi, Panel, Segmented, BRAND_AURA } from '../../components/standard';
import { calcular } from './cuentas';
import { PROTOCOLOS, dinero, fechaCorta, pct } from './modelo';

const PERIODOS = [{ value: 7, label: '7 días' }, { value: 30, label: '30 días' }, { value: 90, label: '90 días' }, { value: 0, label: 'Todo' }];
const SERIES = [['contactos', 'Contactos', 'var(--pt-seguimiento)'], ['respuestas', 'Respuestas', 'var(--pt-propuesta)'], ['cierres', null, 'var(--pt-grupo)']];
// Cómo se llama llegar al final en cada protocolo.
const CIERRE = { cash: { uno: 'Grupo', varios: 'En el grupo', embudo: 'Entraron al grupo' }, cuotas: { uno: 'Aceptó', varios: 'Aceptaron', embudo: 'Aceptaron' } };

function Grafico({ titulo, idea, className = '', children }) {
    return (
        <Panel className={'pt-g ' + className}>
            <header className="pt-g-cab">
                <h3>{titulo}</h3>
                {idea && <span className="pt-g-idea" tabIndex={0} role="note" aria-label={idea} data-tip={`Lectura|${idea}`}><Lightbulb size={14} aria-hidden="true" /></span>}
            </header>
            {children}
        </Panel>
    );
}
const Nada = ({ children }) => <p className="pt-g-nada">{children}</p>;

/** Cada paso con su barra; el conector se afina con lo que se pierde y la ficha roja dice cuántos. */
function Embudo({ pasos }) {
    const base = pasos[0].v;
    if (!base) return <Nada>Todavía no hay nadie en la lista.</Nada>;
    return (
        <ol className="pt-emb">
            {pasos.map((p, i) => {
                const antes = i ? pasos[i - 1].v : p.v, cae = antes - p.v, w = (p.v / base) * 100, wAntes = (antes / base) * 100;
                return (
                    <li key={p.k} style={{ '--i': i / (pasos.length - 1), '--d': i * 70 + 'ms' }}>
                        <span className="pt-emb-n">{p.k}</span>
                        <span className="pt-emb-pista">
                            {i > 0 && <i className="pt-emb-con" aria-hidden="true" style={{ clipPath: `polygon(0 0, ${wAntes}% 0, ${w}% 100%, 0 100%)` }} />}
                            <i className="pt-emb-b" style={{ width: `max(${w}%, 3px)` }} />
                        </span>
                        <b className="num">{p.v}</b>
                        <span className="pt-emb-pct num">{i ? pct(p.v, antes) : ''}</span>
                        <span className="pt-emb-cae num">{cae > 0 ? `−${cae}` : ''}</span>
                    </li>
                );
            })}
        </ol>
    );
}

function Intentos({ filas }) {
    if (!filas[0].llegaron) return <Nada>Sin contactos en este período.</Nada>;
    const tasas = filas.map((f) => (f.llegaron ? f.respondieron / f.llegaron : 0)), max = Math.max(0.01, ...tasas);
    return (
        <div className="pt-cols" role="img" aria-label={'Respuesta por intento: ' + filas.map((f, i) => `${f.k} ${Math.round(tasas[i] * 100)}%`).join(', ')}>
            {filas.map((f, i) => (
                <span key={f.n} className="pt-col" data-tip={`${f.k} intento|Respondieron ${f.respondieron} de ${f.llegaron}`}>
                    <b className="num">{f.llegaron ? Math.round(tasas[i] * 100) + '%' : '–'}</b>
                    <span className="pt-col-b"><i style={{ height: (tasas[i] / max) * 100 + '%', '--d': i * 60 + 'ms' }} /></span>
                    <em>{f.k}</em>
                </span>
            ))}
        </div>
    );
}

function Barras({ items }) {
    const max = Math.max(1, ...items.map((x) => x.v));
    return (
        <ul className="pt-bars">
            {items.map((x, i) => (
                <li key={x.k}><span className="trunc">{x.k}</span><span className="pt-bars-b"><i style={{ width: (x.v / max) * 100 + '%', '--d': i * 50 + 'ms' }} /></span><b className="num">{x.v}</b></li>
            ))}
        </ul>
    );
}

function Actividad({ dias, cierre }) {
    const max = Math.max(1, ...dias.map((d) => d.contactos + d.respuestas + d.cierres));
    const marcas = new Set([0, Math.floor((dias.length - 1) / 2), dias.length - 1]);
    return (
        <>
            <div className="pt-act" style={{ '--n': dias.length }}>
                {dias.map((d, i) => {
                    const t = d.contactos + d.respuestas + d.cierres;
                    return (
                        <span key={d.dia} className="pt-act-d" data-tip={`${fechaCorta(d.dia + 'T12:00:00')}|${d.contactos} contactos · ${d.respuestas} respuestas · ${d.cierres} ${cierre.toLowerCase()}`}>
                            <span className="pt-act-pila" style={{ height: (t / max) * 100 + '%', '--d': i * 14 + 'ms' }}>
                                {SERIES.map(([k, , c]) => (d[k] ? <i key={k} style={{ flexGrow: d[k], background: c }} /> : null))}
                            </span>
                            <em className="num">{marcas.has(i) ? fechaCorta(d.dia + 'T12:00:00') : ''}</em>
                        </span>
                    );
                })}
            </div>
            <div className="pt-leyenda">{SERIES.map(([k, n, c]) => <span key={k}><i style={{ background: c }} />{n || cierre}</span>)}</div>
        </>
    );
}

export default function Stats({ protocolo, datos, periodo, onPeriodo }) {
    const s = useMemo(() => calcular(datos.casos, periodo, { personas: datos.personas, motivos: datos.motivos, cierre: CIERRE[protocolo].embudo }), [datos, periodo, protocolo]);
    const def = PROTOCOLOS[protocolo], fin = CIERRE[protocolo];
    const mejor = s.intentos.reduce((a, f) => (f.llegaron && f.respondieron / f.llegaron > (a.llegaron ? a.respondieron / a.llegaron : -1) ? f : a), s.intentos[0]);
    const fuga = s.embudo.slice(1).reduce((a, p, i) => (s.embudo[i].v - p.v > a.cae ? { k: p.k, cae: s.embudo[i].v - p.v } : a), { k: '', cae: 0 });

    return (
        <div className="pt-stats">
            <div className="pt-stats-barra">
                <Segmented size="sm" radio label="Período" value={periodo} onChange={onPeriodo} options={PERIODOS} />
            </div>
            {!datos.casos.length ? (
                <EmptyState aura={BRAND_AURA} title="Sin datos todavía">Cuando haya {def.quienes}, acá se ven los números.</EmptyState>
            ) : (
                <>
                    <div className="pt-kpis">
                        <Kpi label="Contacto" value={pct(s.contactados, s.total)}>{s.contactados} de {s.total}</Kpi>
                        <Kpi label="Respuesta" value={pct(s.respondieron, s.contactados)}>{s.respondieron} de {s.contactados} contactados</Kpi>
                        <Kpi label={fin.uno} value={pct(s.aceptaron, s.contactados)}>{s.aceptaron} de {s.contactados} · {pct(s.aceptaron, s.respondieron)} de los que responden</Kpi>
                        <Kpi label={def.dinero} value={dinero(s.cash)} aura={BRAND_AURA}>
                            {protocolo === 'cuotas' ? `${dinero(s.vencido)} siguen vencidos` : s.pagaron ? `${s.pagaron} pagaron · ${dinero(s.ticket)} cada uno` : 'Todavía nadie pagó'}
                        </Kpi>
                    </div>

                    <div className="pt-g-fila pt-g-fila--embudo">
                        <Grafico titulo="Personas en cada paso" idea={fuga.cae ? `La mayor caída está al llegar a «${fuga.k}»: se quedan ${fuga.cae} en el camino.` : null}>
                            <Embudo pasos={s.embudo} />
                        </Grafico>
                        <Grafico titulo="La bandeja hoy" className="pt-g--hoy">
                            <dl className="pt-hoy">
                                <div><dt>Para hoy</dt><dd className="num">{s.paraHoy}</dd></div>
                                <div className={s.atrasados ? 'pt-hoy--mal' : undefined}><dt>Atrasados</dt><dd className="num">{s.atrasados}</dd></div>
                                <div><dt>Sin contactar</dt><dd className="num">{s.sinContactar}</dd></div>
                                <div><dt>Días hasta que responden</dt><dd className="num">{s.diasARespuesta == null ? '–' : s.diasARespuesta < 1 ? '<1' : Math.round(s.diasARespuesta)}</dd></div>
                            </dl>
                        </Grafico>
                    </div>

                    <div className="pt-g-fila">
                        <Grafico titulo="Respuesta por intento" idea={mejor.respondieron ? `El ${mejor.k} intento es el que más respuestas trae (${pct(mejor.respondieron, mejor.llegaron)}).` : null}>
                            <Intentos filas={s.intentos} />
                        </Grafico>
                        <Grafico titulo="Motivos de apagado" idea={s.motivos[0] ? `El motivo más repetido es «${s.motivos[0].k}».` : null}>
                            {s.motivos.length ? <Barras items={s.motivos} /> : <Nada>Nadie apagado en este período.</Nada>}
                        </Grafico>
                    </div>

                    <Grafico titulo="Pasos marcados por día">
                        <Actividad dias={s.actividad} cierre={fin.varios} />
                    </Grafico>

                    {s.gente.length > 0 && (
                        <Grafico titulo="Por persona">
                            <div className="pt-caja">
                                <table className="pt-tabla pt-tabla--stats">
                                    <thead><tr><th scope="col">Persona</th><th scope="col">Contactos</th><th scope="col">Respuestas</th><th scope="col">{fin.varios}</th><th scope="col">{def.dinero}</th></tr></thead>
                                    <tbody>
                                        {s.gente.map((g) => (
                                            <tr key={g.id}><th scope="row">{g.nombre}</th><td className="num">{g.contactos}</td><td className="num">{g.respuestas}</td><td className="num">{g.cierres}</td><td className="num">{dinero(g.cash)}</td></tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </Grafico>
                    )}
                </>
            )}
        </div>
    );
}
