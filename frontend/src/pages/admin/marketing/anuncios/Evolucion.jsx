import { useEffect, useMemo, useRef, useState } from 'react';
import { Panel, PanelCab, Tabs, Vacio } from '../../../comercial/components/PiezasAnalizar';
import { HuesosSerie } from '../esqueletos';
import { useEntrada } from '../workshop-publico/useEntrada';
import { GRANOS, MAXIMO, METRICAS, NOMBRE_GRANO, juntar, lecturaJuntas, rotuloDe, sumar } from './tramosEvolucion';
import './evolucion.css';

const GUARDADO = 'mk_evolucion';
const leer = () => {
    try {
        const g = JSON.parse(localStorage.getItem(GUARDADO)) || {};
        const claves = (g.claves || []).filter((k) => METRICAS.some((m) => m.k === k)).slice(0, MAXIMO);
        return { grano: GRANOS.some(([k]) => k === g.grano) ? g.grano : 'dia', claves: claves.length ? claves : ['gasto', 'agendas'] };
    } catch { return { grano: 'dia', claves: ['gasto', 'agendas'] }; }
};
const guardar = (x) => { try { localStorage.setItem(GUARDADO, JSON.stringify(x)); } catch { /* sin almacenamiento: vale por esta vez */ } };

const ALTO = 230;
const TECHO = 26;

/** Los tramos seguidos de una línea: donde falta el dato, se corta. */
const caminos = (puntos) => puntos.reduce((t, p) => {
    if (!p) t.push([]); else t[t.length - 1].push(p);
    return t;
}, [[]]).filter((t) => t.length);

const Grafico = ({ tramos, elegidas, grano }) => {
    const caja = useRef(null);
    const [ancho, setAncho] = useState(0);
    const [sobre, setSobre] = useState(null);
    useEffect(() => {
        const ojo = new ResizeObserver(([e]) => setAncho(Math.round(e.contentRect.width)));
        ojo.observe(caja.current);
        return () => ojo.disconnect();
    }, []);
    const clave = `${ancho > 0}-${grano}-${elegidas.map((m) => m.k).join()}-${tramos.length}`;
    const entrada = useEntrada(clave);
    const n = tramos.length;
    const paso = ancho / Math.max(n, 1);
    const barra = Math.min(54, Math.max(3, paso * 0.62));
    const x = (i) => paso * (i + 0.5);
    const max = Object.fromEntries(elegidas.map((m) => [m.k, Math.max(...tramos.map((t) => t[m.k] || 0), 0)]));
    const y = (m, v) => TECHO + (ALTO - TECHO) * (1 - (max[m.k] ? v / max[m.k] : 0));
    const [primera, ...lineas] = elegidas;
    // El valor escrito, solo cuando hay lugar: con treinta días queda en el recuadro que sigue al mouse.
    const escritos = paso >= 58;
    const cada = Math.max(1, Math.ceil((grano === 'dia' ? 40 : 84) / Math.max(paso, 1)));
    const t = sobre == null ? null : tramos[sobre];
    const mover = (e) => { const r = e.currentTarget.getBoundingClientRect(); setSobre(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / paso)))); };
    return (
        <div className="ev-grafico" ref={entrada}>
            <div className="ev-lienzo" ref={caja} style={{ height: ALTO }} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setSobre(null)}>
                {ancho > 0 && (
                    <svg width={ancho} height={ALTO} role="img" aria-label={`${elegidas.map((m) => m.rot).join(', ')} por ${NOMBRE_GRANO[grano][0]}. Cada una contra su propio máximo.`}>
                        {t && <rect className="ev-foco" x={paso * sobre} y={0} width={paso} height={ALTO} rx="8" />}
                        <line className="ev-piso" x1="0" x2={ancho} y1={ALTO - 0.5} y2={ALTO - 0.5} />
                        {tramos.map((d, i) => {
                            const v = d[primera.k];
                            if (!v) return null;
                            const alto = ALTO - y(primera, v);
                            return <rect key={d.ini} data-m="sube" data-n={i} className="ev-barra" x={x(i) - barra / 2} y={ALTO - alto} width={barra} height={alto} rx={Math.min(5, barra / 2)}
                                style={{ fill: primera.color, opacity: d.entero ? undefined : 0.45 }} />;
                        })}
                        {lineas.map((m) => {
                            const puntos = tramos.map((d, i) => (d[m.k] == null ? null : [x(i), y(m, d[m.k]), i]));
                            return (
                                <g key={m.k} style={{ '--c': m.color }}>
                                    {caminos(puntos).map((c) => <path key={c[0][2]} data-m="trazo" pathLength="1" className="ev-linea" d={`M${c.map(([a, b]) => `${a},${b}`).join(' L')}`} />)}
                                    {puntos.map((p) => p && (paso >= 14 || p[2] === sobre) && <circle key={p[2]} data-m="punto" data-n={p[2]} className="ev-punto" cx={p[0]} cy={p[1]} r={p[2] === sobre ? 5.5 : 4} />)}
                                </g>
                            );
                        })}
                        {escritos && tramos.map((d, i) => (d[primera.k] ? <text key={d.ini} className="ev-valor" x={x(i)} y={ALTO - 9}>{primera.f(d[primera.k])}</text> : null))}
                    </svg>
                )}
                {t && (
                    <div className="ev-tip" role="status" style={{ left: `clamp(90px, ${x(sobre)}px, calc(100% - 90px))` }}>
                        <b>{rotuloDe(t, grano)}{t.entero ? '' : ' · parcial'}</b>
                        {elegidas.map((m) => <span key={m.k}><i style={{ background: m.color }} />{m.rot}<strong>{m.f(t[m.k])}</strong></span>)}
                    </div>
                )}
            </div>
            <div className="ev-eje" aria-hidden="true">
                {tramos.map((d, i) => <span key={d.ini}>{i % cada === 0 ? <em>{rotuloDe(d, grano)}</em> : null}</span>)}
            </div>
        </div>
    );
};

