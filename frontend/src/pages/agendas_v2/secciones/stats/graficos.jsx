// Las tarjetas de Stats: agendas por persona, procedencia, calificación por segmento, embudo y horarios más
// elegidos. A mano en HTML, sin librerías. Tocar una persona o una procedencia abre esas agendas en la lista.

import { useState } from 'react';
import { Avatar, Humo, HUMO_MARCA, Icono } from '../../ui/base';
import { DIAS } from '../../core/catalogos';
import { colorVar } from '../../core/datos';
import { fmt, mayus, pad } from '../../core/util';
import { nombreSegmento, porPersona, porProcedencia, SEGMENTOS, segmentoDe } from './clasificar';
import { verAgendas } from './filtros';

// Tarjeta de un gráfico: título y algo extra a la derecha.
export function Grafico({ t, extra, ancho, aura = HUMO_MARCA, clase = '', children }) {
    return (
        <section className={'grafico caja' + (ancho ? ' grafico--ancho' : '') + (clase ? ' ' + clase : '')}>
            <Humo clase="humo--tarjeta humo--suave" cols={aura} />
            <div className="g-cab"><h3 className="t-h3">{t}</h3>{extra}</div>
            {children}
        </section>
    );
}
/** Cuánto cambió contra el período de comparación. `antes` null: sin comparar, no dibuja nada. */
export function Dif({ v, antes, dec = 0 }) {
    if (antes == null || v == null) return null;
    const df = Number((v - antes).toFixed(dec));
    return (
        <span className={'dif num' + (df ? '' : ' dif--igual')} style={{ '--c': df > 0 ? 'var(--success)' : df < 0 ? 'var(--error)' : 'var(--text-muted)' }} data-tip={'Antes ' + fmt(antes, dec)}>
            {df ? (df > 0 ? '+' : '−') + fmt(Math.abs(df), dec) : '='}
        </span>
    );
}
export const Vacio = ({ children = 'Sin agendas en este período' }) => <p className="g-nada">{children}</p>;
const pct = (v, tot) => (tot ? fmt(v / tot * 100, 0) : 0) + '%';

/** Todo el equipo junto, cada uno con su rol. `previas`: las de la comparación, para la diferencia. */
export function PorPersona({ d, agendas, previas }) {
    const eran = previas ? porPersona(d, previas) : null, antesDe = (id) => { const x = eran.find(y => y.id === id); return x ? x.v : 0; };
    // Quien antes tenía y ahora no, también va: con 0.
    const filas = porPersona(d, agendas), max = Math.max(1, ...filas.map(x => x.v));
    if (eran) eran.forEach(x => { if (x.p && !filas.some(y => y.id === x.id)) filas.push({ ...x, v: 0 }); });
    if (!filas.length) return <Vacio />;
    return (
        <div className="pp">
            {filas.map((x, i) => (
                    <button key={x.id} type="button" data-nav="" className="pp-f" disabled={!x.p} style={{ '--c': x.p ? colorVar(x.p.color) : 'var(--idle)', '--d': i * 70 + 'ms' }}
                        aria-label={(x.p ? x.p.nombre : 'Sin asignar') + ': ' + x.v + ' agendas. Ver la lista'} onClick={() => verAgendas({ est: { closer: x.id } })}>
                        {x.p ? <Avatar p={x.p} /> : <span className="pp-nadie"><Icono n="user" /></span>}
                        <span className="pp-n"><b className="trunc">{x.p ? x.p.nombre : 'Sin asignar'}</b>{x.p && <em className={x.triage ? 'pp-rol pp-rol--triage' : 'pp-rol'}>{x.triage ? 'Triage' : 'Closer'}</em>}</span>
                        {eran && <Dif v={x.v} antes={antesDe(x.id)} />}
                        <span className="pp-v num"><b>{x.v}</b><em>{pct(x.v, agendas.length)}</em></span>
                        <span className="pp-pista"><i style={{ width: x.v / max * 100 + '%' }} /></span>
                    </button>
            ))}
        </div>
    );
}

