import React, { useEffect, useState } from 'react';
import { AlertTriangle, ChevronRight, RotateCcw } from 'lucide-react';
import MetricaClicable, { abrir } from '../../../components/dashboard/MetricaClicable';
import { Tip } from './Shared';
import { cambioRelativo } from './VsPrevio';
import { CANALES } from './embudoCanales';
import './cierreComercial.css';
import './cierreHibrido.css';

/**
 * Panel Cierre del dashboard comercial. Diseño «Cierre híbrido» de Mario (08/12/2026, ADR-W414): arriba las
 * ventas, señas y no cerradas sobre las agendas, cada una con la de antes; la tira de oferta (presentaciones
 * sobre llamadas con show up); la tasa de cierre en tres anillos (por agenda, por llamada, por presentación:
 * azul las ventas, rosa ventas + señas); y abajo el mismo cierre por origen (directas / desde triage) y por
 * llamada (1ª / 2ª o más). Todo entra animado y «Repetir» lo vuelve a correr.
 *
 * Lee `bloque.cierres` (`matriz_de_cierres`), `bloque.cierres_canal` y `bloque.cierres_llamada`, y lo mismo
 * del bloque comparado. Las cifras siguen abriendo su lista (`irA`, `onVerNoCerradas`, `onVerLlamada`).
 */
const tasa = (num, den) => (den ? (num / den) * 100 : null);
const fmt = (v) => (v == null ? '—' : v.toLocaleString('es-AR', { maximumFractionDigits: 1 }));
const plural = (n, uno, varios) => `${n ?? 0} ${n === 1 ? uno : varios}`;

/** Un número que cuenta desde 0 al entrar (1,5 s, sale frenando). Quieto con reduced-motion. */
const Cuenta = ({ valor }) => {
    const [v, setV] = useState(0);
    useEffect(() => {
        if (valor == null) return undefined;
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(valor); return undefined; }
        let raf;
        const inicio = performance.now();
        const paso = (t) => {
            const x = Math.min((t - inicio) / 1500, 1);
            setV(valor * (1 - (1 - x) ** 3));
            if (x < 1) raf = requestAnimationFrame(paso);
        };
        raf = requestAnimationFrame(paso);
        return () => cancelAnimationFrame(raf);
    }, [valor]);
    return valor == null ? '—' : fmt(v);
};

/** «↑ antes 2»: verde si mejoró, rojo si empeoró, gris si quedó igual. Nada sin período comparado. */
const ChipAntes = ({ actual, antes, mejorBaja = false }) => {
    if (antes == null) return null;
    if (actual === antes) return <span className="ch-chip ch-chip--eq">= antes {antes}</span>;
    const sube = actual > antes;
    return <span className={`ch-chip ch-chip--${sube !== mejorBaja ? 'up' : 'dn'}`}>{sube ? '↑' : '↓'} antes {antes}</span>;
};

/** El cambio relativo de una tasa («↓ 20%»). */
const ChipCambio = ({ actual, antes, ocultarIgual = false }) => {
    const c = cambioRelativo(actual == null ? null : Math.round(actual * 10) / 10, antes == null ? null : Math.round(antes * 10) / 10);
    if (antes == null) return null;
    if (!c) return ocultarIgual ? null : <span className="ch-chip ch-chip--eq">=</span>;
    return <span className={`ch-chip ch-chip--${c.sube ? 'up' : 'dn'}`}>{c.sube ? '↑' : '↓'} {c.nuevo ? 'nuevo' : `${c.rel}%`}</span>;
};

const Kpi = ({ nombre, n, antes, color, mejorBaja, base, onClick, titulo, orden }) => {
    const cuerpo = (
        <>
            <span className="ch-glow" aria-hidden="true" style={{ background: color, opacity: n ? 0.55 : 0.2 }} />
            <span className="ch-kpi-top"><span className="ch-eb">{nombre}</span><ChipAntes actual={n ?? 0} antes={antes} mejorBaja={mejorBaja} /></span>
            <span className="ch-kpi-v">
                <b style={{ color, textShadow: `0 0 28px ${color}` }}>{n ?? 0}</b>
                {base != null && <small>de {plural(base, 'persona', 'personas')}</small>}
                {onClick && <ChevronRight size={14} className="ch-kpi-flecha" aria-hidden="true" />}
            </span>
        </>
    );
    const props = { className: 'ch-pn ch-kpi ch-fu', style: { animationDelay: `${orden * 0.12}s` }, title: titulo };
    return onClick ? <button type="button" {...props} onClick={onClick}>{cuerpo}</button> : <div {...props}>{cuerpo}</div>;
};

