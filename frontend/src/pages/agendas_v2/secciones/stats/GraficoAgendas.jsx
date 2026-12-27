// Agendas en el tiempo. Se elige el corte (día, semana, mes), la forma (curva, barras, acumulado), cómo separarlas
// (segmento, persona, procedencia), contra qué comparar y si va la línea del promedio.

import { Input, IconButton, Segmented } from '../../../../components/standard';
import { colorVar } from '../../core/datos';
import { fmt } from '../../core/util';
import { HUMO_MARCA, Icono, Sx } from '../../ui/base';
import { nombreSegmento, porPersona, porProcedencia, SEGMENTOS, SIN_SEGMENTO, segmentoDe } from './clasificar';
import { Grafico } from './graficos';
import { useAncho } from './medir';
import { acumular, aIso, casilleros, corteDe, cortesDe, DIAS_ATRAS, medianoche, opcionesComparar, serieComparada, serieDe, sumarDias } from './periodo';

const H = 250, IZQ = 30, DER = 8, ARR = 22, ABA = 26;
const SEPARAR = [['', 'Sin separar', 'capas'], ['seg', 'Por segmento', 'estrella'], ['persona', 'Por persona', 'users'], ['proc', 'Por procedencia', 'funnel']];

// Las series apiladas: siempre suman el total. Más de 6 grupos: los chicos van juntos en «Otras».
function gruposDe(d, agendas, separar) {
    if (separar === 'seg') return [...SEGMENTOS, SIN_SEGMENTO].map(s => ({ n: nombreSegmento(s.k), c: s.c, de: l => segmentoDe(l) === s }));
    if (separar === 'persona') return porPersona(d, agendas).map(x => ({ n: x.p ? x.p.nombre : 'Sin asignar', c: x.p ? colorVar(x.p.color) : 'var(--idle)', de: l => (l.closer || '') === x.id }));
    if (separar === 'proc') return porProcedencia(agendas).map(x => ({ n: x.g, c: x.c, de: l => l.proc.g === x.g }));
    return [{ n: 'Agendas', c: 'var(--brand-secondary)', de: () => true }];
}
function seriesDe(d, agendas, separar, cs) {
    const gs = gruposDe(d, agendas, separar).map(g => ({ n: g.n, c: g.c, ls: agendas.filter(g.de) })).filter(g => g.ls.length || !separar);
    const chicos = gs.length > 6 ? gs.splice(5) : [];
    if (chicos.length) gs.push({ n: 'Otras', c: 'var(--idle)', ls: chicos.flatMap(g => g.ls) });
    return gs.map(g => ({ n: g.n, c: g.c, s: serieDe(g.ls, cs), v: g.ls.length }));
}

// Curva suave que no se pasa de los puntos; `inversa` la recorre de derecha a izquierda (el borde de abajo).
function suave(ps, seguir = false) {
    if (!ps.length) return '';
    let d = (seguir ? 'L' : 'M') + ps[0][0].toFixed(1) + ' ' + ps[0][1].toFixed(1);
    for (let i = 0; i < ps.length - 1; i++) {
        const a = ps[i], b = ps[i + 1], dx = (b[0] - a[0]) / 2.6;
        d += 'C' + (a[0] + dx).toFixed(1) + ' ' + a[1].toFixed(1) + ',' + (b[0] - dx).toFixed(1) + ' ' + b[1].toFixed(1) + ',' + b[0].toFixed(1) + ' ' + b[1].toFixed(1);
    }
    return d;
}

