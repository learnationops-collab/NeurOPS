// Período de Stats: Hoy · 7 · 30 · 90 días y, en el calendario, un día suelto o un rango (primer clic
// el inicio, segundo el final; el mismo día dos veces es ese día). Se puede mirar hasta 180 días atrás.

import { useEffect, useRef, useState } from 'react';
import { Segmented } from '../../../../components/standard';
import { useEnPantalla } from '../../../../components/ui/useEnPantalla';
import { Icono } from '../../ui/base';
import { aIso, deIso, DIAS_ATRAS, fechaCorta, medianoche, sumarDias } from './periodo';

const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const PRESETS = [['hoy', 'Hoy'], [7, '7 días'], [30, '30 días'], [90, '90 días']];

function textoRango(desde, hasta) {
    if (!desde) return '';
    return desde === hasta ? fechaCorta(deIso(desde)) : fechaCorta(deIso(desde)) + ' – ' + fechaCorta(deIso(hasta));
}

// Atajos del calendario: [rótulo, desde, hasta] contra hoy.
function atajos(hoy) {
    const f = new Date(hoy), lunes = sumarDias(hoy, -((f.getDay() + 6) % 7));
    const mes0 = new Date(f.getFullYear(), f.getMonth(), 1).getTime(), mesAnt = new Date(f.getFullYear(), f.getMonth() - 1, 1).getTime();
    return [
        ['Ayer', sumarDias(hoy, -1), sumarDias(hoy, -1)],
        ['Esta semana', lunes, hoy],
        ['Semana pasada', sumarDias(lunes, -7), sumarDias(lunes, -1)],
        ['Este mes', mes0, hoy],
        ['Mes pasado', mesAnt, sumarDias(mes0, -1)],
    ];
}

function Calendario({ desde, hasta, onElegir }) {
    const hoy = medianoche(Date.now()), minimo = sumarDias(hoy, -DIAS_ATRAS);
    const [mes, setMes] = useState(() => { const f = new Date(hasta ? deIso(hasta) : hoy); return new Date(f.getFullYear(), f.getMonth(), 1).getTime(); });
    const [inicio, setInicio] = useState(null);   // primer clic, esperando el segundo
    const [sobre, setSobre] = useState(null);     // el día bajo el mouse, para pintar el rango
    const enPantalla = useEnPantalla();

    const f = new Date(mes), y = f.getFullYear(), m = f.getMonth();
    const corrimiento = (new Date(y, m, 1).getDay() + 6) % 7;
    const dias = Array.from({ length: 42 }, (_, i) => new Date(y, m, 1 - corrimiento + i).getTime());
    const nombreMes = f.toLocaleDateString('es', { month: 'long' });
    const puedeAnt = new Date(y, m, 0).getTime() >= minimo, puedeSig = new Date(y, m + 1, 1).getTime() <= hoy;

    let a = desde ? deIso(desde) : null, b = hasta ? deIso(hasta) : null;
    if (inicio != null) { const otro = sobre != null ? sobre : inicio; a = Math.min(inicio, otro); b = Math.max(inicio, otro); }

    const elegir = (t) => {
        if (inicio == null) { setInicio(t); return; }
        onElegir(aIso(Math.min(inicio, t)), aIso(Math.max(inicio, t)));
    };

    return (
        <div ref={enPantalla} className="est-cal" role="dialog" aria-label="Elegir días">
            <div className="est-cal-cab">
                <button type="button" className="est-cal-flecha" aria-label="Mes anterior" disabled={!puedeAnt} onClick={() => setMes(new Date(y, m - 1, 1).getTime())}><Icono n="chevron-left" /></button>
                <b aria-live="polite">{nombreMes[0].toUpperCase() + nombreMes.slice(1)} {y}</b>
                <button type="button" className="est-cal-flecha" aria-label="Mes siguiente" disabled={!puedeSig} onClick={() => setMes(new Date(y, m + 1, 1).getTime())}><Icono n="chevron-right" /></button>
            </div>
            <div className="est-cal-sem" aria-hidden="true">{SEMANA.map((x, i) => <span key={i}>{x}</span>)}</div>
            <div className="est-cal-grid" key={mes} onMouseLeave={() => setSobre(null)}>
                {dias.map(t => {
                    const fuera = new Date(t).getMonth() !== m, off = t > hoy || t < minimo;
                    const en = a != null && t >= a && t <= b, punta = t === a || t === b;
                    const cls = ['est-dia', fuera && 'fuera', t === hoy && 'hoy', en && 'en', punta && 'punta', t === a && 'ini', t === b && 'fin'].filter(Boolean).join(' ');
                    return (
                        <button key={t} type="button" className={cls} disabled={off} aria-pressed={punta}
                            aria-label={new Date(t).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}
                            onMouseEnter={() => setSobre(t)} onClick={() => elegir(t)}>
                            <span>{new Date(t).getDate()}</span>
                        </button>
                    );
                })}
            </div>
            <div className="est-cal-atajos">
                {atajos(hoy).filter(x => x[1] >= minimo).map(x => (
                    <button key={x[0]} type="button" className="est-atajo" onClick={() => onElegir(aIso(x[1]), aIso(x[2]))}>{x[0]}</button>
                ))}
            </div>
            <p className="est-cal-ayuda" aria-live="polite">{inicio != null ? 'Elegí el último día (o el mismo, para ver uno solo)' : ''}</p>
        </div>
    );
}

export default function FiltroPeriodo({ st, onChange }) {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    const rango = st.dias === 'rango' && st.desde;

    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false); };
        const escape = (e) => { if (e.key === 'Escape') setAbierto(false); };
        document.addEventListener('pointerdown', fuera);
        document.addEventListener('keydown', escape);
        return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', escape); };
    }, [abierto]);

    const opciones = [
        ...PRESETS.map(([v, n]) => ({ value: v, label: n })),
        {
            value: 'rango', icon: <Icono n="calendar" s={14} />, label: rango ? textoRango(st.desde, st.hasta) : null,
            props: { 'aria-label': rango ? 'Días: ' + textoRango(st.desde, st.hasta) : 'Elegir días', 'aria-expanded': abierto, 'data-tip': rango ? null : 'Elegir días', className: 'ui-seg__item est-per-cal' },
        },
    ];

    return (
        <div className="est-per" ref={caja}>
            <Segmented label="Período" value={rango ? 'rango' : st.dias} options={opciones} itemProps={{ 'data-nav': '' }}
                onChange={v => { if (v === 'rango') setAbierto(x => !x); else { setAbierto(false); onChange({ dias: v }); } }} />
            {abierto && (
                <Calendario desde={rango ? st.desde : null} hasta={rango ? st.hasta : null}
                    onElegir={(desde, hasta) => { setAbierto(false); onChange({ dias: 'rango', desde, hasta }); }} />
            )}
        </div>
    );
}