/** Anillo doble: afuera ventas + señas (rosa), adentro ventas (azul), sobre la base de su lectura. */
const Anillo = ({ nombre, ayuda, ventas, senas, base, antes, orden, irA, destino }) => {
    const pv = tasa(ventas, base);
    const ps = tasa(ventas + senas, base);
    const arco = (p, r, tono, demora) => {
        if (!p) return null;
        const largo = 2 * Math.PI * r;
        return (
            <circle className="ch-rd" cx="75" cy="75" r={r} fill="none" stroke={`var(--ch-${tono})`} strokeWidth="12"
                strokeLinecap="round" strokeDasharray={largo} transform="rotate(-90 75 75)"
                style={{ '--c': largo, strokeDashoffset: largo * (1 - Math.min(p, 100) / 100), filter: `drop-shadow(0 0 6px var(--ch-${tono}))`, animationDelay: `${demora}s` }} />
        );
    };
    return (
        <div className="ch-ring ch-fu" style={{ animationDelay: `${0.7 + orden * 0.15}s` }}>
            <div className="ch-ring-box">
                <span className="ch-halo ch-pl" aria-hidden="true" style={{ animationDelay: `${orden * 0.6}s` }} />
                <svg width="150" height="150" viewBox="0 0 150 150" role="img"
                    aria-label={`${nombre}: ventas ${pv == null ? '—' : `${fmt(pv)}%`}, con señas ${ps == null ? '—' : `${fmt(ps)}%`}`}>
                    <circle cx="75" cy="75" r="58" fill="none" stroke="var(--ch-pista)" strokeWidth="12" />
                    <circle cx="75" cy="75" r="42" fill="none" stroke="var(--ch-pista)" strokeWidth="12" />
                    {arco(ps, 58, 'senas', 0.9 + orden * 0.15)}
                    {arco(pv, 42, 'ventas', 1 + orden * 0.15)}
                </svg>
                <div className="ch-ring-c">
                    <MetricaClicable irA={irA} destino={destino} vacio={!ventas} subrayar={false} detalle={`${nombre} · ${ventas} de ${base ?? '—'}`}>
                        <b className="ch-ring-v">{pv == null ? '—' : <><Cuenta valor={pv} />%</>}</b>
                    </MetricaClicable>
                    <b className="ch-ring-s">{ps == null ? '—' : <><Cuenta valor={ps} />%</>}</b>
                </div>
            </div>
            <span className="ch-ring-l">{nombre} <Tip titulo={nombre} texto={ayuda} /></span>
            <span className="ch-ring-f">{base == null ? 'sin base' : `${ventas}/${base} · ${ventas + senas}/${base}`}</span>
            {antes && antes.base != null && <ChipCambio actual={pv} antes={tasa(antes.ventas, antes.base)} ocultarIgual />}
        </div>
    );
};

/** Una fila de Origen o Llamada: llamadas con show up, ventas y ventas + señas, con su barra apilada. */
const Fila = ({ nombre, d, p, demora, onClick, titulo, unidad = ['llamada', 'llamadas'] }) => {
    const pv = tasa(d.ventas, d.asistieron);
    const ps = tasa(d.ventas + d.senas, d.asistieron);
    const cuerpo = (
        <>
            <span className="ch-srow-h">
                <b>{nombre}</b><small>{plural(d.asistieron, unidad[0], unidad[1])}</small>
                <span className="ch-r">
                    {d.asistieron ? (
                        <>
                            <b style={{ color: 'var(--ch-ventas)' }}><Cuenta valor={pv} />%</b> <span className="ch-mu">·</span>{' '}
                            <b style={{ color: 'var(--ch-senas)' }}><Cuenta valor={ps} />%</b>
                        </>
                    ) : <span className="ch-mu">Sin llamadas</span>}
                    {p && p.asistieron > 0 && d.asistieron > 0 && <ChipCambio actual={pv} antes={tasa(p.ventas, p.asistieron)} ocultarIgual />}
                </span>
            </span>
            <span className="ch-tk">
                {d.asistieron > 0 && (
                    <>
                        <i className="ch-fill ch-gr ch-fill--senas" style={{ width: `${ps}%`, animationDelay: `${demora + 0.2}s` }}>
                            {ps > 0 && <i className="ch-sh" style={{ animationDelay: `${demora + 1.2}s` }} />}
                        </i>
                        <i className="ch-fill ch-gr ch-fill--ventas" style={{ width: `${pv}%`, animationDelay: `${demora + 0.3}s` }} />
                    </>
                )}
            </span>
        </>
    );
    const props = { className: 'ch-srow ch-fu', style: { animationDelay: `${demora}s` }, title: titulo };
    return onClick && d.asistieron ? <button type="button" {...props} onClick={onClick}>{cuerpo}</button> : <div {...props}>{cuerpo}</div>;
};

