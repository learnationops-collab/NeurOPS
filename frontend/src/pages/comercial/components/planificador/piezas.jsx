import { ArrowDownRight, ArrowUpRight, Minus, Plus, X } from 'lucide-react';
import { fmt, useMontado } from '../Shared';
import Tip from '../Tip';
import { tocada } from './modelo';
import { pasoDe, rangoDe, textoDe } from './palancas';

export const dinero = (v) => fmt.money(v);
export const dinero2 = (v) => (v === null || v === undefined ? '—' : `$${Number(v).toFixed(2)}`);
export const entero = (v) => fmt.num(Math.round(v));
export const decimal = (v) => fmt.num(Math.round(v * 10) / 10);
export const porc = (v) => (v === null || v === undefined ? '—' : `${(v * 100).toFixed(1)}%`);
/** Monto corto para rotular un gráfico: `$12.4k`, `$850`. */
export const corto = (v) => (Math.abs(v) >= 1000 ? `$${(v / 1000).toFixed(Math.abs(v) >= 10000 ? 0 : 1)}k` : `$${Math.round(v)}`);
export const cambio = (ahora, antes) => (antes > 0 ? ((ahora - antes) / antes) * 100 : null);
export const veces = (v) => (v === null || v === undefined ? '—' : `${v.toFixed(2)}x`);

/** Las partes del cash, con su color fijo en toda la pantalla (validados con el script de dataviz). */
export const PARTES = [
    { clave: 'nuevas', label: 'Ventas nuevas', color: 'var(--brand-secondary)' },
    { clave: 'cuotas', label: 'Cuotas', color: 'var(--cat-6)' },
    { clave: 'senas', label: 'Señas', color: 'var(--cat-5)' },
    { clave: 'otros', label: 'Otros cobros', color: 'var(--idle)' },
];

/** Las fuentes de agendas: Setting rosa y Workshop azul, como en Marketing. */
export const FUENTES = {
    marketing: { label: 'Marketing', color: 'var(--cat-5)' },
    setting: { label: 'Setting', color: 'var(--brand-secondary)' },
    workshop: { label: 'Workshop', color: 'var(--cat-2)' },
    otras: { label: 'Otras', color: 'var(--idle)' },
    closing: { label: 'Closing', color: 'var(--text-muted)' },
};

/** Cambio en %: flecha y número. `mejor`: ¿subir es bueno? Con `null` no es ni bueno ni malo (una inversión). */
export const Tend = ({ pct, mejor = true, titulo }) => {
    if (pct === null || pct === undefined || !Number.isFinite(pct) || Math.abs(pct) < 0.5) return null;
    const sube = pct > 0;
    const Icono = sube ? ArrowUpRight : ArrowDownRight;
    const tono = mejor === null ? 'text-muted' : sube === mejor ? 'success' : 'error';
    return (
        <span className="delta pl-tend" style={{ '--c': `var(--${tono})` }} title={titulo}>
            <Icono size={12} aria-hidden="true" /><span className="sr-solo">{sube ? 'sube' : 'baja'} </span>{Math.abs(pct).toFixed(0)}%
        </span>
    );
};

/** Una barra en dos tramos: lo hecho (lleno) y lo que falta (rayado), sobre `tope`. `marca`: la referencia punteada. */
export const Tramo = ({ hecho, falta, tope, marca, color = 'var(--text-on-surface)', titulo }) => {
    const montado = useMontado();
    const w = (v) => `${montado ? Math.max(0, Math.min(100, (v / (tope || 1)) * 100)) : 0}%`;
    return (
        <span className="pl-tramo" style={{ '--c': color }} title={titulo}>
            <i className="pl-tramo-hecho" style={{ width: w(hecho) }} />
            {falta > 0 && <i className="pl-tramo-falta" style={{ width: w(falta) }} />}
            {marca > 0 && <b style={{ left: `${Math.min(100, (marca / (tope || 1)) * 100)}%` }} aria-hidden="true" />}
        </span>
    );
};

