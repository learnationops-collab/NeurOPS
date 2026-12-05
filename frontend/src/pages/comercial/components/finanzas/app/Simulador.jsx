import { useEffect, useMemo, useState } from 'react';
import { Copy, Plus, RotateCcw, X } from 'lucide-react';
import * as apiFz from '../finanzasApi';
import { numero } from './PanelAjustes';
import { dashboardDe, gastosDe, money, pctDe, r2, sum } from './modelo';
import { Humo } from './piezas';

/**
 * Simulador de Profit (Mario, 04/12/2026): «si cobráramos tanto, ¿cuál sería mi profit?». Cada escenario
 * parte de los ingresos brutos y descuenta la comisión de las plataformas, el payroll y los gastos; al
 * lado de cada dato editable va lo que da en dólares. El payroll son los sueldos fijos más las comisiones
 * de cada rol: su % de la configuración de Payroll sobre la parte de lo cobrado que le tocó en el mes real;
 * las dos cosas se cambian por escenario.
 * Los escenarios van lado a lado, comparados arriba contra el mes real. Se guardan en el navegador.
 * Las clases son `psim-`: `sim-` es del simulador comercial (simulador.css) y se pisaban.
 */
const GUARDADO = 'finanzas.simulador.v3';
const MAX = 8;
const ROLES = [['setting', 'Setting'], ['closing', 'Closing'], ['direccion', 'Dirección'], ['triage', 'Triage'], ['fulfillment', 'Fulfillment']];

/**
 * La cuenta de un escenario. Cada rol cobra su % (`com`) sobre la parte de lo cobrado que le toca
 * (`base`, % de lo cobrado): Setting, lo que vino de un setter; Dirección, lo que cierran los otros
 * closers sin renovaciones; Triage, lo que compraron leads que pasaron por triage.
 */
export const simular = (e) => {
    const ingresos = Math.max(0, e.ingresos || 0);
    const fees = r2(ingresos * (e.fee || 0) / 100);
    const neto = r2(ingresos - fees);
    const tasa = (k) => ((e.com?.[k] || 0) / 100) * ((e.base?.[k] ?? 100) / 100);
    const activos = ROLES.filter(([k]) => e.com?.[k] != null);
    const coms = activos.map(([k, n]) => [k, n, r2(neto * tasa(k))]);
    const variable = sum(coms, (c) => c[2]);
    const payroll = r2((e.payFijo || 0) + variable);
    const gastos = r2((e.ads || 0) + (e.software || 0) + (e.otros || 0));
    const profit = r2(neto - payroll - gastos);
    // Lo que queda de cada dólar cobrado después de comisiones de plataformas y del equipo.
    const porDolar = (1 - (e.fee || 0) / 100) * (1 - sum(activos, ([k]) => tasa(k)));
    const paraGanar = (g) => (porDolar > 0 ? r2(((e.payFijo || 0) + gastos + g) / porDolar) : null);
    return { ingresos, fees, neto, coms, variable, payroll, gastos, profit, margen: pctDe(profit, ingresos),
        equilibrio: paraGanar(0), necesario: e.meta > 0 ? paraGanar(e.meta) : null,
        partes: [['Plataformas', fees, 'var(--bad)'], ['Payroll', payroll, 'var(--amb)'], ['Anuncios', e.ads || 0, 'var(--neu)'],
            ['Software', e.software || 0, 'var(--vio)'], ['Otros', e.otros || 0, 'var(--sec)'], ['Profit', Math.max(0, profit), 'var(--ok)']] };
};

const promedio = (l) => (l.length ? r2(sum(l) / l.length) : 0);

/**
 * El mes real con la forma de un escenario, de la nómina del mes (`app.payroll`, la de Payroll): el %
 * configurado de cada rol y sobre qué parte de lo cobrado cayó (lo recaudado del rol / cash neto).
 * Fulfillment va por tabla (programa y fuente): su % es el efectivo sobre todo lo cobrado.
 * `notas`: de dónde sale cada parte, para la tarjeta.
 */