/** De dónde vinieron: Setting con sus setters, Workshop con sus links, Recurso gratuito y los demás funnels. */
export function Procedencia({ agendas, previas }) {
    const gs = porProcedencia(agendas), max = Math.max(1, ...gs.map(g => g.v)), eran = previas ? porProcedencia(previas) : [];
    // Lo que antes trajo agendas y ahora no, también va: con 0.
    eran.forEach(x => {
        const g = gs.find(y => y.g === x.g);
        if (!g) gs.push({ ...x, v: 0, hijos: [] });
        else if (g.hijos.length) x.hijos.forEach(h => { if (!g.hijos.some(y => y.k === h.k)) g.hijos.push({ k: h.k, v: 0 }); });
    });
    const antesDe = (g, h) => {
        if (!previas) return null;
        const x = eran.find(y => y.g === g), y = x && h ? x.hijos.find(z => z.k === h) : x;
        return y ? y.v : 0;
    };
    if (!gs.length) return <Vacio />;
    const tono = (c, i) => `color-mix(in srgb,${c} ${[100, 68, 46, 32, 24][Math.min(4, i)]}%,var(--bg-flotante))`;
    return (
        <div className="proc">
            {gs.map((g, i) => (
                <div key={g.g} className="proc-g" style={{ '--c': g.c, '--d': i * 90 + 'ms' }}>
                    <button type="button" data-nav="" className="proc-cab" disabled={!g.v} aria-label={g.g + ': ' + g.v + ' agendas. Ver la lista'} onClick={() => verAgendas({ est: { proc: g.g } })}>
                        <i aria-hidden="true" /><b className="trunc">{g.g}</b><Dif v={g.v} antes={antesDe(g.g)} /><span className="pp-v num"><b>{g.v}</b><em>{pct(g.v, agendas.length)}</em></span>
                    </button>
                    <span className="proc-pista"><span style={{ width: g.v / max * 100 + '%' }}>
                        {(g.hijos.length > 1 ? g.hijos : [{ k: g.g, v: g.v }]).map((h, j) => <i key={h.k} style={{ flexGrow: h.v, background: tono(g.c, j) }} data-tip={h.k + '|' + h.v + ' agendas'} />)}
                    </span></span>
                    {g.hijos.length > 0 && !(g.hijos.length === 1 && g.hijos[0].k === 'Link general') && (
                        <span className="proc-hijos">
                            {g.hijos.map((h, j) => (
                                <button key={h.k} type="button" data-nav="" disabled={!h.v} onClick={() => verAgendas({ est: { proc: g.g + '|' + h.k } })}>
                                    <i aria-hidden="true" style={{ background: tono(g.c, j) }} />{h.k}<b className="num">{h.v}</b><Dif v={h.v} antes={antesDe(g.g, h.k)} />
                                </button>
                            ))}
                        </span>
                    )}
                </div>
            ))}
        </div>
    );
}

/** La nota promedio (0 a 10) de cada segmento, con la marca del promedio general. Al comparar, un punto hueco: la de antes. */
export function Calificacion({ agendas, previas }) {
    const con = agendas.filter(l => l.score != null), eran = (previas || []).filter(l => l.score != null), media = ls => (ls.length ? ls.reduce((a, l) => a + l.score, 0) / ls.length : null);
    const prom = media(con);
    if (prom == null) return <Vacio>Sin calificaciones en este período</Vacio>;
    return (
        <div className={'gg-lista' + (eran.length ? ' gg-lista--comp' : '')}>
            {SEGMENTOS.map((s, i) => {
                const ls = con.filter(l => segmentoDe(l) === s), v = media(ls), antes = media(eran.filter(l => segmentoDe(l) === s));
                return (
                    <div key={s.k} className={'gg' + (v == null ? ' gg--nada' : '')} style={{ '--c': s.c, '--d': i * 90 + 'ms' }} data-tip={nombreSegmento(s.k) + '|' + (v == null ? 'Sin leads' : fmt(v, 1) + ' de 10 · ' + ls.length + ' leads') + (antes == null ? '' : ' · antes ' + fmt(antes, 1))}>
                        <span className={'seg-letra' + (s.k === 'Alfa' ? ' seg-letra--alfa' : '')}>{s.letra}</span>
                        <span className="gg-escala">
                            {v != null && <i className="gg-fill" style={{ width: v * 10 + '%' }} />}
                            <i className="gg-prom" style={{ left: prom * 10 + '%' }} />
                            {antes != null && <i className="gg-era" style={{ left: antes * 10 + '%' }} />}
                            {v != null && <i className="gg-pin" style={{ left: v * 10 + '%' }} />}
                        </span>
                        {eran.length > 0 && <span className="gg-dif"><Dif v={v} antes={antes} dec={1} /></span>}
                        <b className="gg-v num">{v == null ? '–' : fmt(v, 1)}</b>
                    </div>
                );
            })}
            <div className="gg-eje" aria-hidden="true"><span>0</span><em style={{ left: prom * 10 + '%' }}>promedio {fmt(prom, 1)} <Dif v={prom} antes={media(eran)} dec={1} /></em><span>10</span></div>
        </div>
    );
}

/** El formulario paso a paso, cada pregunta en una palabra; al tocarla se abre entera. pasos y antes (el mismo formulario en la
 * comparación, o null): clasificar.embudoDe. */