/**
 * Columnas por mes en dos tramos: `a` abajo (lleno) y `b` arriba (suave; rayado en el mes en curso,
 * que es lo que falta entrar). El monto va arriba de cada columna y el detalle, en el tooltip.
 */
export const Columnas = ({ meses, color, rotulo }) => {
    const montado = useMontado();
    const tope = Math.max(...meses.map(m => m.a + m.b), 1);
    const alto = (v) => (montado ? v / tope : 0);
    return (
        <div className="pl-cols" style={{ '--c': color }} role="img"
            aria-label={`${rotulo}. ${meses.map(m => `${m.etiqueta} ${dinero(m.a + m.b)}`).join(', ')}`}>
            {meses.map((m, i) => (
                <div key={m.clave} className={`pl-col${m.actual ? ' pl-col--actual' : ''}`} style={{ '--i': i }}
                    title={m.actual
                        ? `${m.etiqueta}: van ${dinero(m.a)}, faltan ${dinero(m.b)}`
                        : `${m.etiqueta}: ${dinero(m.a + m.b)} (${dinero(m.a)} a esta altura)`}>
                    <span className="pl-col-barra">
                        <span className="pl-col-n num">{corto(m.a + m.b)}</span>
                        <i className="pl-col-b" style={{ '--h': alto(m.b) }} />
                        <i className="pl-col-a" style={{ '--h': alto(m.a) }} />
                    </span>
                    <span className="pl-col-l">{m.etiqueta.slice(0, 3)}</span>
                </div>
            ))}
        </div>
    );
};

/** Los meses cerrados de una historia más el mes en curso, listos para `Columnas`. */
export const mesesDe = (historia, etiqueta, hecho, falta) => [
    ...historia.cerrados.slice(-6).map(m => ({ ...m, a: m.hastaDia, b: m.resto })),
    { clave: 'actual', etiqueta, a: hecho, b: falta, actual: true },
];

/** Columnas chicas de las últimas semanas: se lee la forma, el número va en el tooltip. */
export const Semanas = ({ valores, color, rotulo }) => {
    const montado = useMontado();
    const max = Math.max(...valores, 1);
    return (
        <span className="pl-semanas" role="img" aria-label={`${rotulo}: ${valores.map(v => Math.round(v)).join(', ')} por semana`}>
            {valores.map((v, i) => (
                <i key={i} style={{ height: `${montado ? Math.max(6, (v / max) * 100) : 6}%`, background: color, '--i': i }}
                    title={`${i === valores.length - 1 ? 'Últimos 7 días' : `Hace ${valores.length - 1 - i} sem.`}: ${Math.round(v)}`} />
            ))}
        </span>
    );
};

/** Un dato chico: rótulo arriba, valor abajo y, si hay, su tendencia. */
export const Dato = ({ label, valor, tend, tip }) => (
    <span className="pl-dato">
        <span className="pl-dato-l">{label}{tip && <Tip texto={tip} titulo={label} />}</span>
        <span className="pl-dato-v num">{valor}{tend}</span>
    </span>
);

/** Lo que comparten las dos formas de una palanca: valor, paso, topes y qué hacer al cambiarla. */
const usePalanca = ({ def, base, valor, fluye, onCambiar }) => {
    const movida = tocada(valor);
    const paso = pasoDe(def, base);
    const [min, max] = rangoDe(def, base);
    // `fluye`: lo que vale sin tocarla cuando sigue a otra palanca (las agendas a la inversión).
    const quieta = fluye ?? base;
    const actual = movida ? Number(valor) : quieta;
    const redondo = (v) => Number((Math.round(v / paso) * paso).toFixed(2));
    const enRiel = Math.max(min, Math.min(max, actual));
    return {
        movida, paso, min, max, enRiel, quieta, actual, redondo,
        texto: movida ? valor : (Number.isFinite(quieta) ? redondo(quieta) : ''),
        cambio: base > 0 && Math.abs(actual - base) > paso / 2 ? ((actual - base) / base) * 100 : null,
        riel: { '--p': (enRiel - min) / (max - min || 1), '--l': Math.max(0, Math.min(1, (base - min) / (max - min || 1))) },
        // Volver al valor de la base (o al que fluye) es soltar la palanca.
        poner: (v) => onCambiar(v === '' || Math.abs(Number(v) - redondo(quieta)) < paso / 2 ? null : Number(v)),
        deslizar: (v) => onCambiar(Math.abs(redondo(v) - redondo(quieta)) < paso / 2 ? null : redondo(v)),
        prefijo: def.unidad === 'money' ? '$' : '',
        sufijo: def.unidad === 'pct' ? '%' : (def.sufijo || ''),
        mejor: def.mejor === undefined ? true : def.mejor,
    };
};

