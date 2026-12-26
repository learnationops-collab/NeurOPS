// La curva de la clase contra la anterior (ADR-W652). Comparte el eje con las barras de la lista de abajo: una vertical es
// el mismo minuto en las dos. Los números también están en una tabla cada 5 minutos.
import { useEffect, useRef, useState } from 'react';
import { diaCorto } from './useWorkshopDari';
import { DESDE, enMinuto, finDelEje, horaDe, pct } from './useSala';

const ALTO = 210;
const ARRIBA = 24;
const ABAJO = 26;

function useAncho() {
    const ref = useRef(null);
    const [ancho, setAncho] = useState(600);
    useEffect(() => {
        const el = ref.current;
        const medir = () => { if (el.clientWidth) setAncho(el.clientWidth); };
        medir();
        const ojo = new ResizeObserver(medir);
        ojo.observe(el);
        return () => ojo.disconnect();
    }, []);
    return [ref, ancho];
}

export default function CurvaSala({ datos }) {
    const [ref, ancho] = useAncho();
    const [mira, setMira] = useState(null);
    const { curva, anterior, pitch, taller, minuto } = datos;
    const fin = finDelEje(datos);
    const tope = Math.max(20, Math.ceil(Math.max(...curva.map((p) => p[1]), anterior?.pico || 0) / 20) * 20);
    const x = (m) => (pct(m, fin) / 100) * ancho;
    const y = (n) => ARRIBA + (ALTO - ARRIBA - ABAJO) * (1 - n / tope);
    const linea = (puntos) => puntos.filter(([m]) => m >= DESDE && m <= fin).map(([m, n], i) => `${i ? 'L' : 'M'}${x(m).toFixed(1)} ${y(n).toFixed(1)}`).join('');
    const horas = [0, 30, 60, 90, 120, 150].filter((m, i) => m <= fin - 5 && (ancho > 420 || i % 2 === 0));
    const inicioPitch = pitch.inicio?.minuto;
    const hastaPitch = pitch.fin?.minuto ?? minuto ?? datos.hasta;
    const hoy = minuto != null ? 'Hoy' : diaCorto(taller.fecha);

    const mirar = (m) => setMira(Math.max(DESDE, Math.min(fin, Math.round(m))));
    const teclas = (e) => {
        const paso = { ArrowLeft: -5, ArrowRight: 5 }[e.key];
        if (paso) { e.preventDefault(); mirar((mira ?? 0) + paso); }
    };
    const n = mira == null ? null : enMinuto(curva, mira);
    const antes = mira == null ? null : enMinuto(anterior?.curva, mira);
    const derecha = mira != null && x(mira) > ancho - 150;

    return (
        <div className="sl-graf">
            <div className="sl-ley">
                <span><i className="sl-hoy" />{hoy}</span>
                {anterior && <span><i className="sl-antes" />{diaCorto(anterior.fecha)}</span>}
            </div>
            <div className="sl-plot" ref={ref} tabIndex={0} role="img" aria-label="Personas en la sala minuto a minuto. Los números están en la tabla de abajo."
                onPointerMove={(e) => mirar(DESDE + ((e.clientX - e.currentTarget.getBoundingClientRect().left) / ancho) * (fin - DESDE))}
                onPointerLeave={() => setMira(null)} onBlur={() => setMira(null)} onKeyDown={teclas}>
                <svg aria-hidden="true" width={ancho} height={ALTO}>
                    {inicioPitch != null && (
                        <>
                            <rect className="sl-banda" x={x(inicioPitch)} y={ARRIBA} width={Math.max(2, x(hastaPitch) - x(inicioPitch))} height={ALTO - ARRIBA - ABAJO} />
                            <text x={x(inicioPitch)} y={ARRIBA - 9} textAnchor={x(inicioPitch) > ancho - 40 ? 'end' : 'start'}>Pitch</text>
                        </>
                    )}
                    {[0, tope / 2, tope].map((v) => (
                        <g key={v}><line className="sl-guia" x1={0} x2={ancho} y1={y(v)} y2={y(v)} /><text x={ancho + 8} y={y(v) + 4}>{v}</text></g>
                    ))}
                    {horas.map((m) => <text key={m} x={x(m)} y={ALTO - 6} textAnchor="middle">{horaDe(taller.inicio_at, m)}</text>)}
                    {anterior && <path className="sl-l-antes" d={linea(anterior.curva)} />}
                    <path className="sl-l-hoy" d={linea(curva)} />
                    {minuto != null && curva.length > 0 && <circle className="sl-punto" cx={x(minuto)} cy={y(curva[curva.length - 1][1])} r={5} />}
                    {mira != null && <line className="sl-cruz" x1={x(mira)} x2={x(mira)} y1={ARRIBA} y2={ALTO - ABAJO} />}
                </svg>
                {mira != null && (
                    <div className="sl-tip" style={derecha ? { right: ancho - x(mira) + 10 } : { left: x(mira) + 10 }}>
                        <b>{horaDe(taller.inicio_at, mira)}</b>
                        {n != null && <span>{hoy} <b>{n}</b></span>}
                        {antes != null && <span>{diaCorto(anterior.fecha)} <b>{antes}</b></span>}
                    </div>
                )}
            </div>
            <div />
        </div>
    );
}

export function TablaSala({ datos }) {
    const { curva, anterior, taller } = datos;
    const minutos = [];
    for (let m = -10; m <= finDelEje(datos); m += 5) minutos.push(m);
    const filas = minutos.map((m) => [m, enMinuto(curva, m), enMinuto(anterior?.curva, m)]).filter(([, a, b]) => a != null || b != null);
    return (
        <details className="sl-tabla">
            <summary>Ver los números cada 5 minutos</summary>
            <div className="tb-tabla">
                <table>
                    <thead><tr><th>Hora</th><th>{diaCorto(taller.fecha)}</th>{anterior && <th>{diaCorto(anterior.fecha)}</th>}</tr></thead>
                    <tbody>{filas.map(([m, a, b]) => <tr key={m}><td>{horaDe(taller.inicio_at, m)}</td><td>{a ?? ''}</td>{anterior && <td>{b ?? ''}</td>}</tr>)}</tbody>
                </table>
            </div>
        </details>
    );
}
