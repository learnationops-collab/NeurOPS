/** Las piezas dibujadas de los paneles de público (Mario, 31/12/2026, ADR-W720). Entran con `useEntrada`. */

const TOPE = 60;
/** Cuántas personas vale cada punto para que el grupo más grande entre: 1, 2, 5, 10… El mismo valor para todas las filas. */
export const personasPorPunto = (mayor, tope = TOPE) => [1, 2, 5, 10, 20, 50, 100].find((k) => mayor / k <= tope) || 200;

/** Un punto por persona, en el orden de `partes`: [{n, tipo}]. `tipo`: el color (`wd--…`). */
export const Puntos = ({ partes, por = 1, fila = 0 }) => {
    const tipos = partes.flatMap(({ n, tipo }) => Array(n ? Math.max(1, Math.round(n / por)) : 0).fill(tipo));
    return (
        <span className="wd-puntos" aria-hidden="true">
            {tipos.map((tipo, i) => <i key={i} className={`wd--${tipo}`} data-m="punto" data-n={fila * 3 + i} />)}
        </span>
    );
};

/** Una tasa en un anillo. `color`: el del arco. */
export const Anillo = ({ parte, color, n = 0, lado = 34 }) => (
    <svg className="wd-anillo" width={lado} height={lado} viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="14.5" />
        {parte > 0 && <circle cx="18" cy="18" r="14.5" pathLength="100" data-m="anillo" data-n={n} style={{ stroke: color, strokeDasharray: `${Math.min(100, 100 * parte)} 100` }} />}
    </svg>
);

/** Un reloj: el arco es la parte de la hora (los que pasan de una hora lo llenan) y la aguja llega al minuto. */
export const Reloj = ({ minutos, lado = 58 }) => (
    <svg className="wd-anillo wd-reloj" width={lado} height={lado} viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="14.5" />
        <circle cx="18" cy="18" r="14.5" pathLength="100" data-m="anillo" style={{ stroke: 'var(--cat-6)', strokeDasharray: `${Math.min(100, (100 * minutos) / 60)} 100` }} />
        <line x1="18" y1="18" x2="18" y2="8.5" data-m="gira" style={{ transform: `rotate(${360 * Math.floor(minutos / 60) + 6 * (minutos % 60)}deg)` }} />
        <circle className="wd-eje" cx="18" cy="18" r="1.6" />
    </svg>
);
