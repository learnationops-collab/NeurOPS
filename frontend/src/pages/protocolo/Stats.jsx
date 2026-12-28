// Stats de Sales Maximization, con las tarjetas de Stats de Thalamus: el cash (en Sales calls, solo lo que entró por el link propio de
// la agenda, ADR-W677), las tres tasas (contacto, respuesta y llegar al final: el grupo o aceptar pagar)
// con el embudo y lo que se pierde en cada paso, en qué intento responden, por qué se apagan, quién marcó qué y los
// pasos por día. Los títulos dicen qué se mide; la lectura está en la lamparita.
import { useMemo } from 'react';
import { BarChart3, CalendarPlus, Lightbulb } from 'lucide-react';
import { Avatar, Button, EmptyState, Segmented, BRAND_AURA } from '../../components/standard';
import { Humo } from '../agendas_v2/ui/base';
import { useContar } from '../agendas_v2/secciones/stats/medir';
import Periodo from './Periodo';
import { copiarAgenda } from './Acciones';
import { calcular, delLink } from './cuentas';
import { tramoDe } from './tramos';
import { PROTOCOLOS, dinero, fechaCorta, pct } from './modelo';

const SERIES = [['contactos', 'Contactos', 'var(--pt-contactado)'], ['respuestas', 'Respuestas', 'var(--pt-propuesta)'], ['cierres', null, 'var(--pt-grupo)']];
const AURAS = {
    flujo: ['var(--fc-violeta)', 'var(--brand-primary)', 'var(--fc-turquesa)', 'var(--brand-navy)'],
    azul: ['var(--fc-azul)', 'var(--brand-primary)', 'var(--fc-rosa)', 'var(--brand-navy)'],
    turquesa: ['var(--fc-turquesa)', 'var(--brand-primary)', 'var(--brand-secondary)', 'var(--brand-navy)'],
};

function Grafico({ t, idea, clase = '', aura = BRAND_AURA, children }) {
    return (
        <section className={'grafico caja ' + clase}>
            <Humo clase="humo--tarjeta humo--suave" cols={aura} />
            <div className="g-cab">
                <h3 className="t-h3">{t}</h3>
                {idea && <span className="g-der pt-idea" tabIndex={0} role="note" aria-label={idea} data-tip={`Lectura|${idea}`}><Lightbulb size={15} aria-hidden="true" /></span>}
            </div>
            {children}
        </section>
    );
}
const Nada = ({ children }) => <p className="g-nada">{children}</p>;

/** El cash de Sales calls: lo que pagó quien agendó con el link propio. Sin agendas todavía, el link para mandar. */
function CashDelLink({ t, l, link }) {
    const v = useContar(Math.round(l.cash));
    return (
        <Grafico t={t} clase="tot">
            {l.agendaron ? (
                <>
                    <b className="tot-n pt-cash num" aria-label={dinero(l.cash)}>{dinero(v)}</b>
                    <p className="tot-df"><small>de quienes agendaron con el link</small></p>
                    <dl className="tot-l">{[['Agendaron', l.agendaron], ['Asistieron', l.asistieron], ['Pagaron', l.pagaron], ['Por venta', l.ticket ? dinero(l.ticket) : '–']].map(([k, x]) => <div key={k}><dt>{k}</dt><dd className="num">{x}</dd></div>)}</dl>
                </>
            ) : (
                <div className="pt-sin-link">
                    <span className="icono-m" aria-hidden="true"><CalendarPlus size={19} /></span>
                    <b>Sin agendas en este período</b>
                    <p>El cash se cuenta de quienes agendan con este link.</p>
                    {link && <Button icon={<CalendarPlus size={15} aria-hidden="true" />} onClick={() => copiarAgenda(link)}>Copiar el link</Button>}
                </div>
            )}
        </Grafico>
    );
}

function Total({ def, s }) {
    const v = useContar(Math.round(s.cash));
    const filas = [['Pagaron', s.pagaron], ...(s.vencido > 0 ? [['Siguen vencidos', dinero(s.vencido)]] : []), ['Pendientes hoy', s.paraHoy]];
    return (
        <Grafico t={def.dinero} clase="tot">
            <b className="tot-n pt-cash num" aria-label={dinero(s.cash)}>{dinero(v)}</b>
            <p className="tot-df"><small>de quienes se contactaron en el período</small></p>
            <dl className="tot-l">{filas.map(([k, x]) => <div key={k}><dt>{k}</dt><dd className="num">{x}</dd></div>)}</dl>
        </Grafico>
    );
}

function Tasa({ n, a, b, de, c }) {
    const v = useContar(b ? Math.round((a / b) * 100) : 0);
    return (
        <div className="pt-tasa" style={{ '--c': c }}>
            <span>{n}</span>
            <b className="num">{b ? v + '%' : '–'}</b>
            <small className="num">{a} de {b} {de}</small>
        </div>
    );
}

