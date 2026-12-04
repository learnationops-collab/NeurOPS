import { useEffect, useMemo, useState } from 'react';
import { Copy, Plus, RotateCcw, X } from 'lucide-react';
import { numero } from './PanelAjustes';
import { dashboardDe, gastosDe, money, pctDe, r2, sum } from './modelo';
import { Humo } from './piezas';

/**
 * Simulador de Profit (Mario, 04/12/2026): «si tuviéramos tantos ingresos, ¿cuál sería mi profit?». Cada
 * escenario parte de los ingresos brutos y descuenta la comisión de las plataformas, el payroll (una
 * parte fija, los sueldos, y una variable, las comisiones, que crece con lo cobrado), anuncios, software
 * y otros. Los escenarios van uno al lado del otro, contra el mes real, para comparar y marcar objetivos.
 * Se guardan en el navegador.
 */
const GUARDADO = 'finanzas.simulador.escenarios';
const MAX = 6;
const CAMPOS = [
    ['fee', 'Comisión de plataformas', '%', 'var(--bad)'],
    ['payFijo', 'Payroll fijo', '$', 'var(--amb)'],
    ['payVar', 'Payroll variable', '%', 'var(--amb)'],
    ['ads', 'Anuncios', '$', 'var(--neu)'],
    ['software', 'Software', '$', 'var(--vio)'],
    ['otros', 'Otros gastos', '$', 'var(--sec)'],
];

/** La cuenta de un escenario. `payVar` y `fee` son %, lo demás dólares. */
export const simular = (e) => {
    const ingresos = Math.max(0, e.ingresos || 0);
    const fees = r2(ingresos * (e.fee || 0) / 100);
    const neto = r2(ingresos - fees);
    const variable = r2(neto * (e.payVar || 0) / 100);
    const payroll = r2((e.payFijo || 0) + variable);
    const fijos = r2((e.payFijo || 0) + (e.ads || 0) + (e.software || 0) + (e.otros || 0));
    const profit = r2(neto - variable - fijos);
    // Lo que queda de cada dólar cobrado después de comisiones y payroll variable.
    const porDolar = (1 - (e.fee || 0) / 100) * (1 - (e.payVar || 0) / 100);
    const paraGanar = (g) => (porDolar > 0 ? r2((fijos + g) / porDolar) : null);
    return { ingresos, fees, neto, variable, payroll, fijos, profit, margen: pctDe(profit, ingresos),
        equilibrio: paraGanar(0), necesario: e.meta > 0 ? paraGanar(e.meta) : null,
        partes: [['Comisiones', fees, 'var(--bad)'], ['Payroll', payroll, 'var(--amb)'], ['Anuncios', e.ads || 0, 'var(--neu)'],
            ['Software', e.software || 0, 'var(--vio)'], ['Otros', e.otros || 0, 'var(--sec)'], ['Profit', Math.max(0, profit), 'var(--ok)']] };
};

/** El mes real, con la forma de un escenario: de ahí parten los demás. */
const realDe = (app) => {
    const D = dashboardDe({ cobros: app.cobros || { filas: [] }, personas: app.personas || [], puente: app.puente });
    const act = (app.personas || []).filter((p) => !p.fijo);
    const variable = sum(act, (p) => p.com + p.bonos);
    const gastos = gastosDe(app.foto, app.anuncios?.budget || 0, app.anuncios?.spent);
    const de = (nombre) => sum(gastos.filter((g) => g.nombre.toLowerCase().includes(nombre)), (g) => g.monto);
    return { nombre: 'Mes real', ingresos: Math.round(D.bruto), fee: r2(D.bruto ? (D.fees / D.bruto) * 100 : 6),
        payFijo: Math.round(sum(act, (p) => p.base)), payVar: r2(D.cobrado ? (variable / D.cobrado) * 100 : 20),
        ads: Math.round(de('anuncio')), software: Math.round(de('software')), otros: 0, meta: 0 };
};

const leer = () => {
    try {
        const l = JSON.parse(localStorage.getItem(GUARDADO) || 'null');
        return Array.isArray(l) && l.length ? l.slice(0, MAX) : null;
    } catch { return null; }
};

const Campo = ({ rotulo, unidad, color, valor, onCambio, fijo }) => {
    const [texto, setTexto] = useState(null);
    const visto = texto ?? String(valor).replace('.', ',');
    return (
        <label className="sim-campo" style={{ '--c': color }}>
            <span>{rotulo}</span>
            {fijo ? <b>{unidad === '$' ? money(valor, 0) : `${String(valor).replace('.', ',')}%`}</b> : (
                <span className="sim-in">
                    {unidad === '$' && <i>$</i>}
                    <input inputMode="decimal" value={visto} aria-label={rotulo}
                        onChange={(e) => { setTexto(e.target.value); onCambio(Math.max(0, numero(e.target.value) || 0)); }}
                        onBlur={() => setTexto(null)} />
                    {unidad === '%' && <i className="d">%</i>}
                </span>
            )}
        </label>
    );
};

