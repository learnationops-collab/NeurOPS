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
 * de cada rol con su % de la configuración de Payroll (se puede cambiar por escenario): cada rol cobra su
 * % sobre la parte de lo cobrado que le tocó en el mes real (`peso`).
 * Los escenarios van lado a lado, comparados arriba contra el mes real. Se guardan en el navegador.
 * Las clases son `psim-`: `sim-` es del simulador comercial (simulador.css) y se pisaban.
 */
const GUARDADO = 'finanzas.simulador.v2';
const MAX = 8;
const ROLES = [['setting', 'Setting'], ['closing', 'Closing'], ['direccion', 'Dirección'], ['triage', 'Triage'], ['fulfillment', 'Fulfillment']];

/** La cuenta de un escenario. `roles`: {clave: {peso}} del mes real. */
export const simular = (e, roles) => {
    const ingresos = Math.max(0, e.ingresos || 0);
    const fees = r2(ingresos * (e.fee || 0) / 100);
    const neto = r2(ingresos - fees);
    const coms = ROLES.filter(([k]) => roles[k]).map(([k, n]) => [k, n, r2(neto * ((e.com?.[k] || 0) / 100) * roles[k].peso)]);
    const variable = sum(coms, (c) => c[2]);
    const payroll = r2((e.payFijo || 0) + variable);
    const gastos = r2((e.ads || 0) + (e.software || 0) + (e.otros || 0));
    const profit = r2(neto - payroll - gastos);
    // Lo que queda de cada dólar cobrado después de comisiones de plataformas y del equipo.
    const tasaVar = sum(ROLES.filter(([k]) => roles[k]), ([k]) => ((e.com?.[k] || 0) / 100) * roles[k].peso);
    const porDolar = (1 - (e.fee || 0) / 100) * (1 - tasaVar);
    const paraGanar = (g) => (porDolar > 0 ? r2(((e.payFijo || 0) + gastos + g) / porDolar) : null);
    return { ingresos, fees, neto, coms, variable, payroll, gastos, profit, margen: pctDe(profit, ingresos),
        equilibrio: paraGanar(0), necesario: e.meta > 0 ? paraGanar(e.meta) : null,
        partes: [['Plataformas', fees, 'var(--bad)'], ['Payroll', payroll, 'var(--amb)'], ['Anuncios', e.ads || 0, 'var(--neu)'],
            ['Software', e.software || 0, 'var(--vio)'], ['Otros', e.otros || 0, 'var(--sec)'], ['Profit', Math.max(0, profit), 'var(--ok)']] };
};

const promedio = (l) => (l.length ? r2(sum(l) / l.length) : 0);

/**
 * El mes real con la forma de un escenario, y los roles: su % configurado y sobre qué parte de lo
 * cobrado cae (`peso` = comisión del rol / (cobrado × %)). Sin % configurado (Triage, Fulfillment: van
 * por tabla), el % es el efectivo sobre todo lo cobrado.
 */
