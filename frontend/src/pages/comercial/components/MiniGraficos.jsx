/**
 * Gráficos chicos del tablero (ADR-W432): reemplazan cuentas escritas («1ª 100% (4/4)», «0% 25%») por algo que se lee
 * de un vistazo. El detalle con números queda en el `title`.
 */

/** Medidor en una línea: rótulo corto, pista y %. `pct` null = sin base. */
export const Medidor = ({ rot, pct, titulo, color = 'var(--info)' }) => (
    <span className="mg-med" title={titulo} style={{ '--c': color }}>
        <span className="mg-med-rot">{rot}</span>
        <span className="mg-med-pista" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, pct || 0))}%` }} /></span>
        <b>{pct == null ? '—' : `${Math.round(pct)}%`}</b>
    </span>
);

/** Una fila de medidores (el pie de un tile). Los que no tienen base no se dibujan. */
export const Medidores = ({ items }) => {
    const visibles = items.filter(x => x && x.base);
    if (!visibles.length) return null;
    return <span className="mg-meds">{visibles.map(x => <Medidor key={x.rot} {...x} />)}</span>;
};

/**
 * Cifras chicas al pie de un tile (ADR-W433): rótulo arriba y monto debajo. Con `onClick` la cifra abre su lista.
 */
export const Cifras = ({ items }) => (
    <span className="mg-cifras">
        {items.filter(Boolean).map(x => (x.onClick ? (
            <button key={x.rot} type="button" className="mg-cifra" title={x.titulo} onClick={x.onClick}>
                <span className="mg-cifra-rot">{x.rot}</span><b>{x.valor}</b>
            </button>
        ) : (
            <span key={x.rot} className="mg-cifra" title={x.titulo}>
                <span className="mg-cifra-rot">{x.rot}</span><b>{x.valor}</b>
            </span>
        )))}
    </span>
);

// Con más personas que esto un punto por persona ya no se cuenta a ojo: va la barra.
const MAX_PUNTOS = 48;

/**
 * Un punto por persona (o llamada): pintados los de cada `parte` (en orden) y gris el resto. Con muchos, la misma
 * proporción en una barra partida.
 */
export const Puntos = ({ total, partes }) => {
    if (!total) return <span className="mg-puntos mg-puntos--vacio" aria-hidden="true" />;
    if (total > MAX_PUNTOS) {
        return (
            <span className="mg-barra" aria-hidden="true">
                {partes.map((p, i) => p.n > 0 && <i key={i} style={{ width: `${(p.n / total) * 100}%`, background: p.color }} />)}
            </span>
        );
    }
    const colores = partes.flatMap(p => Array(p.n).fill(p.color));
    return (
        <span className="mg-puntos" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => (
                <i key={i} style={{ '--i': i, background: colores[i] || undefined }} data-vacio={colores[i] ? undefined : '1'} />
            ))}
        </span>
    );
};
