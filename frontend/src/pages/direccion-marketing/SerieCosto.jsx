import { useState } from 'react';
import { CifraConCuenta, Panel } from '../../components/standard';
import { formatear } from '../admin/marketing/anuncios/metricas';
import { SETTING } from '../admin/marketing/todos/comparacion';

const W = 600;
const H = 160;
const PAD = 8;
const dd = (dia) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

/**
 * Costo por lead de Setting, día a día (Mario, Estrategia 23/11: el informe diario que hacía Kerwin). La línea se dibuja
 * sola; la punteada es el promedio del período. Al pasar el mouse, el día con su gasto, sus leads y su costo.
 */
const SerieCosto = ({ serie, moneda, ver }) => {
    const [i, setI] = useState(null);
    const d = (v) => formatear(v, 'money', moneda);
    const conDato = serie.filter((x) => x.cpl != null);
    const gasto = serie.reduce((t, x) => t + x.gasto, 0);
    const leads = serie.reduce((t, x) => t + x.leads, 0);
    const prom = leads ? gasto / leads : null;
    if (conDato.length < 2) {
        return (
            <Panel className="dm-serie dm-entra">
                <div className="dm-cab"><h3 className="t-h3">Costo por lead, día a día</h3></div>
                <p className="mut t-body">Hacen falta al menos dos días con gasto y leads de Setting.</p>
            </Panel>
        );
    }
    const tope = Math.max(...conDato.map((x) => x.cpl), prom || 0) * 1.15;
    const x = (k) => PAD + (k * (W - PAD * 2)) / Math.max(1, serie.length - 1);
    const y = (v) => H - PAD - (v / tope) * (H - PAD * 2);
    // Un día sin dato corta la línea (no se inventa un costo).
    let linea = '';
    let trazando = false;
    serie.forEach((p, k) => {
        if (p.cpl == null) { trazando = false; return; }
        linea += `${trazando ? 'L' : 'M'}${x(k).toFixed(1)},${y(p.cpl).toFixed(1)}`;
        trazando = true;
    });
    const mover = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setI(Math.max(0, Math.min(serie.length - 1, Math.round(((e.clientX - r.left) / r.width) * (serie.length - 1)))));
    };
    const s = i != null ? serie[i] : null;
    return (
        <Panel className="dm-serie dm-entra">
            <div className="dm-cab">
                <h3 className="t-h3">Costo por lead de Setting, día a día</h3>
                <CifraConCuenta className="mut" onVer={(m, t) => ver({ fuentes: ['setting'], metrica: m }, t)}
                    cuenta={{ a: { t: `${d(gasto)} gastados`, m: 'gasto', titulo: 'Gasto en Meta' }, b: { t: `${formatear(leads, 'num')} leads`, m: 'leads', titulo: 'Leads' } }}>
                    {`Promedio ${d(prom)}`}
                </CifraConCuenta>
            </div>
            <div className="dm-serie__caja">
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onMouseMove={mover} onMouseLeave={() => setI(null)}
                    role="img" aria-label={`Costo por lead por día; promedio ${d(prom)}`}>
                    {prom != null && <line x1={PAD} x2={W - PAD} y1={y(prom)} y2={y(prom)} className="dm-serie__prom" />}
                    <path d={linea} className="dm-serie__linea" pathLength="1" style={{ stroke: SETTING.color }} />
                    {s && <line x1={x(i)} x2={x(i)} y1="0" y2={H} className="dm-serie__cruz" />}
                    {s?.cpl != null && <circle cx={x(i)} cy={y(s.cpl)} r="4" style={{ fill: SETTING.color }} />}
                </svg>
                {s && (
                    <div className="dm-serie__globo" style={{ left: `${(x(i) / W) * 100}%` }}>
                        <b>{dd(s.dia)}</b>
                        <span>{d(s.cpl)} por lead</span>
                        <small className="mut">{d(s.gasto)} · {formatear(s.leads, 'num')} leads</small>
                    </div>
                )}
            </div>
            <div className="dm-serie__ejes mut t-cap"><span>{dd(serie[0].dia)}</span><span>{dd(serie[serie.length - 1].dia)}</span></div>
        </Panel>
    );
};

export default SerieCosto;