const realDe = (app, tasas) => {
    const D = dashboardDe({ cobros: app.cobros || { filas: [] }, personas: app.personas || [], puente: app.puente });
    const act = (app.personas || []).filter((p) => !p.fijo);
    const neto = D.cobrado || 0;
    const plata = { setting: 0, closing: 0, direccion: 0, triage: 0, fulfillment: 0 };
    const pct = { setting: [], closing: [] };
    const director = Object.keys(tasas?.director || {})[0];
    act.forEach((p) => {
        if (!p.com) return;
        if (p.clave && p.clave === director) {
            const propia = app.payroll?.[p.clave]?.desglose?.propia?.comision_total;
            const suya = Math.min(p.com, propia ?? 0);
            plata.closing += suya; plata.direccion += p.com - suya;
            if (suya > 0 && tasas?.closers?.[p.clave]) pct.closing.push(tasas.closers[p.clave]);
        } else if (p.clave && tasas?.setters?.[p.clave] != null) { plata.setting += p.com; pct.setting.push(tasas.setters[p.clave]); }
        else if (p.clave && tasas?.closers?.[p.clave] != null) { plata.closing += p.com; pct.closing.push(tasas.closers[p.clave]); }
        else if (/setter/i.test(p.rol)) plata.setting += p.com;
        else if (/closer/i.test(p.rol)) plata.closing += p.com;
        else if (/triage/i.test(p.rol)) plata.triage += p.com;
        else plata.fulfillment += p.com;
    });
    const nominal = { setting: promedio(pct.setting.filter((x) => x > 0)), closing: promedio(pct.closing.filter((x) => x > 0)),
        direccion: Number(tasas?.director?.[director]) || 0 };
    const roles = {}, com = {};
    ROLES.forEach(([k]) => {
        if (!(plata[k] > 0) || !neto) return;
        const efectivo = (plata[k] / neto) * 100;
        const tasa = nominal[k] > 0 ? nominal[k] : r2(efectivo);
        roles[k] = { peso: efectivo / tasa, configurado: nominal[k] > 0 };
        com[k] = tasa;
    });
    const gastos = gastosDe(app.foto, app.anuncios?.budget || 0, app.anuncios?.spent);
    const de = (nombre) => sum(gastos.filter((g) => g.nombre.toLowerCase().includes(nombre)), (g) => g.monto);
    return { roles, real: { nombre: 'Mes real', ingresos: Math.round(D.bruto), fee: r2(D.bruto ? (D.fees / D.bruto) * 100 : 6),
        payFijo: Math.round(sum(act, (p) => p.base + p.bonos)), com,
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

const Bloque = ({ titulo, total, children }) => (
    <div className="psim-b">
        <div className="psim-bt"><span>{titulo}</span><b>−{money(total, 0)}</b></div>
        {children}
    </div>
);

const Escenario = ({ e, roles, real, mejor, tope, onCambio, onDuplicar, onQuitar, id }) => {
    const r = simular(e, roles);
    const fijo = !onCambio;
    const poner = (campo) => (onCambio ? (v) => onCambio({ ...e, [campo]: v }) : undefined);
    const ponerCom = (k) => (onCambio ? (v) => onCambio({ ...e, com: { ...e.com, [k]: v } }) : undefined);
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
                    <Fila key={k} rotulo={n} nota={roles[k].configurado ? `sobre el ${Math.round(roles[k].peso * 100)}% de lo cobrado` : 'de todo lo cobrado'}
                        unidad="%" color="var(--amb)" valor={e.com?.[k] || 0} monto={v} onCambio={ponerCom(k)} />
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
    const { real, roles } = useMemo(() => realDe(app, tasas), [app.cobros, app.personas, app.payroll, app.foto, app.anuncios, tasas]); // eslint-disable-line react-hooks/exhaustive-deps
    const nuevo = (nombre, cambios = {}) => ({ ...real, com: { ...real.com }, nombre, ...cambios });
    const iniciales = () => [nuevo('Igual que hoy'), nuevo('Objetivo', { ingresos: Math.round((real.ingresos * 1.5) / 250) * 250 })];
    const [lista, setLista] = useState(leer);
    // La primera vez (o tras «Reiniciar») los escenarios nacen del mes real, cuando ya llegaron los %.
    useEffect(() => { if (!lista && tasas !== undefined) setLista(iniciales()); }, [lista, tasas]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (!lista) return;
        try { localStorage.setItem(GUARDADO, JSON.stringify(lista)); } catch { /* sin almacenamiento: dura mientras la página está abierta */ }
    }, [lista]);

    if (!lista || tasas === undefined) return <section className="card"><div className="vacio">Armando el simulador…</div></section>;

    const rReal = simular(real, roles);
    const res = lista.map((e) => simular(e, roles));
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
                <Escenario id="psim--1" e={real} roles={roles} tope={tope} />
                {lista.map((e, i) => (
                    <Escenario key={i} id={`psim-${i}`} e={e} roles={roles} real={rReal} mejor={i === mejor} tope={tope} onCambio={cambiar(i)}
                        onDuplicar={() => setLista((l) => (l.length < MAX ? [...l.slice(0, i + 1), { ...e, com: { ...e.com }, nombre: `${e.nombre} (copia)`.slice(0, 30) }, ...l.slice(i + 1)] : l))}
                        onQuitar={() => quitar(i)} />
                ))}
                {lista.length < MAX && <button type="button" className="psim-add" onClick={agregar}><Plus /><span>Agregar escenario</span></button>}
            </div>
        </section>
    );
};

export default Simulador;
