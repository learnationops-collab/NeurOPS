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
 * El pie de un tile sin palabras (ADR-W435): cada cifra es un ícono dentro de un anillo, con el número al lado. Con
 * `pct` el anillo se llena hasta ese %; sin él queda entero y tenue. `marca` es un número chico sobre el ícono (1, 2).
 * El rótulo va en el `title` y en el `aria-label`. Las de `base` 0 no se dibujan; con `onClick` la cifra abre su lista.
 */
export const Fichas = ({ items }) => {
    const visibles = items.filter(x => x && x.base !== 0);
    if (!visibles.length) return null;
    return (
        <span className="mg-fichas">
            {visibles.map(({ clave, Icono, marca, pct, valor, titulo, color = 'var(--info)', onClick }, i) => {
                const Tag = onClick ? 'button' : 'span';
                const lleno = pct == null ? 100 : Math.max(0, Math.min(100, pct));
                return (
                    <Tag key={clave} className="mg-ficha" title={titulo} aria-label={titulo}
                        style={{ '--c': color, '--i': i }} {...(onClick ? { type: 'button', onClick } : {})}>
                        <span className="mg-ficha-ico" aria-hidden="true">
                            <svg className="mg-ficha-anillo" viewBox="0 0 36 36">
                                <circle className="mg-ficha-pista" cx="18" cy="18" r="15.5" />
                                <circle className={`mg-ficha-arco${pct == null ? ' mg-ficha-arco--entero' : ''}`} cx="18" cy="18"
                                    r="15.5" pathLength="100" style={{ '--p': lleno }} />
                            </svg>
                            <Icono size={14} strokeWidth={2.2} />
                            {marca && <sup>{marca}</sup>}
                        </span>
                        <b>{pct == null ? valor : `${Math.round(pct)}%`}</b>
                    </Tag>
                );
            })}
        </span>
    );
};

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
