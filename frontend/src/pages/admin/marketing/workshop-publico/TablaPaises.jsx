import { SkeletonBlock } from '../../../../components/standard';
import { BANDERA, colorRoas, div, num, roas, usd, veces } from '../setting-analizar/cuentas';
import { SIN, parte, pctDe, suma } from './datos';
import { ThOrden, useOrden } from './orden';

const COLUMNAS = [
    { k: 'gasto', rot: 'Gasto', f: usd, meta: true },
    { k: 'leads', rot: 'Leads de Meta', f: num, meta: true },
    { k: 'clase', rot: 'En la clase', f: num },
    { k: 'agendas', rot: 'Agendas', f: num },
    { k: 'presentes', rot: 'Show up', f: num },
    { k: 'ventas', rot: 'Ventas', f: num },
    { k: 'cash', rot: 'Cash', f: usd },
];

const roasDe = (f) => (f.gasto && f.agendas ? roas(f.new_cash, f.gasto) : null);
const costoDe = (f) => (f.gasto && f.agendas ? div(f.gasto, f.agendas) : null);
const VALORES = { ...Object.fromEntries(COLUMNAS.map((c) => [c.k, (f) => f[c.k] || null])), costo: costoDe, roas: roasDe };

/** Una cifra con su parte del total de la columna; el fondo, más fuerte cuanto más pesa el país en ese paso. */
const Celda = ({ c, f, total, onVer }) => {
    const n = f[c.k];
    // «Sin país» va sin color: que sean muchos no dice nada de ningún país.
    const p = f.key === SIN ? 0 : parte(n || 0, total);
    if (!n) return <td className="wp-c"><span className="wp-nada">—</span></td>;
    const dentro = <><b>{c.f(n)}</b><small>{pctDe(n, total)}</small></>;
    const titulo = `${f.label} · ${c.rot}: ${c.f(n)} de ${c.f(total)} (${pctDe(n, total)})`;
    return (
        <td className="wp-c" style={{ '--p': `${Math.min(p, 60) * 0.75}%` }}>
            {onVer ? <button type="button" onClick={onVer} title={titulo}>{dentro}</button> : <span title={titulo}>{dentro}</span>}
        </td>
    );
};

/** Todas las cifras por país, incluida la clase; cada título ordena. `esperando`: Meta todavía no respondió. */
const TablaPaises = ({ filas: deSiempre, meta, esperando, ver }) => {
    const { filas, orden, tocar } = useOrden(deSiempre, VALORES);
    const total = Object.fromEntries(COLUMNAS.map((c) => [c.k, suma(filas, c.k)]));
    return (
        <div className="wp-caja" tabIndex={0} role="region" aria-label="Workshop por país">
            <table className="wp-tabla">
                <thead>
                    <tr>
                        <th scope="col">País</th>
                        {COLUMNAS.map((c) => <ThOrden key={c.k} k={c.k} orden={orden} tocar={tocar}>{c.rot}</ThOrden>)}
                        <ThOrden k="costo" orden={orden} tocar={tocar}>$ / agenda</ThOrden>
                        <ThOrden k="roas" orden={orden} tocar={tocar}>ROAS</ThOrden>
                    </tr>
                </thead>
                <tbody>
                    {filas.map((f) => {
                        const r = roasDe(f);
                        return (
                            <tr key={f.key}>
                                <th scope="row"><span className="sa-ppx-pais"><em aria-hidden="true">{BANDERA[f.key] || '🏳️'}</em>{f.label}</span></th>
                                {COLUMNAS.map((c) => {
                                    if (c.meta && esperando) return <td key={c.k} className="wp-c"><SkeletonBlock width="70%" height={14} /></td>;
                                    return <Celda key={c.k} c={c} f={f} total={total[c.k]}
                                        onVer={c.meta || f.key === 'otros' ? null : () => ver(c.k, { corte: 'pais', valor: f.key, titulo: `${c.rot} · ${f.label}` })} />;
                                })}
                                <td className="wp-n">{usd(costoDe(f))}</td>
                                <td className="wp-n" style={{ color: r ? colorRoas(r) : undefined }}>{veces(r)}</td>
                            </tr>
                        );
                    })}
                </tbody>
                <tfoot>
                    <tr>
                        <th scope="row">Total</th>
                        {COLUMNAS.map((c) => <td key={c.k} className="wp-n">{c.meta && !meta ? '—' : c.f(total[c.k])}</td>)}
                        <td className="wp-n">{meta ? usd(div(total.gasto, total.agendas)) : '—'}</td>
                        <td className="wp-n">{meta ? veces(roas(suma(filas, 'new_cash'), total.gasto)) : '—'}</td>
                    </tr>
                </tfoot>
            </table>
        </div>
    );
};

export default TablaPaises;
