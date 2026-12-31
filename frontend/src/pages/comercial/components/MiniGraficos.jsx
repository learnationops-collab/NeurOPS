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
 *
 * Se usa también dentro de los paneles (ADR-W438): `cols` parte la franja en filas (2 = una grilla de 2×2), `pct2`
 * suma un segundo arco a continuación del primero en `color2` (las señas sobre las ventas) y `extra` va al lado del
 * número (la segunda tasa o el cambio contra el período anterior).
 */
const clamp = (x) => Math.max(0, Math.min(100, x || 0));

export const Fichas = ({ items, cols, className = '' }) => {
    const visibles = items.filter(Boolean);
    if (!visibles.length) return null;
    const n = cols || visibles.length;
    return (
        <span className={`mg-tira ${className}`} style={{ '--n': n, '--nm': Math.min(n, 2) }}>
            {visibles.map(({ clave, Icono, rot, pct, pct2, valor, base, titulo, extra, color = 'var(--info)', color2, onClick }, i) => {
                const Tag = onClick ? 'button' : 'span';
                const vacio = base === 0;
                const conPct = pct != null && !vacio;
                const p1 = conPct ? clamp(pct) : 100;
                const p2 = conPct && pct2 ? Math.min(clamp(pct2), 100 - p1) : 0;
                return (
                    <Tag key={clave} className={`mg-celda${vacio ? ' mg-celda--vacia' : ''}${conPct ? ' mg-celda--pct' : ''}`} title={titulo}
                        style={{ '--c': color, '--c2': color2 || color, '--i': i, '--pct': conPct ? p1 : undefined }} {...(onClick ? { type: 'button', onClick } : {})}>
                        <span className="mg-celda-ico" aria-hidden="true">
                            <svg className="mg-anillo" viewBox="0 0 36 36">
                                <circle className="mg-anillo-pista" cx="18" cy="18" r="15.5" />
                                {!vacio && p2 > 0 && (
                                    <circle className="mg-anillo-arco mg-anillo-arco--dos" cx="18" cy="18" r="15.5" pathLength="100"
                                        style={{ '--p': p1 + p2 }} />
                                )}
                                {!vacio && (
                                    <circle className={`mg-anillo-arco${conPct ? '' : ' mg-anillo-arco--entero'}`} cx="18" cy="18"
                                        r="15.5" pathLength="100" style={{ '--p': p1 }} />
                                )}
                            </svg>
                            <Icono size={13} strokeWidth={2.2} />
                        </span>
                        <span className="mg-celda-txt">
                            <span className="mg-celda-rot">{rot}</span>
                            <span className="mg-celda-val">
                                <b>{vacio ? '—' : valor ?? (conPct ? `${Math.round(pct)}%` : '—')}</b>
                                {!vacio && extra}
                            </span>
                        </span>
                    </Tag>
                );
            })}
        </span>
    );
};
