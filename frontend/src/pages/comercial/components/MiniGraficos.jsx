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
 * El pie de un tile (ADR-W437): una franja con celdas iguales, cada una con su ícono en un anillo, un rótulo corto y el
 * número. Con `pct` el anillo se llena hasta ese %; sin él queda entero y tenue. Una cifra sin base (`base` 0) queda
 * en su lugar con «—», así todos los tiles tienen la misma forma. Con `onClick` la celda abre su lista.
 */
export const Fichas = ({ items }) => {
    const visibles = items.filter(Boolean);
    if (!visibles.length) return null;
    return (
        <span className="mg-tira" style={{ '--n': visibles.length }}>
            {visibles.map(({ clave, Icono, rot, pct, valor, base, titulo, color = 'var(--info)', onClick }, i) => {
                const Tag = onClick ? 'button' : 'span';
                const vacio = base === 0;
                const conPct = pct != null && !vacio;
                return (
                    <Tag key={clave} className={`mg-celda${vacio ? ' mg-celda--vacia' : ''}`} title={titulo}
                        style={{ '--c': color, '--i': i }} {...(onClick ? { type: 'button', onClick } : {})}>
                        <span className="mg-celda-ico" aria-hidden="true">
                            <svg className="mg-anillo" viewBox="0 0 36 36">
                                <circle className="mg-anillo-pista" cx="18" cy="18" r="15.5" />
                                {!vacio && (
                                    <circle className={`mg-anillo-arco${conPct ? '' : ' mg-anillo-arco--entero'}`} cx="18" cy="18"
                                        r="15.5" pathLength="100" style={{ '--p': conPct ? Math.max(0, Math.min(100, pct)) : 100 }} />
                                )}
                            </svg>
                            <Icono size={13} strokeWidth={2.2} />
                        </span>
                        <span className="mg-celda-txt">
                            <span className="mg-celda-rot">{rot}</span>
                            <b>{vacio ? '—' : conPct ? `${Math.round(pct)}%` : valor}</b>
                        </span>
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
