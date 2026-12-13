// El riel de Seguir (Mario, 13/12/2026: «el objetivo lo puedes poner en el sidebar… estadísticas de seguimiento,
// hechos, pendientes, posibles cobros, cash collected posible por señas, por cuotas»). Cuatro bloques: el objetivo
// del día, lo pendiente por pestaña, la plata que se puede cobrar y el pool sin fecha. Todo lleva a su pestaña.
import { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { TIPOS, money } from './seguimientosPiezas';

const quieto = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// La cifra cuenta hasta su valor al entrar y cada vez que cambia.
export const useCuenta = (valor, ms = 700) => {
    const [v, setV] = useState(quieto ? valor : 0);
    const desde = useRef(0);
    useEffect(() => {
        if (quieto) return undefined;
        const ini = desde.current, t0 = performance.now();
        let id;
        const paso = (t) => {
            const p = Math.min(1, (t - t0) / ms);
            setV(ini + (valor - ini) * (1 - (1 - p) ** 3));
            if (p < 1) id = requestAnimationFrame(paso); else desde.current = valor;
        };
        id = requestAnimationFrame(paso);
        return () => cancelAnimationFrame(id);
    }, [valor, ms]);
    return quieto ? valor : v;
};

/** Las tres clases de cobro, con su color (validado para daltonismo sobre fondo oscuro) y en orden fijo. */
export const CLASES_COBRO = [
    { clave: 'sena', label: 'Señas', color: '#FF3FA4' },
    { clave: 'nuevas', label: 'Cuotas sin pagos', color: '#C4912A' },
    { clave: 'pagando', label: 'Cuotas con pagos', color: '#3B82F6' },
];

const R = 30, C = 2 * Math.PI * R;
function Objetivo({ goal }) {
    const pct = Math.max(0, Math.min(100, goal.pct || 0));
    const hechos = useCuenta(goal.hechos || 0);
    return (
        <section className="rail-sec rs-obj" aria-label={`Objetivo del día: ${goal.hechos} de ${goal.meta} seguimientos`}>
            <svg viewBox="0 0 72 72" className="rs-anillo" aria-hidden="true">
                <defs>
                    <linearGradient id="rs-g" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#FF3FA4" /><stop offset="55%" stopColor="#8B5CF6" /><stop offset="100%" stopColor="#3B82F6" />
                    </linearGradient>
                </defs>
                <circle cx="36" cy="36" r={R} className="rs-anillo__riel" />
                <circle cx="36" cy="36" r={R} className="rs-anillo__arco" stroke="url(#rs-g)"
                    strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} transform="rotate(-90 36 36)" />
            </svg>
            <div className="rs-obj__txt">
                <h3 className="rail-h">Objetivo de hoy</h3>
                <p className="rail-cifra"><b>{Math.round(hechos)}</b><span>de {goal.meta}</span></p>
                <p className="rs-nota">{goal.faltan > 0 ? `Faltan ${goal.faltan}` : 'Cumplido'}</p>
            </div>
        </section>
    );
}