/** Cada paso sobre el anterior; la ficha roja marca dónde se pierde más gente. */
function Embudo({ pasos }) {
    const base = pasos[0].v;
    let peor = 0;
    pasos.forEach((p, i) => { if (i && pasos[i - 1].v - p.v > (peor ? pasos[peor - 1].v - pasos[peor].v : 0)) peor = i; });
    return (
        <div className="em">
            {pasos.map((p, i) => {
                const antes = i ? pasos[i - 1].v : base, cae = antes - p.v;
                return (
                    <div key={p.k} className={'em-f' + (i === peor && peor ? ' em-f--peor' : '')} style={{ '--d': i * 45 + 'ms' }}>
                        <div className="em-b" data-tip={i ? `${p.k}|${pct(p.v, antes)} del paso anterior` : undefined}>
                            <span className="em-n trunc">{p.k}</span>
                            <span className="em-pista"><i className="em-antes" style={{ width: (antes / base) * 100 + '%' }} /><i className="em-va" style={{ width: (p.v / base) * 100 + '%' }} /></span>
                            <b className="num">{p.v}</b><span className="em-cae num">{cae > 0 ? '−' + cae : ''}</span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function Intentos({ filas }) {
    if (!filas[0].llegaron) return <Nada>Sin contactos en este período</Nada>;
    const tasas = filas.map((f) => (f.llegaron ? f.respondieron / f.llegaron : 0)), max = Math.max(0.01, ...tasas);
    return (
        <div className="hc-cols pt-intentos" style={{ '--n': filas.length }} role="img" aria-label={'Respuesta por intento: ' + filas.map((f, i) => `${f.k} ${Math.round(tasas[i] * 100)}%`).join(', ')}>
            {filas.map((f, i) => (
                <span key={f.n} className={'hc-col' + (tasas[i] === max && f.respondieron ? ' hc-col--top' : '')} data-tip={`${f.k} intento|Respondieron ${f.respondieron} de ${f.llegaron}`}>
                    <b className="num">{f.llegaron ? Math.round(tasas[i] * 100) + '%' : ''}</b>
                    <span className="hc-barra"><i style={{ height: (tasas[i] / max) * 100 + '%', '--d': i * 60 + 'ms' }} /></span>
                    <em>{f.k}</em>
                </span>
            ))}
        </div>
    );
}

function Motivos({ items }) {
    const max = Math.max(1, ...items.map((x) => x.v));
    return (
        <div className="pt-mot">
            {items.map((x, i) => (
                <div key={x.k} className="pt-mot-f" style={{ '--d': i * 60 + 'ms' }}>
                    <span className="trunc">{x.k}</span><b className="num">{x.v}</b>
                    <span className="pp-pista"><i style={{ width: (x.v / max) * 100 + '%' }} /></span>
                </div>
            ))}
        </div>
    );
}

function PorPersona({ gente, fin, conCash }) {
    const max = Math.max(1, ...gente.map((g) => g.contactos));
    return (
        <div className="pp">
            {gente.map((g, i) => (
                <div key={g.id} className="pp-f" style={{ '--c': 'var(--brand-secondary)', '--d': i * 70 + 'ms' }}>
                    <Avatar name={g.nombre} />
                    <span className="pp-n"><b className="trunc">{g.nombre}</b>{conCash && g.cash > 0 && <em className="pp-rol num">{dinero(g.cash)}</em>}</span>
                    <span className="pp-df pt-pp-mas num">{g.respuestas} resp. · {g.cierres} {fin}</span>
                    <span className="pp-v num"><b>{g.contactos}</b></span>
                    <span className="pp-pista"><i style={{ width: (g.contactos / max) * 100 + '%' }} /></span>
                </div>
            ))}
        </div>
    );
}

function Actividad({ dias, fin }) {
    const max = Math.max(1, ...dias.map((d) => d.contactos + d.respuestas + d.cierres));
    const marcas = new Set([0, Math.floor((dias.length - 1) / 2), dias.length - 1]);
    const total = (k) => dias.reduce((n, d) => n + d[k], 0);
    return (
        <>
            <div className="pt-act" style={{ '--n': dias.length }}>
                {dias.map((d, i) => {
                    const t = d.contactos + d.respuestas + d.cierres;
                    return (
                        <span key={d.dia} className="pt-act-d" data-tip={`${fechaCorta(d.dia + 'T12:00:00')}|${d.contactos} contactos · ${d.respuestas} respuestas · ${d.cierres} ${fin}`}>
                            <span className="pt-act-pila" style={{ height: (t / max) * 100 + '%', '--d': i * 14 + 'ms' }}>
                                {SERIES.map(([k, , c]) => (d[k] ? <i key={k} style={{ flexGrow: d[k], background: c }} /> : null))}
                            </span>
                            <em className="num">{marcas.has(i) ? fechaCorta(d.dia + 'T12:00:00') : ''}</em>
                        </span>
                    );
                })}
            </div>
            <div className="ga-ley">{SERIES.map(([k, n, c]) => <span key={k} style={{ '--c': c }}><i />{n || fin[0].toUpperCase() + fin.slice(1)}<b className="num">{total(k)}</b></span>)}</div>
        </>
    );
}

export default function Stats({ fuentes, cual, onCual, periodo, onPeriodo, onIr }) {
    const datos = fuentes[cual], def = PROTOCOLOS[cual];
    const s = useMemo(() => (datos ? calcular(datos.casos, tramoDe(periodo), { personas: datos.personas, motivos: datos.motivos, cierre: def.fin.embudo, conPago: cual !== 'cash' }) : null), [datos, periodo, def, cual]);
    const link = useMemo(() => delLink(datos?.agendas, tramoDe(periodo)), [datos, periodo]);
    const barra = (
        <div className="est-barra">
            <Segmented label="De qué" value={cual} onChange={onCual} options={Object.values(PROTOCOLOS).filter((p) => p.fin).map((p) => ({ value: p.id, label: p.corto }))} />
            <Periodo valor={periodo} onChange={onPeriodo} label="Período" />
        </div>
    );
    if (!s) return <>{barra}<EmptyState icon={<span className="icono-m"><BarChart3 size={19} aria-hidden="true" /></span>} title="Cargando estadísticas…" /></>;
    const hayPasos = s.contactados > 0 || s.gente.length > 0 || s.motivos.length > 0 || link.agendaron > 0;
    if (!hayPasos) {
        return (
            <>
                {barra}
                <EmptyState aura={BRAND_AURA} icon={<span className="icono-m"><BarChart3 size={19} aria-hidden="true" /></span>} title="Sin pasos en este período"
                    action={<Button onClick={() => onIr(...def.ir)}>Ir a {def.corto}</Button>}>
                    Hay {s.paraHoy} pendientes. Al marcar el primer contacto, acá aparece el embudo.
                </EmptyState>
            </>
        );
    }
    const mejor = s.intentos.reduce((a, f) => (f.llegaron && f.respondieron / f.llegaron > (a.llegaron ? a.respondieron / a.llegaron : -1) ? f : a), s.intentos[0]);
    const fuga = s.embudo.slice(1).reduce((a, p, i) => (s.embudo[i].v - p.v > a.cae ? { k: p.k, cae: s.embudo[i].v - p.v } : a), { k: '', cae: 0 });

    return (
        <>
            {barra}
            <div className="est-grid" key={cual}>
                {cual === 'cash' ? <CashDelLink t={def.dinero} l={link} link={datos.link} /> : <Total def={def} s={s} />}
                <Grafico t={cual === 'cash' ? 'Del contacto al grupo' : 'Del contacto al pago'} clase="g-flujo" aura={AURAS.flujo} idea={fuga.cae ? `La mayor caída está al llegar a «${fuga.k}»: se quedan ${fuga.cae} en el camino.` : null}>
                    <div className="pt-flujo">
                        <div className="pt-tasas">
                            <Tasa n="Contacto" a={s.contactados} b={s.total} de="en la lista" c="var(--pt-contactado)" />
                            <Tasa n="Respuesta" a={s.respondieron} b={s.contactados} de="contactados" c="var(--pt-propuesta)" />
                            <Tasa n={def.fin.tasa} a={s.aceptaron} b={s.contactados} de="contactados" c="var(--pt-grupo)" />
                        </div>
                        <Embudo pasos={s.embudo} />
                    </div>
                </Grafico>
                <Grafico t="Respuesta por intento" clase="g-media" aura={AURAS.azul} idea={mejor.respondieron ? `El ${mejor.k} intento es el que más respuestas trae (${pct(mejor.respondieron, mejor.llegaron)}).` : null}>
                    <Intentos filas={s.intentos} />
                </Grafico>
                <Grafico t="Motivos de apagado" clase="g-media" aura={AURAS.turquesa} idea={s.motivos[0] ? `El motivo más repetido es «${s.motivos[0].k}».` : null}>
                    {s.motivos.length ? <Motivos items={s.motivos} /> : <Nada>Nadie apagado en este período</Nada>}
                </Grafico>
                <Grafico t="Contactos por persona" clase="g-media" aura={AURAS.azul}>
                    {s.gente.length ? <PorPersona gente={s.gente} fin={def.fin.gente} conCash={cual !== 'cash'} /> : <Nada>Nadie marcó pasos en este período</Nada>}
                </Grafico>
                <Grafico t="Pasos por día" clase="g-media" aura={AURAS.flujo}>
                    <Actividad dias={s.actividad} fin={def.fin.gente} />
                </Grafico>
            </div>
        </>
    );
}
