// Día a día: una métrica a la vez, en barras, con el promedio y el mejor día. Con algo para comparar, la línea
// punteada es eso (el período anterior, alineado día a día desde el principio). Tocar un día abre su lista.
import { useState } from 'react';
import { Segmented } from '../../../components/standard';
import { Tarjeta, useAncho } from './Piezas';
import { diaCorto, diaLargo, porDia } from './calculos';

export const METRICAS = [
    { value: 'entrantes', label: 'Entrantes', lista: 'entrantes', c: 'var(--md-ent)' },
    { value: 'cualificados', label: 'Cualificados', lista: 'entrantes', grupos: ['cual'], c: 'var(--md-cual)' },
    { value: 'links', label: 'Links', lista: 'links', c: 'var(--md-link)' },
    { value: 'agendas', label: 'Agendas', lista: 'agendas', c: 'var(--md-ag)' },
    { value: 'seguimientos', label: 'Seguimientos', lista: 'seguimientos', c: 'var(--md-show)' },
];

export default function DiaADia({ ag, agBase, personas, dias, diasBase, canal, comparando, etiqueta, onAbrir }) {
    const [met, setMet] = useState('agendas');
    const [ref, W] = useAncho();
    const [tip, setTip] = useState(null);
    const M = METRICAS.find((x) => x.value === met);
    const V = porDia(ag, M.lista, canal, dias, M.grupos);
    const VC = comparando && agBase ? porDia(agBase, M.lista, canal, diasBase, M.grupos).map((n) => n / personas) : null;

    const H = 240, pl = 26, pr = 6, pt = 14, pb = 26;
    const max = Math.max(1, ...V, ...(VC || [])) * 1.15;
    const paso = (W - pl - pr) / Math.max(1, dias.length), bw = Math.min(22, paso * 0.55);
    const y = (v) => pt + (H - pt - pb) * (1 - v / max);
    const tot = V.reduce((a, n) => a + n, 0);
    const prom = dias.length ? tot / dias.length : 0;
    const mejor = V.indexOf(Math.max(...V));
    const step = Math.max(1, Math.ceil(max / 4));
    const cada = Math.max(1, Math.ceil(dias.length / 31));
    const marcas = [];
    for (let v = 0; v <= max; v += step) marcas.push(v);
    const pts = VC ? dias.map((_, i) => [pl + paso * (i + 0.5), y(VC[i] ?? 0)]) : null;

    return (
        <Tarjeta titulo="Día a día" ayuda="Cómo se movió cada día. Tocá un día para ver sus conversaciones."
            extra={<Segmented size="sm" value={met} onChange={setMet} label="Métrica" options={METRICAS.map(({ value, label }) => ({ value, label }))} />}>
            <svg ref={ref} className="md-dias" viewBox={`0 0 ${W || 1} ${H}`} role="img" aria-label={`${M.label} por día`}
                onMouseLeave={() => setTip(null)}>
                {W > 0 && (
                    <>
                        <defs>
                            <linearGradient id="md-bd" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0" stopColor={M.c} /><stop offset="1" stopColor={M.c} stopOpacity=".18" />
                            </linearGradient>
                        </defs>
                        {marcas.map((v) => (
                            <g key={v}>
                                <line x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} stroke="currentColor" strokeOpacity=".07" />
                                <text x={pl - 7} y={y(v) + 4} textAnchor="end" fill="currentColor" fillOpacity=".45" fontSize="10" fontWeight="700">{v}</text>
                            </g>
                        ))}
                        <line x1={pl} x2={W - pr} y1={y(prom)} y2={y(prom)} stroke="currentColor" strokeOpacity=".35" strokeDasharray="2 4" />
                        <text x={W - pr} y={y(prom) - 5} textAnchor="end" fill="currentColor" fillOpacity=".55" fontSize="10" fontWeight="800">
                            promedio {prom.toFixed(1).replace('.', ',')}
                        </text>
                        {dias.map((d, i) => {
                            const cx = pl + paso * (i + 0.5);
                            return (
                                <g key={d} className="md-col" onClick={() => onAbrir(M.lista, { dia: d, filtro: M.grupos })}
                                    onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, i })}>
                                    <rect x={cx - paso / 2} y={pt} width={paso} height={H - pt - pb} fill="transparent" />
                                    <rect x={cx - bw / 2} y={y(V[i])} width={bw} height={Math.max(0, H - pb - y(V[i]))} rx={Math.min(7, bw / 2)} fill="url(#md-bd)"
                                        stroke={i === mejor && V[i] ? 'var(--md-venta)' : undefined} strokeWidth="1.5"
                                        style={{ transformOrigin: `${cx}px ${H - pb}px`, animation: `md-subeY .7s ${Math.min(i, 30) * 25}ms var(--md-out) backwards` }} />
                                    {i % cada === 0 && (
                                        <text x={cx} y={H - 7} textAnchor="middle" fill="currentColor" fillOpacity=".55" fontSize="10" fontWeight="800">
                                            {dias.length > 31 ? diaCorto(d) : Number(d.slice(8))}
                                        </text>
                                    )}
                                </g>
                            );
                        })}
                        {pts && (
                            <>
                                <path d={pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join('')} fill="none" stroke="var(--md-cmp)" strokeWidth="2"
                                    strokeDasharray="5 4" strokeLinejoin="round" />
                                {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3" fill="var(--md-cmp)" />)}
                            </>
                        )}
                    </>
                )}
            </svg>
            {tip && (
                <div className="md-tip" role="tooltip" style={{ left: Math.min(window.innerWidth - 240, tip.x + 14), top: tip.y + 14 }}>
                    <b>{diaLargo(dias[tip.i])}</b> {M.label}: {V[tip.i]}
                    {VC && <> · <span style={{ color: 'var(--md-cmp)' }}>{etiqueta} {Math.round(VC[tip.i] ?? 0)}</span></>}
                </div>
            )}
            <div className="md-resumen-dia">
                <span>Total <b className="num">{tot}</b></span>
                {tot > 0 && <span>Mejor día <b>{diaLargo(dias[mejor])}</b> · {V[mejor]}</span>}
                <span>Promedio <b className="num">{prom.toFixed(1).replace('.', ',')}</b> por día</span>
                {VC && (
                    <span className="md-ley"><span><i style={{ background: M.c }} />Vos</span><span><i className="md-ley-cmp" />{etiqueta}</span></span>
                )}
            </div>
        </Tarjeta>
    );
}