const Riel = ({ k, def, id }) => (
    <span className="pl-pal-riel" style={k.riel}>
        <input type="range" min={k.min} max={k.max} step={k.paso} aria-label={`${def.label}: deslizar`} name={`pl-${id}-riel`}
            value={k.enRiel} onChange={(e) => k.deslizar(Number(e.target.value))} />
        <i className="pl-pal-base" aria-hidden="true" />
    </span>
);

const Campo = ({ k, def, id, clase = 'pl-pal-campo' }) => (
    <label className={clase}>
        {k.prefijo && <span aria-hidden="true">{k.prefijo}</span>}
        <input type="number" inputMode="decimal" autoComplete="off" step={k.paso} min={0} name={`pl-${id}`}
            aria-label={def.label} value={k.texto} onChange={(e) => k.poner(e.target.value)} />
        {k.sufijo && <span aria-hidden="true">{k.sufijo}</span>}
    </label>
);

const Soltar = ({ def, onCambiar }) => (
    <button type="button" className="pl-pal-x" onClick={() => onCambiar(null)} aria-label={`Volver ${def.label} a la base`} title="Volver a la base">
        <X size={13} aria-hidden="true" />
    </button>
);

/** Subir o bajar un paso: para probar «un poquito más, un poquito menos» sin arrastrar. */
const Pasos = ({ k, def }) => (
    <span className="pl-pasos">
        <button type="button" onClick={() => k.poner(String(Math.max(k.min, k.redondo(k.actual - k.paso))))} aria-label={`Bajar ${def.label}`}>
            <Minus size={13} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => k.poner(String(k.redondo(k.actual + k.paso)))} aria-label={`Subir ${def.label}`}>
            <Plus size={13} aria-hidden="true" />
        </button>
    </span>
);

/**
 * Una palanca en celda: rótulo arriba, el número grande y editable con −/+, el cambio contra la base y
 * el deslizador abajo. `ref`: cómo se llama la base («hoy» en la Proyección, «base» en la Simulación),
 * que queda escrita siempre. `color`: el de su fuente.
 */
export const Celda = (props) => {
    const { id, def, base, onCambiar, color } = props;
    const refe = def.refe || props.refe;
    const k = usePalanca(props);
    return (
        <div className="pl-celda" data-movida={k.movida ? '1' : '0'} style={color ? { '--c': color } : undefined}>
            <div className="pl-celda-cab">
                <span className="pl-celda-l">{def.label}</span>
                {def.tip && <Tip texto={def.tip} titulo={def.label} />}
                {k.movida && <Soltar def={def} onCambiar={onCambiar} />}
            </div>
            <div className="pl-celda-fila">
                <Campo k={k} def={def} id={id} clase="pl-celda-campo" />
                <Pasos k={k} def={def} />
            </div>
            <Riel k={k} def={def} id={id} />
            <div className="pl-celda-pie num">
                {refe && <span>{refe} {textoDe(def, base)}</span>}
                {k.cambio !== null && <Tend pct={k.cambio} mejor={k.mejor} titulo={`${refe || 'Base'}: ${textoDe(def, base)}`} />}
            </div>
        </div>
    );
};
