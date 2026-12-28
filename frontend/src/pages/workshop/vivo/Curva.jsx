// La curva de la sala contra la clase anterior, minuto a minuto. Comparte el eje con las barras de la gente: una vertical es
// el mismo minuto en las dos.
import { useState } from 'react';
import { Table2 } from 'lucide-react';
import Cajon from '../cajones/Cajon';
import { Boton } from '../piezas';
import { diaCorto } from '../datos/useWorkshopDari';
import { DESDE, enMinuto, finDelEje, horaDe, pct } from '../datos/useSala';

const dia = (f) => diaCorto(f).replace(/[,.]/g, '');

export default function Curva({ datos }) {
    const [mira, setMira] = useState(null);
    const [tabla, setTabla] = useState(false);
    const { curva, anterior, pitch, taller, minuto } = datos;
    const fin = finDelEje(datos);
    const tope = Math.max(20, Math.ceil(Math.max(0, ...curva.map((p) => p[1]), anterior?.pico || 0) / 10) * 10);
    const linea = (puntos) => puntos.filter(([m]) => m >= DESDE && m <= fin).map(([m, n], i) => `${i ? 'L' : 'M'}${(pct(m, fin) * 10).toFixed(1)} ${(200 - (n / tope) * 200).toFixed(1)}`).join('');
    const mirar = (m) => setMira(Math.max(DESDE, Math.min(fin, Math.round(m))));
    const teclas = (e) => {
        const paso = { ArrowLeft: -5, ArrowRight: 5 }[e.key];
        if (paso) { e.preventDefault(); mirar((mira ?? 0) + paso); }
    };
    const a = pitch.inicio?.minuto;
    const b = pitch.fin?.minuto ?? minuto ?? datos.hasta;
    const x = mira == null ? 0 : pct(mira, fin);
    const [n, antes] = [enMinuto(curva, mira ?? 0), enMinuto(anterior?.curva, mira ?? 0)];
    const pico = Math.max(0, ...curva.map(([, c]) => c));
    return (
        <div className="cur">
            <div className="cur-l">
                <span className="f"><i style={{ background: 'var(--mg)' }} />{minuto != null ? 'Hoy' : dia(taller.fecha)}</span>
                {anterior && <span className="f t2"><i style={{ background: 'repeating-linear-gradient(90deg, var(--sr0) 0 5px, transparent 5px 8px)' }} />{dia(anterior.fecha)}</span>}
                <Boton tono="g" className="flaco" Icono={Table2} onClick={() => setTabla(true)}>Ver números</Boton>
            </div>
            <div className="k-cv" tabIndex={0} role="img" aria-label={`Personas en la sala minuto a minuto, pico de ${pico}. Con las flechas se recorre.`}
                onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); mirar(DESDE + ((e.clientX - r.left) / r.width) * (fin - DESDE)); }}
                onPointerLeave={() => setMira(null)} onBlur={() => setMira(null)} onKeyDown={teclas}>
                <svg className="g" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
                    {a != null && <rect x={pct(a, fin) * 10} y="0" width={Math.max(3, (pct(b, fin) - pct(a, fin)) * 10)} height="200" fill="rgba(255,255,255,.1)" />}
                    <line x1="0" x2="1000" y1="200" y2="200" stroke="rgba(255,255,255,.25)" vectorEffect="non-scaling-stroke" />
                    <line x1="0" x2="1000" y1="100" y2="100" stroke="rgba(255,255,255,.1)" vectorEffect="non-scaling-stroke" />
                    {anterior && <path d={linea(anterior.curva)} fill="none" stroke="var(--sr0)" strokeWidth="2" strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />}
                    <path d={linea(curva)} fill="none" stroke="var(--mg)" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </svg>
                {a != null && <span className="sm cv-p" style={{ left: `${pct(a, fin)}%` }}>Pitch</span>}
                {[0, 30, 60, 90, 120, 150].filter((m) => m <= fin - 5).map((m) => <span key={m} className="k-x" style={{ left: `${pct(m, fin)}%` }}>{horaDe(taller.inicio_at, m)}</span>)}
                {mira != null && (
                    <><i className="hl" style={{ left: `${x}%` }} />
                        <span className="tip" style={x > 65 ? { right: `${101 - x}%` } : { left: `${x + 1}%` }}>{horaDe(taller.inicio_at, mira)}{n != null && `  ${n} personas`}{antes != null && <small>{antes} la anterior</small>}</span></>
                )}
            </div>
            <div className="cur-t t2" aria-hidden="true"><span>{tope}</span><span>{tope / 2}</span><span>0</span></div>
            {tabla && <Numeros datos={datos} fin={fin} onCerrar={() => setTabla(false)} />}
        </div>
    );
}

function Numeros({ datos: { curva, anterior, taller }, fin, onCerrar }) {
    const filas = [];
    for (let m = -10; m <= fin; m += 5) filas.push([m, enMinuto(curva, m), enMinuto(anterior?.curva, m)]);
    return (
        <Cajon titulo="Cada 5 minutos" onCerrar={onCerrar}>
            <table className="k-tb">
                <thead><tr><th scope="col">Hora</th><th scope="col">{dia(taller.fecha)}</th>{anterior && <th scope="col">{dia(anterior.fecha)}</th>}</tr></thead>
                <tbody>{filas.filter(([, x, y]) => x != null || y != null).map(([m, x, y]) => <tr key={m}><th scope="row">{horaDe(taller.inicio_at, m)}</th><td>{x ?? ''}</td>{anterior && <td>{y ?? ''}</td>}</tr>)}</tbody>
            </table>
        </Cajon>
    );
}
