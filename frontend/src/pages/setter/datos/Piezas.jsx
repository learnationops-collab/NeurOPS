// Las piezas que comparten los bloques de Mis datos: la cabecera de una tarjeta con su «?», la diferencia contra lo
// que se compara y la cifra que sube hasta su valor.
import { useEffect, useRef, useState } from 'react';

export const fmt = (n) => (n == null ? '—' : Math.round(n).toLocaleString('es-AR'));
export const fmtPct = (n) => (n == null ? '—' : `${n}%`);

// El «?»: la explicación va en el tooltip estándar (`data-tip`), no en un párrafo.
export const Ayuda = ({ titulo, texto }) => (
    <button type="button" className="md-ayuda" aria-label={`Qué muestra ${titulo}: ${texto}`} data-tip={`${titulo}|${texto}`}>?</button>
);

export const Tarjeta = ({ titulo, ayuda, extra, className = '', children, ...rest }) => (
    <section className={`md-card ${className}`} aria-label={titulo} {...rest}>
        <div className="md-card-cab">
            <div className="md-tit"><h2>{titulo}</h2>{ayuda && <Ayuda titulo={titulo} texto={ayuda} />}</div>
            {extra}
        </div>
        {children}
    </section>
);

/** ▲ 12% / ▼ 3 pts / =. `puntos`: la diferencia de dos porcentajes. Sin base, nada. */
export function Delta({ actual, base, puntos = false }) {
    if (actual == null || base == null) return null;
    if (!puntos && !base) return null;
    const d = puntos ? Math.round(actual - base) : Math.round(((actual - base) / base) * 100);
    if (d === 0) return <span className="md-delta md-delta--eq">=</span>;
    return (
        <span className={`md-delta md-delta--${d > 0 ? 'up' : 'down'}`}>
            {d > 0 ? '▲' : '▼'} {Math.abs(d)}{puntos ? ' pts' : '%'}
        </span>
    );
}

const quieto = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** La cifra que sube desde lo que mostraba hasta su valor. */
export function Cuenta({ valor }) {
    const [v, setV] = useState(quieto() ? valor : 0);
    const desde = useRef(0);
    useEffect(() => {
        if (quieto()) { setV(valor); return undefined; }
        const ini = desde.current, t0 = performance.now();
        let id;
        const paso = (t) => {
            const q = Math.min(1, (t - t0) / 900);
            setV(Math.round(ini + (valor - ini) * (1 - (1 - q) ** 3)));
            if (q < 1) id = requestAnimationFrame(paso);
            else desde.current = valor;
        };
        id = requestAnimationFrame(paso);
        return () => cancelAnimationFrame(id);
    }, [valor]);
    return fmt(v);
}

/** El ancho de un elemento, para dibujar los SVG a escala real. */
export function useAncho() {
    const ref = useRef(null);
    const [ancho, setAncho] = useState(0);
    useEffect(() => {
        if (!ref.current) return undefined;
        const ro = new ResizeObserver(([e]) => setAncho(Math.round(e.contentRect.width)));
        ro.observe(ref.current);
        return () => ro.disconnect();
    }, []);
    return [ref, ancho];
}

/** Dona: [{k, n, c}] con el filtro resaltado y el texto del medio. */
export function Dona({ partes, filtro, centro, sub, size = 120 }) {
    const tot = partes.reduce((a, p) => a + p.n, 0) || 1;
    const R = 46, C = 2 * Math.PI * R;
    let off = 0;
    return (
        <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r={R} fill="none" stroke="var(--md-suave)" strokeWidth="14" />
            {partes.map((p) => {
                const l = (p.n / tot) * C, on = !filtro || filtro.includes(p.k);
                const arco = (
                    <circle key={p.k} cx="60" cy="60" r={R} fill="none" stroke={p.c} strokeWidth={on ? 14 : 9} strokeOpacity={on ? 1 : 0.3}
                        strokeDasharray={`${Math.max(0, l - 2)} ${C}`} strokeDashoffset={-off} transform="rotate(-90 60 60)" />
                );
                off += l;
                return arco;
            })}
            <text x="60" y="58" textAnchor="middle" fill="var(--md-tin)" fontSize="22" fontWeight="900">{centro}</text>
            <text x="60" y="74" textAnchor="middle" fill="var(--md-tmu)" fontSize="8.5" fontWeight="800" letterSpacing="1.2">{sub}</text>
        </svg>
    );
}