const realDe = (app, tasas) => {
    const D = dashboardDe({ cobros: app.cobros || { filas: [] }, personas: app.personas || [], puente: app.puente });
    const act = (app.personas || []).filter((p) => !p.fijo);
    const P = app.payroll || {};
    const N = P.totales?.cash_neto || D.cobrado || 0;
    const ventas = P.totales?.ventas || D.n || 0;
    const parte = (x) => (N ? r2((x / N) * 100) : 0);
    const com = {}, base = {}, notas = {};
    const director = Object.keys(tasas?.director || {})[0];

    const setters = Object.keys(tasas?.setters || {}).filter((k) => tasas.setters[k] > 0 && P[k]);
    if (setters.length) {
        com.setting = promedio(setters.map((k) => tasas.setters[k]));
        base.setting = parte(sum(setters, (k) => P[k].total_recaudado_neto));
        notas.setting = 'lo que vino de un setter';
    }
    const closers = Object.keys(tasas?.closers || {}).filter((k) => tasas.closers[k] > 0 && P[k]);
    if (closers.length) {
        const propio = (k) => (k === director ? P[k].desglose?.propia?.total_recaudado_neto ?? 0 : P[k].total_recaudado_neto);
        com.closing = promedio(closers.filter((k) => propio(k) > 0).map((k) => tasas.closers[k]));
        base.closing = parte(sum(closers, propio));
        notas.closing = 'lo que cierran closers con comisión';
    }
    const dir = director && P[director]?.desglose?.director;
    if (dir) {
        com.direccion = Number(tasas.director[director]) || 0;
        base.direccion = parte(dir.total_recaudado_neto);
        const suyo = parte(P[director].desglose?.propia?.total_recaudado_neto || 0);
        notas.direccion = `lo de los otros closers, sin renovaciones${suyo ? ` · Marlon cerró el ${Math.round(suyo)}% él mismo` : ''}`;
    }
    let triageCom = 0;
    Object.keys(tasas?.triage || {}).forEach((k) => {
        const t = P[k]?.desglose?.triage;
        if (!t) return;
        triageCom += t.comision_total;
        com.triage = Number(tasas.triage[k]) || t.porcentaje || 0;
        base.triage = parte(t.total_recaudado_neto);
        notas.triage = `ventas que pasaron por triage: ${t.total_ventas} de ${ventas}`;
    });
    // Fulfillment: las comisiones que no son de venta ni de triage.
    const ventasCom = sum(Object.keys({ ...(tasas?.setters || {}), ...(tasas?.closers || {}) }), (k) => P[k]?.comision_total || 0);
    const fulfillment = r2(sum(act, (p) => p.com) - ventasCom - triageCom);
    if (fulfillment > 0 && N) {
        com.fulfillment = r2((fulfillment / N) * 100);
        base.fulfillment = 100;
        notas.fulfillment = 'va por tabla según programa: % efectivo de todo lo cobrado';
    }
    const gastos = gastosDe(app.foto, app.anuncios?.budget || 0, app.anuncios?.spent);
    const de = (nombre) => sum(gastos.filter((g) => g.nombre.toLowerCase().includes(nombre)), (g) => g.monto);
    return { notas, real: { nombre: 'Mes real', ingresos: Math.round(D.bruto), fee: r2(D.bruto ? (D.fees / D.bruto) * 100 : 6),
        payFijo: Math.round(sum(act, (p) => p.base + p.bonos)), com, base,
        ads: Math.round(de('anuncio')), software: Math.round(de('software')), otros: 0, meta: 0 } };
};

const leer = () => {
    try {
        const l = JSON.parse(localStorage.getItem(GUARDADO) || 'null');
        return Array.isArray(l) && l.length ? l.slice(0, MAX) : null;
    } catch { return null; }
};

/** Un dato del escenario: nombre, el valor editable ($ o %) y lo que da en dólares. */
const Fila = ({ rotulo, nota, unidad, valor, monto, onCambio, color }) => {
    const [texto, setTexto] = useState(null);
    const visto = texto ?? String(valor).replace('.', ',');
    return (
        <div className="psim-f" style={{ '--c': color }}>
            <span className="psim-fn">{rotulo}{nota && <small>{nota}</small>}</span>
            {onCambio ? (
                <label className={`psim-in ${unidad === '%' ? 'pc' : 'us'}`}>
                    <input inputMode="decimal" value={visto} aria-label={rotulo}
                        onChange={(ev) => { setTexto(ev.target.value); onCambio(Math.max(0, numero(ev.target.value) || 0)); }}
                        onBlur={() => setTexto(null)} />
                    <i>{unidad}</i>
                </label>
            ) : <span className="psim-ro">{unidad === '%' ? `${String(valor).replace('.', ',')}%` : ''}</span>}
            <b>{monto ? `−${money(monto, 0)}` : '$0'}</b>
        </div>
    );
};

