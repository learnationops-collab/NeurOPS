import { useRef, useState } from 'react';
import { nombreDia } from '../../../comercial/components/variabilidad/estadisticos';
import { diaConSemana } from '../../../comercial/components/variabilidad/formato';

const acotar = (x) => Math.min(1, Math.max(0, x));

/** El día bajo el mouse: en Barras, la columna; en Curva, el punto más cercano. */
export const diaBajo = (rel, n, modo) => (modo === 'curva'
    ? Math.round(acotar(rel) * (n - 1))
    : Math.min(n - 1, Math.max(0, Math.floor(acotar(rel) * n))));
export const xDe = (i, n, modo) => (modo === 'curva' ? (n > 1 ? i / (n - 1) : 0.5) : (i + 0.5) / n);

/**
 * La tendencia hasta el día `i`: la pendiente de los últimos cinco días (mínimos cuadrados) sobre su promedio. Más de 4%
 * por día, subiendo; menos de −4%, bajando. En un % la pendiente va en puntos: más de 1 punto por día.
 */
export const tendencia = (vals, i, esPct) => {
    const desde = Math.max(0, i - 4);
    const tramo = vals.slice(desde, i + 1).map((v, k) => [k, v ?? 0]);
    if (tramo.length < 3) return null;
    const mx = tramo.reduce((a, [x]) => a + x, 0) / tramo.length;
    const my = tramo.reduce((a, [, y]) => a + y, 0) / tramo.length;
    const num = tramo.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0);
    const den = tramo.reduce((a, [x]) => a + (x - mx) ** 2, 0);
    const pendiente = den ? num / den : 0;
    const rel = esPct ? pendiente : my ? pendiente / Math.abs(my) : 0;
    const umbral = esPct ? 1 : 0.04;
    return { sube: rel > umbral, baja: rel < -umbral, dias: tramo.length };
};

/** El detalle de un día: lo que se lee al pasar el mouse por el gráfico grande. */
export const DetalleDia = ({ i, m, dias, vals, refVals, refNombre, cuenta, pasados, valor, delta }) => {
    const v = vals[i];
    const antes = i > 0 ? vals[i - 1] : null;
    const ref = refVals ? refVals[i] : null;
    const t = tendencia(vals.slice(0, pasados), Math.min(i, pasados - 1), m.unidad === '%');
    const pasados_ = vals.slice(0, pasados);
    const maxV = Math.max(...pasados_), minV = Math.min(...pasados_);
    const mejor = m.mejor === 'bajo' ? minV : maxV;
    const peor = m.mejor === 'bajo' ? maxV : minV;
    const futuro = i >= pasados;
    return (
        <>
            <span className="mkc-globo-dia">{diaConSemana(dias[i], nombreDia(dias[i]))}</span>
            {futuro ? <span className="mkc-globo-linea mut40">Todavía no pasó</span> : (
                <>
                    <span className="mkc-globo-v num" style={{ color: `var(--${m.tone})` }}>
                        {valor(m, v)}
                        {pasados_.length > 2 && v === mejor && v !== peor && <em className="mkc-globo-tag mkc-globo-tag--bien">mejor día</em>}
                        {pasados_.length > 2 && v === peor && v !== mejor && <em className="mkc-globo-tag mkc-globo-tag--mal">peor día</em>}
                    </span>
                    {cuenta && <span className="mkc-globo-linea mut40 num">{cuenta}</span>}
                    {antes !== null && delta(m, v, antes, 'el día anterior')}
                    {ref !== null && ref !== undefined && delta(m, v, ref, `${refNombre.toLowerCase()} (${valor(m, ref)})`)}
                    {t && (
                        <span className={`mkc-globo-linea mkc-tend${t.sube ? ' mkc-tend--sube' : t.baja ? ' mkc-tend--baja' : ''}`}
                            data-bueno={t.sube ? m.mejor !== 'bajo' : t.baja ? m.mejor === 'bajo' : undefined}>
                            {t.sube ? '↗ Subiendo' : t.baja ? '↘ Bajando' : '→ Estable'}
                            <small className="mut40"> · últimos {t.dias} días</small>
                        </span>
                    )}
                </>
            )}
        </>
    );
};

/**
 * La lupa sobre un gráfico: una línea guía en el día bajo el mouse y su detalle al lado. Lee la caja del gráfico
 * (`.serie-caja` en Barras, `.curva-lienzo` en Curva) para ubicar el día; en Mapa no hace nada (cada día ya es una celda).
 */
const Lupa = ({ n, modo, render, children }) => {
    const ref = useRef(null);
    const [h, setH] = useState(null);
    if (modo !== 'barras' && modo !== 'curva') return children;
    const mover = (e) => {
        const plot = ref.current?.querySelector(modo === 'curva' ? '.curva-lienzo' : '.serie-caja');
        if (!plot) return;
        const r = plot.getBoundingClientRect();
        const base = ref.current.getBoundingClientRect();
        const rel = (e.clientX - r.left) / r.width;
        if (rel < -0.03 || rel > 1.03 || e.clientY > r.bottom + 30) { setH(null); return; }
        const i = diaBajo(rel, n, modo);
        setH({ i, x: r.left - base.left + xDe(i, n, modo) * r.width, top: r.top - base.top, alto: r.height, ancho: base.width });
    };
    return (
        <div ref={ref} className="mkc-lupa" onMouseMove={mover} onMouseLeave={() => setH(null)}>
            {children}
            {h && (
                <>
                    <i className="mkc-guia" style={{ left: h.x, top: h.top, height: h.alto }} aria-hidden="true" />
                    <div className={`mkc-globo${h.x > h.ancho * 0.6 ? ' mkc-globo--izq' : ''}`} style={{ left: h.x, top: h.top + 8 }} role="status">
                        {render(h.i)}
                    </div>
                </>
            )}
        </div>
    );
};

export default Lupa;