export function Embudo({ pasos, antes }) {
    const [abierto, setAbierto] = useState(null);
    const base = pasos.length ? pasos[0].v : 0, baseAntes = antes ? antes[0].v : 0;
    if (!base) return <Vacio>Nadie completó el formulario en este período</Vacio>;
    let peor = 0;
    pasos.forEach((p, i) => { if (i && pasos[i - 1].v - p.v > (peor ? pasos[peor - 1].v - pasos[peor].v : 0)) peor = i; });
    return (
        <div className={'em' + (antes ? ' em--comp' : '')}>
            {pasos.map((p, i) => {
                const cae = i ? pasos[i - 1].v - p.v : 0, ver = abierto === i;
                return (
                    <div key={p.k} className={'em-f' + (i === peor && peor ? ' em-f--peor' : '')} style={{ '--d': i * 45 + 'ms' }}>
                        <button type="button" data-nav="" className="em-b" aria-expanded={ver} onClick={() => setAbierto(ver ? null : i)}>
                            <span className="em-n trunc">{p.k}</span>
                            <span className="em-pista"><i className="em-antes" style={{ width: (i ? pasos[i - 1].v : base) / base * 100 + '%' }} /><i className="em-va" style={{ width: p.v / base * 100 + '%' }} /></span>
                            {antes && <Dif v={p.v} antes={antes[i].v} />}
                            <b className="num">{p.v}</b><span className="em-cae num" data-tip={cae ? cae + ' se fueron en este paso' : undefined}>{cae ? '−' + cae : ''}</span>
                        </button>
                        {ver && <p className="em-q">{p.entera}<em className="num">{pct(p.v, base)} llegó hasta acá{baseAntes > 0 && ', antes ' + pct(antes[i].v, baseAntes)}</em></p>}
                    </div>
                );
            })}
        </div>
    );
}

function Columnas({ items, elegido, onElegir }) {
    const mayor = Math.max(...items.map(x => x.v));
    const max = Math.max(1, ...items.map(x => Math.max(x.v, x.antes || 0)));
    return (
        <div className="hc-cols" style={{ '--n': items.length }}>
            {items.map((x, i) => {
                const cls = 'hc-col' + (x.v && x.v === mayor ? ' hc-col--top' : '') + (elegido === x.k ? ' hc-col--on' : '');
                const dentro = <><b className="num">{x.v || ''}</b><span className="hc-barra"><i style={{ height: x.v / max * 100 + '%', '--d': i * 35 + 'ms' }} />{x.antes > 0 && <u style={{ bottom: x.antes / max * 100 + '%' }} />}</span><em>{x.n}</em></>;
                return onElegir
                    ? <button key={x.k} type="button" data-nav="" className={cls} disabled={!x.v} aria-pressed={elegido === x.k} aria-label={x.tip} onClick={() => onElegir(elegido === x.k ? null : x.k)}>{dentro}</button>
                    : <span key={x.k} className={cls} data-tip={x.tip}>{dentro}</span>;
            })}
        </div>
    );
}
/** Para qué día y a qué hora reservan. Tocar un día muestra las horas de ese día. Al comparar, una raya: cuántas eran. */
export function Horarios({ agendas, previas }) {
    const [dia, setDia] = useState(null);
    const con = agendas.filter(l => l.dow != null && l.hora != null), delDia = dia == null ? con : con.filter(l => l.dow === dia);
    const eran = previas ? previas.filter(l => l.dow != null && l.hora != null) : null, eranDia = eran && (dia == null ? eran : eran.filter(l => l.dow === dia));
    const cuantas = (v, antes) => v + ' agendas' + (antes == null ? '' : ' · antes ' + antes);
    if (!con.length) return <Vacio />;
    const horas = con.map(l => l.hora), desde = Math.min(9, ...horas), hasta = Math.max(20, ...horas);
    const elegido = DIAS.find(x => x.d === dia);
    return (
        <div className="hc2">
            <div><h4>Qué día</h4>
                <Columnas elegido={dia} onElegir={setDia} items={DIAS.map(x => { const v = con.filter(l => l.dow === x.d).length, antes = eran && eran.filter(l => l.dow === x.d).length; return { k: x.d, n: mayus(x.n).slice(0, 3), v, antes, tip: mayus(x.n) + ': ' + cuantas(v, antes) }; })} /></div>
            <div><h4>A qué hora{elegido && <span> · {elegido.n}</span>}</h4>
                <Columnas items={Array.from({ length: hasta - desde + 1 }, (_, i) => { const h = desde + i, v = delDia.filter(l => l.hora === h).length, antes = eranDia && eranDia.filter(l => l.hora === h).length; return { k: h, n: h, v, antes, tip: pad(h) + ':00|' + cuantas(v, antes) }; })} /></div>
        </div>
    );
}