/** Una comisión: «[8 %] sobre [71 %] de lo cobrado» y lo que da en dólares. */
const Num = ({ valor, onCambio, rotulo }) => {
    const [texto, setTexto] = useState(null);
    return onCambio ? (
        <label className="psim-in pc">
            <input inputMode="decimal" value={texto ?? String(valor).replace('.', ',')} aria-label={rotulo}
                onChange={(ev) => { setTexto(ev.target.value); onCambio(Math.max(0, numero(ev.target.value) || 0)); }}
                onBlur={() => setTexto(null)} />
            <i>%</i>
        </label>
    ) : <span className="psim-ro">{String(valor).replace('.', ',')}%</span>;
};

const Rol = ({ nombre, nota, com, base, monto, fijaBase, onCom, onBase }) => (
    <div className="psim-rol">
        <div className="psim-rt"><span className="psim-fn" style={{ '--c': 'var(--amb)' }}>{nombre}</span><b>{monto ? `−${money(monto, 0)}` : '$0'}</b></div>
        <div className="psim-rx">
            <Num valor={com} onCambio={onCom} rotulo={`% de ${nombre}`} />
            {fijaBase ? <span>de todo lo cobrado</span> : (
                <>
                    <span>sobre</span>
                    <Num valor={base} onCambio={onBase} rotulo={`Parte de lo cobrado de ${nombre}`} />
                    <span>de lo cobrado</span>
                </>
            )}
        </div>
        {nota && <small>{nota}</small>}
    </div>
);

const Bloque = ({ titulo, total, children }) => (
    <div className="psim-b">
        <div className="psim-bt"><span>{titulo}</span><b>−{money(total, 0)}</b></div>
        {children}
    </div>
);

