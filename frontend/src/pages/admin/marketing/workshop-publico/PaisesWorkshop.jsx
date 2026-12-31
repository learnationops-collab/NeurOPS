import { SkeletonBlock } from '../../../../components/standard';
import { Panel, PanelCab, Vacio } from '../../../comercial/components/PiezasAnalizar';
import { BANDERA, colorRoas, div, num, roas, usd, veces } from '../setting-analizar/cuentas';
import { SIN, lecturaPaises, parte, pctDe, suma, unirPaises } from './datos';

const COLUMNAS = [
    { k: 'gasto', rot: 'Gasto', f: usd, meta: true },
    { k: 'leads', rot: 'Leads de Meta', f: num, meta: true },
    { k: 'clase', rot: 'En la clase', f: num },
    { k: 'agendas', rot: 'Agendas', f: num },
    { k: 'presentes', rot: 'Presentes', f: num },
    { k: 'ventas', rot: 'Ventas', f: num },
    { k: 'cash', rot: 'Cash', f: usd },
];

/** Una cifra con su parte del total de la columna; el fondo, más fuerte cuanto más pesa el país en ese paso. */
const Celda = ({ c, f, total, onVer }) => {
    const n = f[c.k];
    const p = parte(n || 0, total);
    if (!n) return <td className="wp-c"><span className="wp-nada">—</span></td>;
    const dentro = <><b>{c.f(n)}</b><small>{pctDe(n, total)}</small></>;
    const titulo = `${f.label} · ${c.rot}: ${c.f(n)} de ${c.f(total)} (${pctDe(n, total)})`;
    return (
        <td className="wp-c" style={{ '--p': `${Math.min(p, 60) * 0.75}%` }}>
            {onVer ? <button type="button" onClick={onVer} title={titulo}>{dentro}</button> : <span title={titulo}>{dentro}</span>}
        </td>
    );
};

/**
 * Del anuncio a la venta, por país (Mario, 31/12/2026): el público de Meta contra el que entra a la clase, el que agenda, el que
 * se presenta y el que compra. Cada columna suma lo mismo que su tarjeta. `meta`: null mientras Meta responde; `errorMeta`: su aviso.
 */
const PaisesWorkshop = ({ filas: deWork, meta, errorMeta, conPais, enClase, ver }) => {
    const filas = unirPaises(deWork, meta);
    const total = Object.fromEntries(COLUMNAS.map((c) => [c.k, suma(c.k === 'clase' ? filas.filter((f) => f.key !== SIN) : filas, c.k)]));
    const lectura = lecturaPaises(filas);
    const esperando = !meta && !errorMeta;
    return (
        <Panel id="p-ws-paises" cab={
            <PanelCab titulo="Del anuncio a la venta, por país" ayuda={`Qué parte de cada paso trae cada país. Gasto y leads: dónde mostró Meta los anuncios de Workshop. El resto, por el código del WhatsApp de la persona, así que alguien con número de Perú que vive en Estados Unidos figura en Perú. En la clase: Meet solo da el nombre, y se conoce el país de ${num(conPais)} de ${num(enClase)} personas; reconoce más a quien después agendó. ROAS: new cash ÷ gasto.`} />
        }>
            {!filas.length ? <Vacio texto="Sin agendas ni gasto de Workshop en el período." /> : (
                <>
                    <div className="wp-caja" tabIndex={0} role="region" aria-label="Workshop por país">
                        <table className="wp-tabla">
                            <thead>
                                <tr>
                                    <th scope="col">País</th>
                                    {COLUMNAS.map((c) => <th key={c.k} scope="col">{c.rot}</th>)}
                                    <th scope="col">$ / agenda</th>
                                    <th scope="col">ROAS</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filas.map((f) => {
                                    const r = f.gasto ? roas(f.new_cash, f.gasto) : null;
                                    return (
                                        <tr key={f.key}>
                                            <th scope="row"><span className="sa-ppx-pais"><em aria-hidden="true">{BANDERA[f.key] || '🏳️'}</em>{f.label}</span></th>
                                            {COLUMNAS.map((c) => {
                                                if (c.meta && esperando) return <td key={c.k} className="wp-c"><SkeletonBlock width="70%" height={14} /></td>;
                                                // «Sin país» no entra en la clase: son casi todos y no dicen nada del país.
                                                if (c.k === 'clase' && f.key === SIN) return <td key={c.k} className="wp-c"><span className="wp-nada">—</span></td>;
                                                return <Celda key={c.k} c={c} f={f} total={total[c.k]}
                                                    onVer={c.meta || f.key === 'otros' ? null : () => ver(c.k, { corte: 'pais', valor: f.key, titulo: `${c.rot} · ${f.label}` })} />;
                                            })}
                                            <td className="wp-n">{f.gasto && f.agendas ? usd(div(f.gasto, f.agendas)) : '—'}</td>
                                            <td className="wp-n" style={{ color: r ? colorRoas(r) : undefined }}>{f.gasto && f.agendas ? veces(r) : '—'}</td>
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
                    {errorMeta && <p className="t-cap mut" role="status">{errorMeta}</p>}
                    {lectura && <div className="sa-lectura"><b>{lectura.fuerte}</b> {lectura.resto}</div>}
                </>
            )}
        </Panel>
    );
};

export default PaisesWorkshop;
