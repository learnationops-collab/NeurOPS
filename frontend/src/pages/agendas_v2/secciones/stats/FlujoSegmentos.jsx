// De qué segmento son las agendas y a qué sesión van: Alfa, A, B, C y D a la izquierda; Closing y Triage a la
// derecha; en el medio, cintas del grosor de cuántas pasaron, con puntos que corren. Tocar un segmento o una
// sesión abre esas agendas en la lista. En la vista de un closer (`sinSesion`) va solo el reparto por segmento.

import { useState } from 'react';
import { fmt } from '../../core/util';
import { nombreSegmento, SEGMENTOS, SESIONES, SIN_SEGMENTO, segmentoDe } from './clasificar';
import { useAncho, useContar } from './medir';
import { verAgendas } from './filtros';
import { Dif } from './graficos';

const ALTO = 44, GROSOR = 34;

function Contado({ v }) { return <b className="num">{useContar(v)}</b>; }

/** previas: las de la comparación, o null. */
export default function FlujoSegmentos({ agendas, previas, sinSesion = false }) {
    const [ref, W] = useAncho(240);
    const [foco, setFoco] = useState(null);
    const filas = [...SEGMENTOS, SIN_SEGMENTO].map(s => {
        const ls = agendas.filter(l => segmentoDe(l) === s);
        return { ...s, v: ls.length, closing: ls.filter(l => l.sesion === 'closing').length, triage: ls.filter(l => l.sesion === 'triage').length };
    }).filter(s => s.k !== 'sin' || s.v);
    const antes = (cual) => (previas ? previas.filter(cual).length : null);
    const total = agendas.length, H = filas.length * ALTO;
    const escala = Math.min(GROSOR / Math.max(1, ...filas.map(f => f.v)), (H - 70) / Math.max(1, total));
    const suma = { closing: filas.reduce((a, f) => a + f.closing, 0), triage: filas.reduce((a, f) => a + f.triage, 0) };

    // Los dos bloques de la derecha, repartidos en el alto; cada cinta entra debajo de la anterior.
    const alto = { closing: suma.closing * escala, triage: suma.triage * escala };
    const y0 = { closing: H * 0.27 - alto.closing / 2, triage: H * 0.75 - alto.triage / 2 };
    y0.closing = Math.max(2, y0.closing); y0.triage = Math.max(y0.closing + alto.closing + 14, Math.min(y0.triage, H - alto.triage - 2));
    const corrido = { closing: y0.closing, triage: y0.triage };
    const cintas = [];
    filas.forEach((f, i) => {
        let y = i * ALTO + ALTO / 2 - f.v * escala / 2;
        ['closing', 'triage'].forEach(s => {
            const g = f[s] * escala;
            if (!g) return;
            cintas.push({ k: f.k + s, seg: f.k, s, c: f.c, v: f[s], g: Math.max(1.5, g), a: y + g / 2, b: corrido[s] + g / 2 });
            y += g; corrido[s] += g;
        });
    });
    const centro = (y1, y2) => `M0 ${y1.toFixed(1)}C${(W * 0.5).toFixed(1)} ${y1.toFixed(1)},${(W * 0.5).toFixed(1)} ${y2.toFixed(1)},${W} ${y2.toFixed(1)}`;
    const apagada = (c) => foco && foco !== c.seg && foco !== c.s;
    const pct = (v) => (total ? fmt(v / total * 100, 0) : 0) + '%';

    return (
        <div className={'fs' + (sinSesion ? ' fs--solo' : '')} style={{ '--h': H + 'px', '--fila': ALTO + 'px' }} onMouseLeave={() => setFoco(null)}>
            <div className="fs-segs">
                {filas.map((f, i) => (
                    <button key={f.k} type="button" data-nav="" className="fs-seg" style={{ '--c': f.c, '--d': i * 60 + 'ms' }} disabled={!f.v}
                        aria-label={nombreSegmento(f.k) + ': ' + f.v + ' agendas, ' + pct(f.v)}
                        onMouseEnter={() => setFoco(f.k)} onFocus={() => setFoco(f.k)} onBlur={() => setFoco(null)} onClick={() => verAgendas({ lista: { seg: f.k } })}>
                        <span className={'seg-letra' + (f.k === 'Alfa' ? ' seg-letra--alfa' : '')}>{f.letra}</span>
                        <span className="fs-n">{f.k === 'sin' ? 'Sin segm.' : f.k}</span>
                        <Dif v={f.v} antes={antes(l => segmentoDe(l).k === f.k)} />
                        <span className="fs-v num">{f.v}</span>
                        <b className="fs-p num">{pct(f.v)}</b>
                        {sinSesion && <span className="fs-barra"><i style={{ width: (total ? f.v / total * 100 : 0) + '%' }} /></span>}
                    </button>
                ))}
            </div>
            {!sinSesion && (
                <>
                    <div className="fs-medio" ref={ref}>
                        <svg width={W} height={H} aria-hidden="true">
                            {cintas.map((c, i) => (
                                <g key={c.k} className={'fs-cinta' + (apagada(c) ? ' fs-cinta--off' : '')} style={{ '--c': c.c, '--d': 200 + i * 70 + 'ms' }}
                                    data-tip={(c.seg === 'sin' ? 'Sin segmento' : c.seg) + ' → ' + SESIONES[c.s].n + '|' + c.v + ' agendas'}>
                                    <path d={centro(c.a, c.b)} strokeWidth={c.g} pathLength="1" />
                                    {Array.from({ length: Math.min(7, Math.max(1, Math.round(c.v / Math.max(1, total) * 20))) }, (_, j, n = Math.min(7, Math.max(1, Math.round(c.v / Math.max(1, total) * 20)))) => {
                                        const corre = ((j * 37 + i * 13) % 10 / 10 - 0.45) * c.g * 0.6, dur = 3.4 + ((i * 7 + j * 3) % 5) * 0.35;
                                        return (
                                            <circle key={j} r="1.9" className="fs-punto">
                                                <animateMotion dur={dur + 's'} begin={-(j / n * dur) + 's'} repeatCount="indefinite" path={centro(c.a + corre, c.b + corre)} />
                                            </circle>
                                        );
                                    })}
                                </g>
                            ))}
                        </svg>
                    </div>
                    <div className="fs-dest">
                        {['closing', 'triage'].map(s => (
                            <button key={s} type="button" data-nav="" className={'fs-d' + (foco && foco !== s && SESIONES[foco] ? ' fs-d--off' : '')} style={{ '--c': SESIONES[s].c }} disabled={!suma[s]}
                                aria-label={SESIONES[s].n + ': ' + suma[s] + ' agendas, ' + pct(suma[s])}
                                onMouseEnter={() => setFoco(s)} onFocus={() => setFoco(s)} onBlur={() => setFoco(null)} onClick={() => verAgendas({ lista: { sesion: s } })}>
                                <span>{SESIONES[s].n}<Dif v={suma[s]} antes={antes(l => l.sesion === s)} /></span>
                                <span className="fs-d-n"><Contado v={suma[s]} /><em className="num">{pct(suma[s])}</em></span>
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