const Escenario = ({ e, notas, real, mejor, tope, onCambio, onDuplicar, onQuitar, id }) => {
    const r = simular(e);
    const fijo = !onCambio;
    const poner = (campo) => (onCambio ? (v) => onCambio({ ...e, [campo]: v }) : undefined);
    const ponerCom = (k) => (onCambio ? (v) => onCambio({ ...e, com: { ...e.com, [k]: v } }) : undefined);
    const ponerBase = (k) => (onCambio ? (v) => onCambio({ ...e, base: { ...e.base, [k]: Math.min(100, v) } }) : undefined);
    const dif = real ? r2(r.profit - real.profit) : 0;
    const [ing, setIng] = useState(null);
    return (
        <article id={id} className={`psim-c${fijo ? ' real' : ''}${mejor ? ' mejor' : ''}`}>
            <header>
                {fijo ? <h3>{e.nombre}</h3>
                    : <input className="psim-nom" value={e.nombre} maxLength={30} aria-label="Nombre del escenario" onChange={(ev) => onCambio({ ...e, nombre: ev.target.value })} />}
                {!fijo && (
                    <span className="psim-acc">
                        <button type="button" title="Duplicar" aria-label={`Duplicar ${e.nombre}`} onClick={onDuplicar}><Copy /></button>
                        <button type="button" title="Quitar" aria-label={`Quitar ${e.nombre}`} onClick={onQuitar}><X /></button>
                    </span>
                )}
            </header>

            <div className="psim-res">
                <span>Profit{mejor && <em>mejor</em>}</span>
                <b className={r.profit < 0 ? 'neg' : 'ok'}>{r.profit < 0 ? '−' : ''}{money(Math.abs(r.profit), 0)}</b>
                <small>margen {r.margen}%{!fijo && real ? ` · ${dif >= 0 ? '+' : '−'}${money(Math.abs(dif), 0)} contra el real` : ''}</small>
                <div className="psim-bar">
                    {r.partes.filter((p) => p[1] > 0).map(([n, v, c]) => <i key={n} title={`${n} ${money(v, 0)} · ${pctDe(v, r.ingresos)}%`} style={{ flex: v, background: c }} />)}
                </div>
            </div>

            <div className="psim-ing">
                <span>Ingresos brutos</span>
                {fijo ? <b>{money(e.ingresos, 0)}</b> : (
                    <>
                        <label className="psim-in us grande">
                            <input inputMode="decimal" value={ing ?? e.ingresos} aria-label="Ingresos brutos"
                                onChange={(ev) => { setIng(ev.target.value); onCambio({ ...e, ingresos: Math.max(0, numero(ev.target.value) || 0) }); }}
                                onBlur={() => setIng(null)} />
                            <i>$</i>
                        </label>
                        <input type="range" min="0" max={tope} step="250" value={Math.min(tope, e.ingresos)} aria-label="Ingresos"
                            style={{ '--p': `${Math.min(100, (e.ingresos / tope) * 100)}%` }}
                            onChange={(ev) => onCambio({ ...e, ingresos: Number(ev.target.value) })} />
                    </>
                )}
            </div>

            <Bloque titulo="Plataformas" total={r.fees}>
                <Fila rotulo="Comisión" unidad="%" color="var(--bad)" valor={e.fee || 0} monto={r.fees} onCambio={poner('fee')} />
            </Bloque>

            <Bloque titulo={`Payroll · ${pctDe(r.payroll, r.neto)}% del neto`} total={r.payroll}>
                <Fila rotulo="Sueldos fijos" unidad="$" color="var(--amb)" valor={e.payFijo || 0} monto={e.payFijo || 0} onCambio={poner('payFijo')} />
                {r.coms.map(([k, n, v]) => (
                    <Rol key={k} nombre={n} nota={notas[k]} com={e.com?.[k] || 0} base={e.base?.[k] ?? 100} monto={v}
                        fijaBase={k === 'fulfillment'} onCom={ponerCom(k)} onBase={ponerBase(k)} />
                ))}
            </Bloque>

            <Bloque titulo="Gastos" total={r.gastos}>
                <Fila rotulo="Anuncios" unidad="$" color="var(--neu)" valor={e.ads || 0} monto={e.ads || 0} onCambio={poner('ads')} />
                <Fila rotulo="Software" unidad="$" color="var(--vio)" valor={e.software || 0} monto={e.software || 0} onCambio={poner('software')} />
                <Fila rotulo="Otros" unidad="$" color="var(--sec)" valor={e.otros || 0} monto={e.otros || 0} onCambio={poner('otros')} />
            </Bloque>

            <div className="psim-pie">
                <div><span>Punto de equilibrio</span><b>{r.equilibrio == null ? '—' : money(r.equilibrio, 0)}</b></div>
                {!fijo && (
                    <div className="psim-meta">
                        <span>Quiero un profit de</span>
                        <label className="psim-in us">
                            <input inputMode="decimal" defaultValue={e.meta || ''} placeholder="0" aria-label="Profit objetivo"
                                onChange={(ev) => onCambio({ ...e, meta: Math.max(0, numero(ev.target.value) || 0) })} />
                            <i>$</i>
                        </label>
                        {r.necesario != null && (
                            <p>Hay que cobrar <b>{money(r.necesario, 0)}</b>
                                <button type="button" onClick={() => onCambio({ ...e, ingresos: Math.round(r.necesario) })}>Usar</button></p>
                        )}
                    </div>
                )}
            </div>
        </article>
    );
};