const MOTIVOS_SEGUNDA = [
    { clave: 'presentacion', nombre: '2ª presentación', largo: 'Segunda llamada de presentación' },
    { clave: 'seguimiento', nombre: '2ª seguimiento', largo: 'Segunda llamada de seguimiento' },
];

const LLAMADAS = [
    { clave: 'primera', nombre: '1ª llamada', largo: 'Primera llamada' },
    { clave: 'segunda', nombre: '2ª o más', largo: 'Segunda llamada o más' },
    { clave: 'momentum', nombre: 'Momentum', largo: 'Momentum', aparte: true },
];

/** Las agendas que ya pasaron sin resultado: mientras falten, las tasas son más bajas de lo real. */
const AvisoSinResultado = ({ datos, onVer }) => (datos?.n ? (
    <div className="cc-aviso" role="status">
        <AlertTriangle size={15} aria-hidden="true" />
        <span>
            <b>{datos.n === 1 ? '1 agenda todavía sin resultado' : `${datos.n} agendas todavía sin resultado`}</b>
            {' '}({datos.por_closer.map(x => `${x.nombre} ${x.n}`).join(', ')}): no cuentan como tomadas y las tasas
            pueden estar más bajas de lo real.
        </span>
        {onVer && <button type="button" className="cc-aviso-ver" onClick={onVer}>Ver en Revisar <ChevronRight size={13} aria-hidden="true" /></button>}
    </div>
) : null);

