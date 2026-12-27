// Período de Stats y Agendas: Hoy · Ayer · Esta semana · Este mes, y «Personalizado» con los demás tramos y el
// calendario: un día suelto o un rango (primer clic el inicio, segundo el final; el mismo día dos veces es ese
// día). Se puede mirar hasta 180 días atrás.

import { useEffect, useRef, useState } from 'react';
import { Segmented } from '../../../../components/standard';
import { useEnPantalla } from '../../../../components/ui/useEnPantalla';
import { Icono } from '../../ui/base';
import { aIso, deIso, DIAS_ATRAS, medianoche, OTROS, RAPIDOS, sumarDias, textoTramo } from './periodo';

const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

function Calendario({ desde, hasta, periodo, onElegir, onPeriodo }) {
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
        <div ref={enPantalla} className="est-cal" role="dialog" aria-label="Período personalizado">
            <div className="est-cal-otros">
                {OTROS.map(([k, n]) => (
                    <button key={k} type="button" className="est-atajo" data-nav="" aria-pressed={periodo === k} onClick={() => onPeriodo(k)}>{n}</button>
                ))}
            </div>
            <div className="est-cal-mes">
            <div className="est-cal-cab">
                <button type="button" data-nav="" className="est-cal-flecha" aria-label="Mes anterior" disabled={!puedeAnt} onClick={() => setMes(new Date(y, m - 1, 1).getTime())}><Icono n="chevron-left" /></button>
                <b aria-live="polite">{nombreMes[0].toUpperCase() + nombreMes.slice(1)} {y}</b>
                <button type="button" data-nav="" className="est-cal-flecha" aria-label="Mes siguiente" disabled={!puedeSig} onClick={() => setMes(new Date(y, m + 1, 1).getTime())}><Icono n="chevron-right" /></button>
            </div>
            <div className="est-cal-sem" aria-hidden="true">{SEMANA.map((x, i) => <span key={i}>{x}</span>)}</div>
            <div className="est-cal-grid" key={mes} onMouseLeave={() => setSobre(null)}>
                {dias.map(t => {
                    const fuera = new Date(t).getMonth() !== m, off = t > hoy || t < minimo;
                    const en = a != null && t >= a && t <= b, punta = t === a || t === b;
                    const cls = ['est-dia', fuera && 'fuera', t === hoy && 'hoy', en && 'en', punta && 'punta', t === a && 'ini', t === b && 'fin'].filter(Boolean).join(' ');
                    return (
                        <button key={t} type="button" data-nav="" className={cls} disabled={off} aria-pressed={punta}
                            aria-label={new Date(t).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}
                            onMouseEnter={() => setSobre(t)} onClick={() => elegir(t)}>
                            <span>{new Date(t).getDate()}</span>
                        </button>
                    );
                })}
            </div>
            <p className="est-cal-ayuda" aria-live="polite">{inicio != null ? 'Elegí el último día' : ''}</p>
            </div>
        </div>
    );
}

export default function FiltroPeriodo({ st, onChange }) {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    const rapido = RAPIDOS.some(x => x[0] === st.periodo), rango = st.periodo === 'rango' && st.desde && st.hasta;
    const otro = OTROS.find(x => x[0] === st.periodo);

    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false); };
        const escape = (e) => { if (e.key === 'Escape') setAbierto(false); };
        document.addEventListener('pointerdown', fuera);
        document.addEventListener('keydown', escape);
        return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', escape); };
    }, [abierto]);

    const propio = rango ? textoTramo(deIso(st.desde), sumarDias(deIso(st.hasta), 1)) : otro ? otro[1] : 'Personalizado';
    const opciones = [
        ...RAPIDOS.map(([value, label]) => ({ value, label })),
        { value: 'otro', icon: <Icono n="calendar" s={14} />, label: propio, props: { 'aria-expanded': abierto, 'aria-haspopup': 'dialog', 'aria-label': propio } },
    ];
    const cerrarCon = (parcial) => { setAbierto(false); onChange(parcial); };

    return (
        <div className="est-per" ref={caja}>
            <Segmented label="Período" value={rapido ? st.periodo : 'otro'} options={opciones} itemProps={{ 'data-nav': '' }}
                onChange={v => { if (v === 'otro') setAbierto(x => !x); else cerrarCon({ periodo: v }); }} />
            {abierto && (
                <Calendario desde={rango ? st.desde : null} hasta={rango ? st.hasta : null} periodo={st.periodo}
                    onPeriodo={k => cerrarCon({ periodo: k })} onElegir={(desde, hasta) => cerrarCon({ periodo: 'rango', desde, hasta })} />
            )}
        </div>
    );
}