const Simulador = ({ app, mes }) => {
    const [tasas, setTasas] = useState(undefined);
    useEffect(() => {
        let vivo = true;
        apiFz.getTasas(mes || undefined).then((d) => { if (vivo) setTasas(d?.tasas || null); }).catch(() => { if (vivo) setTasas(null); });
        return () => { vivo = false; };
    }, [mes]);
    const { real, notas } = useMemo(() => realDe(app, tasas), [app.cobros, app.personas, app.payroll, app.foto, app.anuncios, tasas]); // eslint-disable-line react-hooks/exhaustive-deps
    const nuevo = (nombre, cambios = {}) => ({ ...real, com: { ...real.com }, base: { ...real.base }, nombre, ...cambios });
    const iniciales = () => [nuevo('Igual que hoy'), nuevo('Objetivo', { ingresos: Math.round((real.ingresos * 1.5) / 250) * 250 })];
    const [lista, setLista] = useState(leer);
    // La primera vez (o tras «Reiniciar») los escenarios nacen del mes real, cuando ya llegaron los %.
    useEffect(() => { if (!lista && tasas !== undefined && app.payroll) setLista(iniciales()); }, [lista, tasas, app.payroll]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (!lista) return;
        try { localStorage.setItem(GUARDADO, JSON.stringify(lista)); } catch { /* sin almacenamiento: dura mientras la página está abierta */ }
    }, [lista]);

    if (!lista || tasas === undefined || !app.payroll) return <section className="card"><div className="vacio">Armando el simulador…</div></section>;

    const rReal = simular(real);
    const res = lista.map((e) => simular(e));
    const mejor = lista.length > 1 ? res.reduce((m, r, i) => (r.profit > res[m].profit ? i : m), 0) : -1;
    const tope = Math.max(40000, Math.ceil((Math.max(real.ingresos, ...lista.map((e) => e.ingresos)) * 1.6) / 5000) * 5000);
    const cambiar = (i) => (e) => setLista((l) => l.map((x, j) => (j === i ? e : x)));
    const quitar = (i) => setLista((l) => l.filter((_, j) => j !== i));
    const agregar = () => setLista((l) => (l.length < MAX ? [...l, nuevo(`Escenario ${l.length + 1}`)] : l));
    const maxAbs = Math.max(1, Math.abs(rReal.profit), ...res.map((r) => Math.abs(r.profit)));
    const ir = (i) => document.getElementById(`psim-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    const comparar = [[real.nombre, rReal, -1], ...lista.map((e, i) => [e.nombre || `Escenario ${i + 1}`, res[i], i])];

    return (
        <section className="liq aura psim">
            <Humo />
            <div className="head" style={{ margin: 0 }}>
                <div><div className="eyebrow">Simulador</div><h2>¿Y si cobráramos…?</h2></div>
                <div className="lqb">
                    <button type="button" className="salb" title="Volver a empezar desde el mes real" onClick={() => setLista(iniciales())}><RotateCcw />Reiniciar</button>
                    {lista.length < MAX && <button type="button" className="salb psim-mas" onClick={agregar}><Plus />Escenario</button>}
                </div>
            </div>

            <div className="psim-cmp">
                {comparar.map(([n, r, i]) => (
                    <div key={i} className={`psim-cr${i === mejor ? ' mejor' : ''}${i < 0 ? ' real' : ''}`}>
                        <button type="button" className="psim-cn" onClick={() => ir(i)} title="Ir al escenario">{n}</button>
                        <span className="psim-ci">{money(r.ingresos, 0)}</span>
                        <span className="psim-cb"><i className={r.profit < 0 ? 'neg' : ''} style={{ width: `${(Math.abs(r.profit) / maxAbs) * 100}%` }} /></span>
                        <b className={r.profit < 0 ? 'neg' : ''}>{r.profit < 0 ? '−' : ''}{money(Math.abs(r.profit), 0)}</b>
                        <em>{r.margen}%</em>
                        {i >= 0 ? <button type="button" className="psim-cx" aria-label={`Quitar ${n}`} title="Quitar" onClick={() => quitar(i)}><X /></button> : <span />}
                    </div>
                ))}
                <div className="psim-cab"><span>Escenario</span><span>Ingresos</span><span>Profit</span><span /><span>Margen</span><span /></div>
            </div>

            <div className="psim-g">
                <Escenario id="psim--1" e={real} notas={notas} tope={tope} />
                {lista.map((e, i) => (
                    <Escenario key={i} id={`psim-${i}`} e={e} notas={notas} real={rReal} mejor={i === mejor} tope={tope} onCambio={cambiar(i)}
                        onDuplicar={() => setLista((l) => (l.length < MAX ? [...l.slice(0, i + 1), { ...e, com: { ...e.com }, base: { ...e.base }, nombre: `${e.nombre} (copia)`.slice(0, 30) }, ...l.slice(i + 1)] : l))}
                        onQuitar={() => quitar(i)} />
                ))}
                {lista.length < MAX && <button type="button" className="psim-add" onClick={agregar}><Plus /><span>Agregar escenario</span></button>}
            </div>
        </section>
    );
};

export default Simulador;
