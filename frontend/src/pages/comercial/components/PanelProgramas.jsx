import { useState } from 'react';
import { CreditCard, Rows } from 'lucide-react';
import { Tip, fmt } from './Shared';
import { Panel, PanelCab, Tabs, Vacio, v } from './PiezasAnalizar';

// Mismo vocabulario categórico que las formas de pago de Analizar.
const CAT = ['cat-1', 'cat-2', 'cat-3', 'cat-4', 'cat-5', 'cat-6'];

const marcaPrograma = (programa) => {
    if (programa === 'Residency Roadmap') return v('prog-elite-b');
    if (programa === 'Sin programa') return v('prog-free');
    return v('prog-ace');
};

/**
 * Programas. "Collected" es lo que cobró cada programa y con qué ticket; "Payments" abre esa
 * misma plata por forma de pago, con la cantidad de cobros debajo del monto.
 */
const PanelProgramas = ({ bloque, irA }) => {
    const [vista, setVista] = useState('tabla');
    const cols = bloque.payment_types.map((t, i) => ({ ...t, i }))
        .filter(t => t.cash > 0 || t.ventas > 0 || bloque.programas.some(p => p.por_tipo.some(x => x.key === t.key)));
    const totales = cols.map(c => bloque.programas.reduce((a, p) => {
        const seg = p.por_tipo.find(t => t.key === c.key);
        return [a[0] + (seg ? seg.ventas : 0), a[1] + (seg ? seg.cash : 0)];
    }, [0, 0]));
    const unidad = (key, n) => (key === 'seña'
        ? fmt.plural(n, 'seña', 'señas')
        : fmt.plural(n, 'cobro', 'cobros'));

    return (
        <Panel cab={
            <PanelCab titulo="Programas"
                ayuda={'Collected es lo que cobró cada programa, neto de la comisión, y con qué ticket. Payments abre esa '
                    + 'misma plata por forma de pago: el monto grande y debajo cuántos cobros lo '
                    + 'componen, que no son lo mismo que las ventas.'}>
                <Tabs valor={vista} onChange={setVista} aria="Vista de programas"
                    ops={[['tabla', 'Collected', Rows], ['grafico', 'Payments', CreditCard]]} />
            </PanelCab>
        }>
            {bloque.programas.length === 0 && <Vacio texto="Sin cobros en el período." />}

            {bloque.programas.length > 0 && vista === 'grafico' && (
                <div className="tdatos tdatos--pagos" style={{ '--n': cols.length }}>
                    <div className="tdatos-cab">
                        <span>Programa</span>
                        {cols.map(c => (
                            <span key={c.key}>
                                <i className="cab-punto" style={{ background: v(CAT[c.i]) }} />{c.label}
                            </span>
                        ))}
                    </div>
                    {bloque.programas.map(p => (
                        <div key={p.programa} className="tdatos-fila">
                            <span className="tdatos-nom tdatos-nom--fuerte">
                                <i className="prog-marca" style={{ background: marcaPrograma(p.programa) }} />
                                <span className="trunc">{p.programa}</span>
                            </span>
                            {cols.map(c => {
                                const seg = p.por_tipo.find(t => t.key === c.key);
                                if (!seg) {
                                    return (
                                        <span key={c.key} className="cel-pago">
                                            <b className="cel-vacia">—</b>
                                        </span>
                                    );
                                }
                                const titulo = `${p.programa} · ${c.label} · ${unidad(c.key, seg.ventas)}`
                                    + ` · ${fmt.money(seg.cash)}`;
                                return (
                                    <button key={c.key} type="button" className="cel-pago" title={titulo}
                                        aria-label={titulo}
                                        onClick={() => irA('ventas', { programa: p.programa, tipo_pago: c.label,
                                            __de: `${p.programa}: ${c.label}` })}>
                                        <b className="num">{fmt.money(seg.cash)}</b>
                                        <span className="cel-cuenta num">{unidad(c.key, seg.ventas)}</span>
                                    </button>
                                );
                            })}
                        </div>
                    ))}
                    <div className="tdatos-fila tdatos-total">
                        <span className="tdatos-nom">Total</span>
                        {totales.map((t, i) => (
                            <span key={cols[i].key} className="cel-pago">
                                <b className="num">{fmt.money(t[1])}</b>
                                <span className="cel-cuenta num">{unidad(cols[i].key, t[0])}</span>
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {bloque.programas.length > 0 && vista !== 'grafico' && (
                <div className="tdatos tdatos--prog">
                    <div className="tdatos-cab">
                        <span>Programa</span><span>Ventas</span><span>Ticket</span><span>Cash</span>
                    </div>
                    {bloque.programas.map(p => (
                        <button key={p.programa} type="button" className="tdatos-fila"
                            onClick={() => irA('ventas', { programa: p.programa, __de: `Programa: ${p.programa}` })}>
                            <span className="tdatos-nom tdatos-nom--fuerte">
                                <i className="prog-marca" style={{ background: marcaPrograma(p.programa) }} />
                                <span className="trunc">{p.programa}</span>
                                <span className="solo-ancho">
                                    <Tip titulo={p.programa}
                                        texto={`${fmt.plural(p.ventas, 'venta nueva', 'ventas nuevas')} y `
                                            + `${fmt.plural(p.cobros, 'cobro', 'cobros')} en el período. El `
                                            + 'ticket promedia solo lo cobrado en las ventas nuevas: las cuotas '
                                            + 'y las señas entran en el cash pero no en el ticket.'} />
                                </span>
                            </span>
                            <span className="tdatos-p" style={{ fontSize: 13 }}>{p.ventas}</span>
                            <span className="tdatos-p" style={{ fontSize: 13 }}>{fmt.money(p.ticket)}</span>
                            <span className="tdatos-n" style={{ color: marcaPrograma(p.programa) }}>
                                {fmt.money(p.cash)}
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </Panel>
    );
};

export default PanelProgramas;