const CierreComercial = ({ cierres, previo, previoCanal, vsLabel, porCanal, destinos, irA, onVerNoCerradas,
    agendas = null, previoAgendas = null, sinResultado = null, porLlamada = null, previoLlamada = null, onVerLlamada = null,
    titulo = 'Cierre', ayuda = null }) => {
    const c = cierres;
    const p = previo;
    // «Repetir»: una vuelta nueva vuelve a montar todo, con sus animaciones y sus cuentas desde 0.
    const [vuelta, setVuelta] = useState(0);
    const abrirLista = (d) => abrir(irA, d);
    const verSinResultado = sinResultado?.n && irA
        ? abrirLista({ tabla: 'agendas', filtro: { estado: sinResultado.filtros }, de: 'Sin resultado' }) : null;
    const base = agendas;
    const oferta = tasa(c.presentaciones, c.asistieron);
    const ofertaAntes = p ? tasa(p.presentaciones, p.asistieron) : null;
    // La 2ª va partida en presentación y seguimiento cuando el backend la manda así (ADR-W420).
    const filasLlamada = porLlamada ? LLAMADAS.flatMap((f) => {
        const d = porLlamada[f.clave];
        if (!d || (f.aparte && !d.asistieron)) return [];
        if (f.clave === 'segunda' && d.por_motivo) {
            return MOTIVOS_SEGUNDA.map(m => ({ ...m, clave: `segunda:${m.clave}`, d: d.por_motivo[m.clave],
                p: previoLlamada?.segunda?.por_motivo?.[m.clave] }));
        }
        return [{ ...f, d, p: f.aparte ? null : previoLlamada?.[f.clave] }];
    }) : [];
    return (
        <div className="ch">
            <AvisoSinResultado datos={sinResultado} onVer={verSinResultado} />
            <section className="ch-card ch-play" key={vuelta} aria-label="Cierre">
                <span className="ch-au" aria-hidden="true" style={{ width: 360, height: 260, left: -120, top: -110, background: '#ff3fa4', opacity: 0.35 }} />
                <span className="ch-au" aria-hidden="true" style={{ width: 380, height: 300, right: -150, top: 240, background: '#1323c6', opacity: 0.55, animationDuration: '19s' }} />
                <span className="ch-au" aria-hidden="true" style={{ width: 300, height: 220, left: 120, bottom: -140, background: '#d9a441', opacity: 0.18, animationDuration: '23s' }} />
                <div className="ch-in">
                    <header className="ch-hd">
                        <div className="ch-tit"><h2>{titulo}</h2>{ayuda && <Tip titulo={titulo} texto={ayuda} />}</div>
                        <span className="ch-mu ch-base">Base <b>{base == null ? '—' : plural(base, 'persona', 'personas')}</b></span>
                        <button type="button" className="ch-btn" onClick={() => setVuelta(v => v + 1)}>
                            <RotateCcw size={14} aria-hidden="true" />Repetir
                        </button>
                        {p && <span className="ch-btn ch-btn--vs">vs. {vsLabel || 'período comparado'}</span>}
                    </header>

                    <div className="ch-kpis">
                        <Kpi nombre="Ventas" n={c.ventas} antes={p?.ventas} color="var(--ch-ventas)" base={base} orden={0}
                            titulo={`${c.ventas_completo} pago completo + ${c.ventas_split} split pay`}
                            onClick={c.ventas ? abrirLista(destinos.sin_senas.por_llamada) : undefined} />
                        <Kpi nombre="Señas" n={c.senas} antes={p?.senas} color="var(--ch-senas)" base={base} orden={1}
                            titulo="Señas sin completar"
                            onClick={c.senas ? abrirLista(destinos.solo_senas.por_llamada) : undefined} />
                        <Kpi nombre="No cerradas" n={c.no_cerradas?.num} antes={p?.no_cerradas?.num} color="var(--ch-nc)" mejorBaja base={base} orden={2}
                            titulo="Asistieron y no compraron ni dejaron seña"
                            onClick={c.no_cerradas?.num ? (onVerNoCerradas || abrirLista(destinos.no_cerradas)) : undefined} />
                    </div>

                    <div className="ch-pn ch-oferta ch-fu" style={{ animationDelay: '.4s' }}
                        title={`Presentaron la oferta en ${c.presentaciones} de ${c.asistieron} llamadas con show up`}>
                        <div className="ch-oferta-row">
                            <span className="ch-eb">Oferta</span><b className="ch-of-n">{c.presentaciones}</b>
                            <span className="ch-mu ch-of-base">de {plural(c.asistieron, 'persona', 'personas')} que se presentaron</span>
                            <b className="ch-of-p"><Cuenta valor={oferta} />{oferta != null && '%'}</b>
                            <span className="ch-of-chip"><ChipCambio actual={oferta} antes={ofertaAntes} /></span>
                        </div>
                        <div className="ch-tk">
                            <i className="ch-fill ch-gr ch-fill--oferta" style={{ width: `${oferta || 0}%`, animationDelay: '.6s' }}>
                                <i className="ch-sh" style={{ animationDelay: '1.6s' }} />
                            </i>
                        </div>
                    </div>

                    <section className="ch-sec">
                        <div className="ch-sec-h"><span className="ch-eb">Tasa de cierre</span>
                            <span className="ch-legend"><span><i style={{ background: 'var(--ch-ventas)' }} />Ventas</span><span><i style={{ background: 'var(--ch-senas)' }} />+ Señas</span></span>
                        </div>
                        <div className="ch-rings">
                            <Anillo nombre="Por persona" orden={0} ventas={c.ventas} senas={c.senas} base={base} irA={irA}
                                destino={destinos.sin_senas.por_llamada}
                                ayuda="Sobre todas las personas con una llamada en el período, también las que no se presentaron. Cada lead cuenta una vez."
                                antes={p ? { ventas: p.ventas, base: previoAgendas } : null} />
                            <Anillo nombre="Se presentaron" orden={1} ventas={c.ventas} senas={c.senas} base={c.asistieron} irA={irA}
                                destino={destinos.sin_senas.por_llamada}
                                ayuda="Sobre las personas que se presentaron a alguna de sus llamadas."
                                antes={p ? { ventas: p.ventas, base: p.asistieron } : null} />
                            <Anillo nombre="Por presentación" orden={2} ventas={c.ventas} senas={c.senas} base={c.presentaciones} irA={irA}
                                destino={destinos.sin_senas.por_presentacion}
                                ayuda="Sobre las personas a las que se les presentó la oferta."
                                antes={p ? { ventas: p.ventas, base: p.presentaciones } : null} />
                        </div>
                    </section>

                    {(porCanal || filasLlamada.length > 0) && <div className="ch-hr" />}

                    <section className="ch-split">
                        {porCanal && (
                            <div className="ch-group"><span className="ch-eb">Origen</span>
                                {CANALES.map((k, j) => porCanal[k.clave] && (
                                    <Fila key={k.clave} nombre={k.nombre} d={porCanal[k.clave]} p={previoCanal?.[k.clave]} demora={1.3 + j * 0.1} unidad={['persona', 'personas']}
                                        titulo={`${k.nombre}: ${porCanal[k.clave].ventas} ventas y ${porCanal[k.clave].senas} señas de ${porCanal[k.clave].asistieron} personas que se presentaron`} />
                                ))}
                            </div>
                        )}
                        {filasLlamada.length > 0 && (
                            <div className="ch-group"><span className="ch-eb">Llamada</span>
                                {filasLlamada.map((f, j) => (
                                    <Fila key={f.clave} nombre={f.nombre} d={f.d} p={f.p} demora={1.4 + j * 0.1}
                                        titulo={`${f.largo}: ${f.d.ventas} ventas y ${f.d.senas} señas de ${f.d.asistieron} llamadas con show up`}
                                        onClick={onVerLlamada ? () => onVerLlamada('asistieron', `Asistieron · ${f.largo}`, { llamada: f.clave }) : null} />
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </section>
        </div>
    );
};

export default CierreComercial;
