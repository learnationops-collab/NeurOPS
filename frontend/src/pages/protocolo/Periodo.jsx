// El período: atajos (mes actual, mes pasado, 30 días…) y el calendario para un rango a mano (primer clic el inicio,
// segundo el final). El mismo calendario de Stats de Thalamus: como desplegable en Stats y suelto dentro del filtro.
import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEnPantalla } from '../../components/ui/useEnPantalla';
import { aIso, deIso, medianoche } from '../agendas_v2/secciones/stats/periodo';
import { atajosDe, primerDia, textoDe } from './tramos';

const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** `dias`: la lista llega hasta ahí para atrás; lo de antes no se puede elegir. */
export function Calendario({ valor, onElegir, dias: tope = null }) {
    const minimo = primerDia(tope);
    const [hoy] = useState(() => medianoche(Date.now()));
    const rango = valor?.k === 'rango';
    const [mes, setMes] = useState(() => { const f = new Date(rango ? deIso(valor.hasta) : hoy); return new Date(f.getFullYear(), f.getMonth(), 1).getTime(); });
    const [inicio, setInicio] = useState(null);
    const [sobre, setSobre] = useState(null);
    const f = new Date(mes), y = f.getFullYear(), m = f.getMonth();
    const corrimiento = (new Date(y, m, 1).getDay() + 6) % 7;
    const dias = Array.from({ length: 42 }, (_, i) => new Date(y, m, 1 - corrimiento + i).getTime());
    const nombre = f.toLocaleDateString('es', { month: 'long' });
    let a = rango ? deIso(valor.desde) : null, b = rango ? deIso(valor.hasta) : null;
    if (inicio != null) { const otro = sobre ?? inicio; a = Math.min(inicio, otro); b = Math.max(inicio, otro); }
    const elegir = (t) => { if (inicio == null) setInicio(t); else onElegir({ k: 'rango', desde: aIso(Math.min(inicio, t)), hasta: aIso(Math.max(inicio, t)) }); };

    return (
        <>
            <div className="est-cal-otros">
                {atajosDe(tope).map(([k, n]) => <button key={k} type="button" className="est-atajo" aria-pressed={valor?.k === k} onClick={() => onElegir({ k })}>{n}</button>)}
            </div>
            <div className="est-cal-mes">
                <div className="est-cal-cab">
                    <button type="button" className="est-cal-flecha" aria-label="Mes anterior" disabled={minimo != null && mes <= minimo} onClick={() => setMes(new Date(y, m - 1, 1).getTime())}><ChevronLeft size={16} aria-hidden="true" /></button>
                    <b aria-live="polite">{nombre[0].toUpperCase() + nombre.slice(1)} {y}</b>
                    <button type="button" className="est-cal-flecha" aria-label="Mes siguiente" disabled={new Date(y, m + 1, 1).getTime() > hoy} onClick={() => setMes(new Date(y, m + 1, 1).getTime())}><ChevronRight size={16} aria-hidden="true" /></button>
                </div>
                <div className="est-cal-sem" aria-hidden="true">{SEMANA.map((x, i) => <span key={i}>{x}</span>)}</div>
                <div className="est-cal-grid" key={mes} onMouseLeave={() => setSobre(null)}>
                    {dias.map((t) => {
                        const en = a != null && t >= a && t <= b, punta = t === a || t === b;
                        const cls = ['est-dia', new Date(t).getMonth() !== m && 'fuera', t === hoy && 'hoy', en && 'en', punta && 'punta', t === a && 'ini', t === b && 'fin'].filter(Boolean).join(' ');
                        return (
                            <button key={t} type="button" className={cls} disabled={t > hoy || (minimo != null && t < minimo)} aria-pressed={punta}
                                aria-label={new Date(t).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}
                                onMouseEnter={() => setSobre(t)} onClick={() => elegir(t)}>
                                <span>{new Date(t).getDate()}</span>
                            </button>
                        );
                    })}
                </div>
                <p className="est-cal-ayuda" aria-live="polite">{inicio != null ? 'Elegí el último día' : ''}</p>
            </div>
        </>
    );
}

function Flotante(props) {
    return <div ref={useEnPantalla()} className="est-cal" role="dialog" aria-label="Período"><Calendario {...props} /></div>;
}

/** `valor`: {k} o {k: 'rango', desde, hasta}. */
export default function Periodo({ valor, onChange, label = 'Período' }) {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false); };
        const escape = (e) => { if (e.key === 'Escape') { e.preventDefault(); setAbierto(false); } };
        document.addEventListener('pointerdown', fuera);
        document.addEventListener('keydown', escape);
        return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', escape); };
    }, [abierto]);
    return (
        <div className="est-per pt-per" ref={caja}>
            <button type="button" className="ui-select" aria-haspopup="dialog" aria-expanded={abierto} aria-label={`${label}: ${textoDe(valor)}`} onClick={() => setAbierto((x) => !x)}>
                <span className="ui-select__icon" style={{ color: 'var(--brand-secondary)' }}><CalendarDays size={15} aria-hidden="true" /></span>
                <span className="ui-select__value">{textoDe(valor)}</span>
                <ChevronDown size={14} aria-hidden="true" />
            </button>
            {abierto && <Flotante valor={valor} onElegir={(p) => { setAbierto(false); onChange(p); }} />}
        </div>
    );
}