/**
 * Evolución (Mario, 31/12/2026, ADR-W720): hasta tres métricas juntas por día, semana, quincena o mes. La primera, en barras; las
 * otras, en línea. Cada una se dibuja contra su propio máximo, sin ejes: se comparan las formas, y el valor está en su ficha y en el
 * recuadro. `dias`: los de `diasDeFuente`, o null mientras cargan. Queda guardado lo elegido.
 */
const Evolucion = ({ dias, de, sin = [] }) => {
    const [{ grano: pedido, claves }, setEleccion] = useState(leer);
    const cambiar = (x) => setEleccion((antes) => { const nuevo = { ...antes, ...x }; guardar(nuevo); return nuevo; });
    const porGrano = useMemo(() => (dias ? Object.fromEntries(GRANOS.map(([g]) => [g, juntar(dias, g)])) : null), [dias]);
    // Un grano con un solo tramo no muestra evolución: no se ofrece.
    const granos = GRANOS.filter(([g]) => g === 'dia' || !porGrano || porGrano[g].length > 1);
    const grano = granos.some(([g]) => g === pedido) ? pedido : 'dia';
    const metricas = METRICAS.filter((m) => !sin.includes(m.k));
    const elegidas = metricas.filter((m) => claves.includes(m.k));
    const total = useMemo(() => (dias?.length ? sumar(dias) : null), [dias]);
    const tocar = (k) => {
        if (claves.includes(k)) { if (elegidas.length > 1) cambiar({ claves: claves.filter((c) => c !== k) }); return; }
        const vivas = claves.filter((c) => metricas.some((m) => m.k === c));
        cambiar({ claves: [...vivas.slice(vivas.length >= MAXIMO ? 1 : 0), k] });
    };
    const tramos = porGrano?.[grano] || [];
    // Con tres, cada una contra la que sigue: inversión y agendas, agendas y ventas.
    const lecturas = porGrano ? elegidas.slice(1).map((m, i) => lecturaJuntas(tramos, [elegidas[i], m], grano)) : [];
    const vacio = porGrano && !elegidas.some((m) => tramos.some((t) => t[m.k]));
    return (
        <div className="tc"><Panel id="p-evolucion" cab={
            <PanelCab titulo="Evolución" ayuda={`Elegí hasta ${MAXIMO} métricas de ${de} para verlas juntas. La primera va en barras y las otras en línea, cada una contra su propio máximo: se comparan las formas, no las alturas. Inversión: gasto de Meta. Agendas: por la fecha en que se crearon. Ventas y cash: por la fecha del cobro, en neto. ROAS: new cash ÷ inversión. Las ventas llegan días después de la agenda: para compararlas, mirá por semana. Las barras más claras son tramos incompletos.`}>
                <Tabs valor={grano} onChange={(g) => cambiar({ grano: g })} aria="Agrupar por" ops={granos} />
            </PanelCab>
        }>
            <div className="ev-fichas" role="group" aria-label="Métricas">
                {metricas.map((m) => (
                    <button key={m.k} type="button" className="ev-ficha" aria-pressed={claves.includes(m.k)} style={{ '--c': m.color }} onClick={() => tocar(m.k)}>
                        <i data-linea={(elegidas[0]?.k !== m.k && claves.includes(m.k)) || undefined} aria-hidden="true" /><span>{m.rot}</span><b>{total ? m.f(total[m.k]) : '—'}</b>
                    </button>
                ))}
            </div>
            {!porGrano ? <HuesosSerie /> : vacio ? <Vacio texto={`Sin movimiento de ${de} en el período.`} />
                : <Grafico tramos={tramos} elegidas={elegidas} grano={grano} />}
            {lecturas.length > 0 && !vacio && <div className="sa-lectura"><b>{[...new Set(lecturas.map((l) => l.fuerte))].join(' ')}</b> {lecturas[0].resto}</div>}
        </Panel></div>
    );
};

export default Evolucion;