function Pendientes({ pendientes, tab, onTab }) {
    const max = Math.max(1, ...Object.values(pendientes).map(p => p.atrasados + p.hoy));
    return (
        <section className="rail-sec">
            <h3 className="rail-h">Pendientes</h3>
            <ul className="rs-filas">
                {Object.keys(TIPOS).map((t, i) => {
                    const T = TIPOS[t], p = pendientes[t], n = p.atrasados + p.hoy;
                    return (
                        <li key={t}>
                            <button type="button" className={`rs-fila rs-fila--${T.cls}`} aria-current={tab === t || undefined} onClick={() => onTab(t)}
                                title={`${p.atrasados} atrasados · ${p.hoy} al día`} style={{ animationDelay: `${i * 70}ms` }}>
                                <span className="rs-ico"><T.Icono size={15} aria-hidden="true" /></span>
                                <span className="rs-fila__cuerpo">
                                    <span className="rs-fila__t">{T.pestana}<b>{n}</b></span>
                                    <span className="rs-mini" aria-hidden="true" style={{ width: `${Math.max(8, (n / max) * 100)}%` }}>
                                        {p.atrasados > 0 && <i className="rs-mini__late" style={{ flexGrow: p.atrasados }} />}
                                        {p.hoy > 0 && <i className="rs-mini__hoy" style={{ flexGrow: p.hoy }} />}
                                    </span>
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
            <p className="rs-leyenda"><span><i className="rs-mini__late" />Atrasados</span><span><i className="rs-mini__hoy" />Al día</span></p>
        </section>
    );
}

function Cash({ cash, comision }) {
    const total = useCuenta(cash?.total || 0);
    const [sobre, setSobre] = useState(null);
    if (!cash) return null;
    const partes = CLASES_COBRO.map(c => ({ ...c, ...(cash.porClase[c.clave] || { monto: 0, n: 0 }) }));
    return (
        <section className="rail-sec rs-cash">
            <h3 className="rail-h" title="Lo vencido y lo que vence en 7 días, sin lo marcado como no cobrable">Cash posible</h3>
            <p className="rs-cash__total">{money(total)}</p>
            {cash.total > 0 && (
                <div className="rs-apilada" role="img" aria-label={partes.map(p => `${p.label} ${money(p.monto)}`).join(', ')}>
                    {partes.map((p, i) => p.monto > 0 && (
                        <i key={p.clave} style={{ flexGrow: p.monto, '--c': p.color, animationDelay: `${i * 90}ms`, opacity: sobre && sobre !== p.clave ? 0.35 : 1 }} />
                    ))}
                </div>
            )}
            <ul className="rs-partes">
                {partes.map(p => (
                    <li key={p.clave} style={{ '--c': p.color }} onMouseEnter={() => setSobre(p.clave)} onMouseLeave={() => setSobre(null)}
                        title={`${p.n} ${p.n === 1 ? 'cliente' : 'clientes'}`}>
                        <i aria-hidden="true" />{p.label}<small>{p.n}</small><b>{money(p.monto)}</b>
                    </li>
                ))}
            </ul>
            <dl className="rs-extra">
                {cash.vencido > 0 && <div className="rs-extra--mal"><dt>Ya vencido</dt><dd>{money(cash.vencido)}</dd></div>}
                {comision > 0 && <div title="Tu comisión estimada sobre todo lo pendiente de hoy"><dt>Tu ganancia potencial</dt><dd>{money(comision)}</dd></div>}
            </dl>
        </section>
    );
}

function SinFecha({ counts, onPool }) {
    const total = Object.keys(TIPOS).reduce((s, t) => s + (counts[t] || 0), 0);
    if (!total) return null;
    return (
        <section className="rail-sec">
            <h3 className="rail-h">Sin fecha</h3>
            <div className="rs-pool">
                {Object.keys(TIPOS).map(t => {
                    const T = TIPOS[t];
                    return (
                        <button key={t} type="button" className={`rs-pool__b rs-fila--${T.cls}`} disabled={!counts[t]} onClick={() => onPool(t)}
                            title={`${T.pestana}: ver los ${counts[t] || 0} sin fecha`} aria-label={`${T.pestana} sin fecha: ${counts[t] || 0}`}>
                            <T.Icono size={15} aria-hidden="true" /><b>{counts[t] || 0}</b><ChevronRight size={13} className="rs-pool__ir" aria-hidden="true" />
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

export default function RailSeguir({ goal, pendientes, cash, comision, poolCounts, tab, onTab, onPool }) {
    return (
        <>
            <Objetivo goal={goal} />
            <Pendientes pendientes={pendientes} tab={tab} onTab={onTab} />
            <Cash cash={cash} comision={comision} />
            <SinFecha counts={poolCounts} onPool={onPool} />
        </>
    );
}