function Dibujo({ cs, series, antes, forma, promedio, hoy }) {
    const [ref, W] = useAncho(760);
    const n = cs.length, barras = forma === 'barras' || n < 2;
    const total = cs.map((_, i) => series.reduce((a, g) => a + g.s[i], 0));
    const maxDato = Math.max(1, ...total, ...(antes || []));
    const paso = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(p => maxDato / p <= 4) || Math.ceil(maxDato / 4);
    const max = Math.max(paso * Math.ceil(maxDato / paso), 4 * (maxDato <= 4 ? 1 : 0));
    const col = (W - IZQ - DER) / n;
    const x = barras ? i => IZQ + col * (i + 0.5) : i => IZQ + 4 + (W - IZQ - DER - 8) * (i / (n - 1));
    const y = v => ARR + (H - ARR - ABA) * (1 - v / max);
    const ejeY = [];
    for (let v = 0; v <= max; v += paso) ejeY.push(v);
    const cada = Math.max(1, Math.ceil(n / Math.max(3, Math.floor((W - IZQ) / 62))));
    const ancho = Math.min(46, col * 0.62), media = total.reduce((a, v) => a + v, 0) / n, unica = series.length === 1;
    let base = new Array(n).fill(0);
    const capas = series.map(g => { const abajo = base; base = base.map((v, i) => v + g.s[i]); return { ...g, abajo, arriba: base }; });
    const pico = Math.max(...total);

    return (
        <div className="ga-lienzo" ref={ref}>
            <svg className="svg-g" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={'Agendas en el período: ' + series.reduce((a, g) => a + g.v, 0)}>
                <defs>
                    <linearGradient id="gaArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="var(--brand-secondary)" stopOpacity=".36" /><stop offset="1" stopColor="var(--brand-secondary)" stopOpacity="0" />
                    </linearGradient>
                </defs>
                {ejeY.map(v => (
                    <g key={v}><line className="grilla-l" x1={IZQ} x2={W} y1={y(v)} y2={y(v)} /><text x={IZQ - 8} y={y(v) + 3.5} textAnchor="end">{v}</text></g>
                ))}
                {barras && antes && antes.map((v, i) => v > 0 && <rect key={'a' + i} className="ga-antes-b" x={x(i) - ancho * 0.72} width={ancho * 1.44} y={y(v)} height={y(0) - y(v)} rx="5" />)}
                {barras && capas.map((g, j) => g.s.map((v, i) => v > 0 && (
                    <rect key={j + '-' + i} className="ga-barra" x={x(i) - ancho / 2} width={ancho} y={y(g.arriba[i]) + (j < capas.length - 1 ? 1 : 0)}
                        height={Math.max(1.5, y(g.abajo[i]) - y(g.arriba[i]) - (unica ? 0 : 1))} rx={Math.min(4, ancho / 3)} fill={g.c} style={{ '--d': Math.min(500, i * 22) + 'ms' }} />
                )))}
                {!barras && capas.map((g, j) => {
                    const sup = g.arriba.map((v, i) => [x(i), y(v)]), inf = g.abajo.map((v, i) => [x(i), y(v)]).reverse();
                    return (
                        <g key={j} style={{ '--d': j * 90 + 'ms' }}>
                            <path className="lg-area" d={suave(sup) + suave(inf, true) + 'Z'} fill={unica ? 'url(#gaArea)' : g.c} fillOpacity={unica ? 1 : 0.5} />
                            <path className="lg-linea" d={suave(sup)} fill="none" stroke={g.c} strokeWidth={unica ? 2.5 : 2} strokeLinejoin="round" strokeLinecap="round" pathLength="1" />
                        </g>
                    );
                })}
                {!barras && antes && <path className="ga-antes" d={suave(antes.map((v, i) => [x(i), y(v)]))} />}
                {promedio && forma !== 'acumulado' && (
                    <g className="ga-prom"><line x1={IZQ} x2={W} y1={y(media)} y2={y(media)} /><text x={W - 2} y={y(media) - 6} textAnchor="end">promedio {fmt(media, 1)}</text></g>
                )}
                {barras && n <= 31 && col > 15 && total.map((v, i) => v > 0 && <text key={'n' + i} className="ga-num" x={x(i)} y={y(v) - 6} textAnchor="middle">{v}</text>)}
                {!barras && total.map((v, i) => (i === n - 1 || (forma !== 'acumulado' && v === pico && total.indexOf(pico) === i)) && (
                    <g key={'p' + i}><circle className="lg-ult" cx={x(i)} cy={y(v)} r="4.5" />
                        <text className="ga-num" x={x(i)} y={(i === n - 1 && i && total[i - 1] > v ? Math.min(y(v), y(total[i - 1])) - 5 : y(v)) - 11} textAnchor={i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle'}>{v}{i === n - 1 && hoy ? ' hoy' : ''}</text></g>
                ))}
                {cs.map((c, i) => i % cada === 0 && <text key={'e' + i} x={x(i)} y={H - 6} textAnchor={!barras && i === 0 ? 'start' : !barras && i === n - 1 ? 'end' : 'middle'}>{c.eje}</text>)}
                {cs.map((c, i) => (
                    <g key={'h' + i} className="lg-hit" data-tip={c.nombre + '|' + total[i] + (total[i] === 1 ? ' agenda' : ' agendas') + (antes ? ' · antes ' + antes[i] : '')
                        + (unica ? '' : '\n' + capas.filter(g => g.s[i]).map(g => g.n + ' ' + g.s[i]).join('\n'))}>
                        <rect x={barras ? x(i) - col / 2 : x(i) - (W - IZQ) / n / 2} y="0" width={barras ? col : (W - IZQ) / n} height={H} fill="transparent" />
                        <line className="lg-cruz" x1={x(i)} x2={x(i)} y1={ARR} y2={y(0)} />
                        {!barras && <circle className="lg-pt" cx={x(i)} cy={y(total[i])} r="4.5" />}
                    </g>
                ))}
            </svg>
        </div>
    );
}

export default function GraficoAgendas({ d, st, setEst, r, comp, agendas, previas, ahora, cm }) {
    const corte = corteDe(st.ver, r), cs = casilleros(r, corte), acum = st.forma === 'acumulado';
    const separar = cm && st.separar === 'persona' ? '' : st.separar;
    let series = seriesDe(d, agendas, separar, cs), antes = serieComparada(previas, cs, r, comp);
    if (acum) { series = series.map(g => ({ ...g, s: acumular(g.s) })); antes = antes && acumular(antes); }
    const cortes = cortesDe(r), n = { hora: 'hora', dia: 'día', semana: 'semana', mes: 'mes' }[corte];
    const compOps = opcionesComparar(r), comparar = compOps.some(o => o[0] === st.comp) ? st.comp : 'antes';
    const hoy0 = medianoche(ahora);
    return (
        <Grafico t={'Agendas por ' + n} ancho aura={HUMO_MARCA} extra={(
            <div className="ga-conf">
                {cortes.length > 1 && <Segmented size="sm" label="Ver por" itemProps={{ 'data-nav': '' }} value={corte} onChange={v => setEst({ ver: v })} options={cortes.map(([value, label]) => ({ value, label }))} />}
                <Segmented size="sm" label="Tipo de gráfico" itemProps={{ 'data-nav': '' }} value={st.forma} onChange={v => setEst({ forma: v })}
                    options={[['curva', 'Curva', 'onda'], ['barras', 'Barras', 'barras'], ['acumulado', 'Acumulado', 'sube-linea']].map(([value, label, ico]) => ({ value, label: <span className="ga-lbl">{label}</span>, icon: <Icono n={ico} s={14} />, props: { 'aria-label': label, 'data-tip': label } }))} />
                <Sx sm nav label="Separar" valor={separar} onChange={v => setEst({ separar: v })} opciones={SEPARAR.filter(x => !cm || x[0] !== 'persona').map(([v, nom, icono]) => ({ v, n: nom, icono }))} />
                <Sx sm nav label="Comparar" valor={comparar} onChange={v => setEst(v === 'rango' ? { comp: v, compDesde: st.compDesde || aIso(sumarDias(r.desde, -r.dias)) } : { comp: v })}
                    opciones={compOps.map(([v, nom]) => ({ v, n: nom, icono: v === 'no' ? 'x' : 'comparar' }))} />
                {comparar === 'rango' && (
                    <Input variant="date" type="date" data-nav="" aria-label="Comparar desde" value={st.compDesde} min={aIso(sumarDias(hoy0, -DIAS_ATRAS))} max={aIso(hoy0)}
                        onChange={e => { if (e.target.value) setEst({ compDesde: e.target.value }); }} />
                )}
                <IconButton size="sm" data-nav="" pressed={!!st.promedio} label="Línea del promedio" data-tip="Línea del promedio" icon={<Icono n="promedio" s={15} />} onClick={() => setEst({ promedio: !st.promedio })} />
            </div>
        )}>
            <Dibujo key={[corte, st.forma, separar, st.periodo].join()} cs={cs} series={series} antes={antes} forma={st.forma} promedio={st.promedio} hoy={r.hoy && corte === 'dia'} />
            {(series.length > 1 || separar || antes) && (
                <div className="ga-ley">
                    {(series.length > 1 || separar) && series.map(g => <span key={g.n} style={{ '--c': g.c }}><i />{g.n}<b className="num">{g.v}</b></span>)}
                    {antes && <span className="ley-pun"><i />{comp.texto.replace(/^vs /, '')}<b className="num">{previas.length}</b></span>}
                </div>
            )}
        </Grafico>
    );
}
