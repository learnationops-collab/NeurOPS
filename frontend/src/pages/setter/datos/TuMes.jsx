// Tu mes: un calendario con las agendas de cada día (el color, cuántas) y el mejor día con borde dorado. Debajo,
// los últimos «Win del día» del reporte. Un día abre sus agendas.
import { Tarjeta } from './Piezas';
import { deIso, diaLargo, porDia } from './calculos';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ALFA = [0.06, 0.14, 0.3, 0.55, 0.85];

export default function TuMes({ ag, dias, canal, wins, onAbrir }) {
    const V = porDia(ag, 'agendas', canal, dias);
    const de = Object.fromEntries(dias.map((d, i) => [d, V[i]]));
    const tope = Math.max(...V, 0);
    const mejor = tope ? dias[V.indexOf(tope)] : null;
    // De lunes de la primera semana al domingo de la última (un período de un mes, el mes entero).
    const a = deIso(dias[0]), b = deIso(dias[dias.length - 1]);
    const ini = a.getMonth() === b.getMonth() ? new Date(a.getFullYear(), a.getMonth(), 1) : a;
    const fin = a.getMonth() === b.getMonth() ? new Date(b.getFullYear(), b.getMonth() + 1, 0) : b;
    const celdas = [];
    for (let i = 0; i < (ini.getDay() + 6) % 7; i++) celdas.push(<span key={`x${i}`} className="md-cel md-cel--x" />);
    for (let d = new Date(ini); d <= fin; d.setDate(d.getDate() + 1)) {
        const k = iso(d), n = de[k];
        if (n == null) {
            celdas.push(<span key={k} className="md-cel md-cel--fuera">{d.getDate()}</span>);
            continue;
        }
        const al = ALFA[Math.min(4, tope > 4 ? Math.ceil((n / tope) * 4) : n)];
        celdas.push(
            <button key={k} type="button" className={`md-cel${k === mejor ? ' md-cel--mejor' : ''}`} onClick={() => onAbrir('agendas', { dia: k })}
                style={{ background: `color-mix(in srgb,var(--md-ag) ${Math.round(al * 100)}%,transparent)` }}
                aria-label={`${diaLargo(k)}: ${n} ${n === 1 ? 'agenda' : 'agendas'}`}>
                <span>{d.getDate()}</span><b className="num">{n}</b>
            </button>,
        );
    }
    return (
        <Tarjeta titulo="Tu mes" ayuda="El color es cuántas agendas sacaste cada día. Con borde dorado, tu mejor día.">
            <div className="md-cal">
                {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, i) => <span key={i} className="md-dn">{x}</span>)}
                {celdas}
            </div>
            <div className="md-escala">Menos {[10, 30, 55, 85].map((p) => <i key={p} style={{ background: `color-mix(in srgb,var(--md-ag) ${p}%,transparent)` }} />)} Más</div>
            {wins?.length > 0 && (
                <div className="md-wins">
                    {wins.map((w) => (
                        <div key={`${w.fecha}-${w.texto}`} className="md-win">
                            <span>🏆 {w.fecha.slice(8, 10)}/{w.fecha.slice(5, 7)}</span><div>{w.texto}</div>
                        </div>
                    ))}
                </div>
            )}
        </Tarjeta>
    );
}