const Escenario = ({ e, real, mejor, tope, onCambio, onDuplicar, onQuitar }) => {
    const r = simular(e);
    const fijo = !onCambio;
    const poner = (campo) => (v) => onCambio({ ...e, [campo]: v });
    const difProfit = real ? r2(r.profit - real.profit) : 0;
    return (
        <article className={`sim-col${fijo ? ' sim-real' : ''}${mejor ? ' sim-mejor' : ''}`}>
            <header>
                {fijo ? <h3>{e.nombre}</h3>
                    : <input className="sim-nom" value={e.nombre} maxLength={30} aria-label="Nombre del escenario" onChange={(ev) => onCambio({ ...e, nombre: ev.target.value })} />}
                {!fijo && (
                    <span className="sim-acc">
                        <button type="button" title="Duplicar" aria-label={`Duplicar ${e.nombre}`} onClick={onDuplicar}><Copy /></button>
                        <button type="button" title="Quitar" aria-label={`Quitar ${e.nombre}`} onClick={onQuitar}><X /></button>
                    </span>
                )}
            </header>

            <div className="sim-ing">
                <span>Ingresos</span>
                {fijo ? <b>{money(e.ingresos, 0)}</b> : (
                    <>
                        <Campo rotulo="Ingresos brutos" unidad="$" valor={e.ingresos} onCambio={poner('ingresos')} />
                        <input type="range" min="0" max={tope} step="250" value={Math.min(tope, e.ingresos)} aria-label="Ingresos"
                            style={{ '--p': `${Math.min(100, (e.ingresos / tope) * 100)}%` }}
                            onChange={(ev) => onCambio({ ...e, ingresos: Number(ev.target.value) })} />
                    </>
                )}
            </div>

            <div className="sim-campos">
                {CAMPOS.map(([k, rotulo, unidad, color]) => (
                    <Campo key={k} rotulo={rotulo} unidad={unidad} color={color} valor={e[k] || 0} onCambio={poner(k)} fijo={fijo} />
                ))}
            </div>

            <div className="sim-res">
                <span>Profit{mejor && <em>mejor</em>}</span>
                <b className={r.profit < 0 ? 'neg' : 'ok'}>{r.profit < 0 ? '−' : ''}{money(Math.abs(r.profit), 0)}</b>
                <small>margen {r.margen}%{!fijo && real ? ` · ${difProfit >= 0 ? '+' : '−'}${money(Math.abs(difProfit), 0)} contra el real` : ''}</small>
                <div className="sim-bar">
                    {r.partes.filter((p) => p[1] > 0).map(([n, v, c]) => <i key={n} title={`${n} ${money(v, 0)} · ${pctDe(v, r.ingresos)}%`} style={{ flex: v, background: c }} />)}
                </div>
            </div>

            <dl className="sim-det">
                <div><dt>Llega neto</dt><dd>{money(r.neto, 0)}</dd></div>
                <div><dt>Payroll total</dt><dd>−{money(r.payroll, 0)} <small>{pctDe(r.payroll, r.neto)}%</small></dd></div>
                <div><dt>Anuncios + software + otros</dt><dd>−{money((e.ads || 0) + (e.software || 0) + (e.otros || 0), 0)}</dd></div>
                <div><dt>Punto de equilibrio</dt><dd>{r.equilibrio == null ? '—' : money(r.equilibrio, 0)}</dd></div>
            </dl>

            {!fijo && (
                <div className="sim-meta">
                    <Campo rotulo="Quiero un profit de" unidad="$" color="var(--ok)" valor={e.meta || 0} onCambio={poner('meta')} />
                    {r.necesario != null && (
                        <p>Hay que cobrar <b>{money(r.necesario, 0)}</b>
                            <button type="button" onClick={() => onCambio({ ...e, ingresos: Math.round(r.necesario) })}>Usar</button></p>
                    )}
                </div>
            )}
        </article>
    );
};

const Simulador = ({ app }) => {
    const real = useMemo(() => realDe(app), [app.cobros, app.personas, app.foto, app.anuncios]); // eslint-disable-line react-hooks/exhaustive-deps
    const iniciales = () => [{ ...real, nombre: 'Igual que hoy' }, { ...real, nombre: 'Objetivo', ingresos: Math.round((real.ingresos * 1.5) / 250) * 250 }];
    const [lista, setLista] = useState(() => leer() || iniciales());
    useEffect(() => {
        try { localStorage.setItem(GUARDADO, JSON.stringify(lista)); } catch { /* sin almacenamiento: dura mientras la página está abierta */ }
    }, [lista]);

    const rReal = simular(real);
    const profits = lista.map((e) => simular(e).profit);
    const mejor = lista.length > 1 ? profits.indexOf(Math.max(...profits)) : -1;
    const tope = Math.max(40000, Math.ceil((Math.max(real.ingresos, ...lista.map((e) => e.ingresos)) * 1.6) / 5000) * 5000);
    const cambiar = (i) => (e) => setLista((l) => l.map((x, j) => (j === i ? e : x)));

    return (
        <section className="liq aura sim">
            <Humo />
            <div className="head" style={{ margin: 0 }}>
                <div><div className="eyebrow">Simulador</div><h2>¿Y si cobráramos…?</h2></div>
                <div className="lqb">
                    <button type="button" className="salb" title="Volver a empezar desde el mes real" onClick={() => setLista(iniciales())}><RotateCcw />Reiniciar</button>
                    {lista.length < MAX && (
                        <button type="button" className="salb sim-mas" onClick={() => setLista((l) => [...l, { ...real, nombre: `Escenario ${l.length + 1}` }])}><Plus />Escenario</button>
                    )}
                </div>
            </div>
            <div className="sim-fila">
                <Escenario e={real} tope={tope} />
                {lista.map((e, i) => (
                    <Escenario key={i} e={e} real={rReal} mejor={i === mejor} tope={tope} onCambio={cambiar(i)}
                        onDuplicar={() => setLista((l) => (l.length < MAX ? [...l.slice(0, i + 1), { ...e, nombre: `${e.nombre} (copia)`.slice(0, 30) }, ...l.slice(i + 1)] : l))}
                        onQuitar={() => setLista((l) => l.filter((_, j) => j !== i))} />
                ))}
            </div>
        </section>
    );
};

export default Simulador;
