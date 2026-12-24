import { useEffect, useMemo, useState } from 'react';
import { Copy, Plus, RotateCcw, Settings2, SlidersHorizontal, Undo2, X } from 'lucide-react';
import { Button, InputGroup } from '../../../../../components/standard';
import * as apiFz from '../finanzasApi';
import { numero } from './PanelAjustes';
import { dashboardDe, gastosDe, money, pctDe, r2, sum } from './modelo';
import { Humo } from './piezas';
import { Ventana } from './profitPiezas';

/**
 * Simulador de Profit (Mario, 04/12/2026): «si cobráramos tanto, ¿cuál sería mi profit?». Cada escenario
 * parte de los ingresos brutos y descuenta la comisión de las plataformas, el payroll y los gastos; al
 * lado de cada dato editable va lo que da en dólares. El payroll son los sueldos fijos más las comisiones
 * de cada rol: su % de la configuración de Payroll sobre la parte de lo cobrado que le tocó en el mes real;
 * las dos cosas se cambian por escenario.
 * Las clases son `psim-`: `sim-` es del simulador comercial (simulador.css) y se pisaban.
 *
 * En filas (Mario, 24/12/2026): cada escenario es una fila, una debajo de la otra, y en la fila solo se
 * marcan los ingresos y lo que va a anuncios. Las comisiones, los sueldos fijos y los otros gastos son una
 * configuración común a todos, detrás de un botón; un escenario puede tener la suya (`propio`) y volver a
 * la de todos cuando quiera. Todo se guarda en el navegador.
 */
const GUARDADO = 'finanzas.simulador.v4';
const ANTERIOR = 'finanzas.simulador.v3';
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

/** La parte de un escenario que es configuración: común a todos o propia de uno. */
const configDe = (x) => ({ fee: x.fee || 0, payFijo: x.payFijo || 0, com: { ...(x.com || {}) }, base: { ...(x.base || {}) }, software: x.software || 0, otros: x.otros || 0 });
const igual = (a, b) => JSON.stringify(configDe(a)) === JSON.stringify(configDe(b));
/** El escenario completo para `simular`: su configuración (o la de todos) más sus ingresos y sus anuncios. */
const armar = (e, comun) => ({ ...(e.propio || comun), nombre: e.nombre, ingresos: e.ingresos, ads: e.ads, meta: e.meta || 0 });

const leer = () => {
    try {
        const d = JSON.parse(localStorage.getItem(GUARDADO) || 'null');
        return d?.comun && Array.isArray(d.lista) && d.lista.length ? { comun: d.comun, lista: d.lista.slice(0, MAX) } : null;
    } catch { return null; }
};
/** Los escenarios de la versión en tarjetas: los que tenían números distintos a los del mes real los conservan como propios. */
const leerAnterior = (comun) => {
    try {
        const l = JSON.parse(localStorage.getItem(ANTERIOR) || 'null');
        if (!Array.isArray(l) || !l.length) return null;
        return l.slice(0, MAX).map((e) => ({ nombre: e.nombre || 'Escenario', ingresos: e.ingresos || 0, ads: e.ads || 0, meta: e.meta || 0, propio: igual(e, comun) ? null : configDe(e) }));
    } catch { return null; }
};

const signo = (n) => `${n < 0 ? '−' : ''}${money(Math.abs(n), 0)}`;

/** Un número editable: mientras se escribe manda el texto; al salir vuelve al valor guardado. */
const useTexto = (valor, onCambio, tope) => {
    const [texto, setTexto] = useState(null);
    return {
        value: texto ?? String(valor).replace('.', ','),
        onChange: (ev) => { setTexto(ev.target.value); const n = Math.max(0, numero(ev.target.value) || 0); onCambio(tope ? Math.min(tope, n) : n); },
        onBlur: () => setTexto(null),
    };
};

/** Un monto de la fila ($), con su rótulo para el teléfono. */
const Dolar = ({ rotulo, valor, onCambio, nombre }) => {
    const campo = useTexto(valor, onCambio);
    return (
        <label className="psim-in us" data-l={rotulo}>
            <input inputMode="decimal" size={1} autoComplete="off" name={nombre} aria-label={rotulo} {...campo} />
            <i>$</i>
        </label>
    );
};

// ---------- La ventana de configuración (va en un portal: usa los tokens `--ui-*`)

const Campo = ({ rotulo, valor, onCambio, unidad, tope, corto }) => {
    const campo = useTexto(valor, onCambio, tope);
    return (
        <InputGroup prefix={unidad === '$' ? '$' : null} className={`psc-in${corto ? ' corto' : ''}`}>
            <input inputMode="decimal" size={1} autoComplete="off" aria-label={rotulo} {...campo} />
            {unidad === '%' && <span className="ui-entry__prefix" aria-hidden="true">%</span>}
        </InputGroup>
    );
};

/**
 * La configuración: comisión de las plataformas, payroll (sueldos fijos y el % de cada rol sobre su parte
 * de lo cobrado) y los gastos que no son anuncios. Sirve para la de todos y para la de un escenario; a la
 * derecha de cada dato va lo que da en dólares con los ingresos de `muestra`.
 */
const Config = ({ titulo, subtitulo, inicial, muestra, notas, real, deTodos, conMeta, onGuardar, onCerrar }) => {
    const [c, setC] = useState(() => configDe(inicial));
    const [meta, setMeta] = useState(muestra.meta || 0);
    const [ingresos, setIngresos] = useState(muestra.ingresos);
    const r = simular({ ...c, ingresos, ads: muestra.ads, meta });
    const poner = (campo) => (v) => setC((x) => ({ ...x, [campo]: v }));
    const ponerEn = (grupo, k) => (v) => setC((x) => ({ ...x, [grupo]: { ...x[grupo], [k]: v } }));
    return (
        <Ventana id="psc-t" icono={deTodos ? <Settings2 /> : <SlidersHorizontal />} titulo={titulo} subtitulo={subtitulo} onCerrar={onCerrar}
            onGuardar={() => onGuardar(c, { meta, ingresos })} guardar="Guardar"
            pie={<>Profit <b className={r.profit < 0 ? 'neg' : ''}>{signo(r.profit)}</b></>}>
            <div className="psc">
                <section>
                    <h4>Plataformas<b>−{money(r.fees, 0)}</b></h4>
                    <div className="psc-f"><span>Comisión</span><Campo rotulo="Comisión de las plataformas" unidad="%" tope={100} valor={c.fee} onCambio={poner('fee')} corto /></div>
                </section>
                <section>
                    <h4>Payroll<b>−{money(r.payroll, 0)}</b></h4>
                    <div className="psc-f"><span>Sueldos fijos</span><Campo rotulo="Sueldos fijos" unidad="$" valor={c.payFijo} onCambio={poner('payFijo')} /></div>
                    {r.coms.map(([k, n, v]) => (
                        <div key={k} className="psc-rol">
                            <div className="psc-f">
                                <span>{n}</span>
                                <span className="psc-x">
                                    <Campo rotulo={`% de ${n}`} unidad="%" tope={100} valor={c.com[k] || 0} onCambio={ponerEn('com', k)} corto />
                                    {k === 'fulfillment' ? <em>de todo</em> : (
                                        <><em>sobre</em><Campo rotulo={`Parte de lo cobrado de ${n}`} unidad="%" tope={100} valor={c.base[k] ?? 100} onCambio={ponerEn('base', k)} corto /></>
                                    )}
                                </span>
                                <b>−{money(v, 0)}</b>
                            </div>
                            {notas[k] && <small>{notas[k]}</small>}
                        </div>
                    ))}
                </section>
                <section>
                    <h4>Otros gastos<b>−{money((c.software || 0) + (c.otros || 0), 0)}</b></h4>
                    <div className="psc-f"><span>Software</span><Campo rotulo="Software" unidad="$" valor={c.software} onCambio={poner('software')} /></div>
                    <div className="psc-f"><span>Otros</span><Campo rotulo="Otros gastos" unidad="$" valor={c.otros} onCambio={poner('otros')} /></div>
                </section>
                {conMeta && (
                    <section>
                        <h4>Meta<b>equilibrio {r.equilibrio == null ? 'sin dato' : money(r.equilibrio, 0)}</b></h4>
                        <div className="psc-f"><span>Quiero un profit de</span><Campo rotulo="Profit objetivo" unidad="$" valor={meta} onCambio={setMeta} /></div>
                        {r.necesario != null && (
                            <p className="psc-nec">Hay que cobrar <b>{money(r.necesario, 0)}</b>
                                <Button type="button" size="sm" onClick={() => setIngresos(Math.round(r.necesario))}>Usar</Button></p>
                        )}
                    </section>
                )}
                <div className="psc-acc">
                    <Button type="button" variant="ghost" size="sm" icon={<RotateCcw />} onClick={() => setC(configDe(real))}>Tomar la del mes real</Button>
                    {deTodos && <Button type="button" variant="ghost" size="sm" icon={<Undo2 />} onClick={deTodos}>Usar la de todos</Button>}
                </div>
            </div>
        </Ventana>
    );
};

// ---------- Las filas

/** Un escenario en una fila: nombre, ingresos, anuncios, adónde va la plata (a la escala de todos) y el Profit. */
const Escenario = ({ e, r, real, mejor, tope, escala, onCambio, onConfig, onDuplicar, onQuitar }) => {
    const fijo = !onCambio;
    const dif = real ? r2(r.profit - real.profit) : 0;
    const total = sum(r.partes, (p) => p[1]) || 1;
    const nombre = e.nombre || 'el escenario';
    return (
        <li className={`psr${fijo ? ' real' : ''}${mejor ? ' mejor' : ''}`}>
            <div className="psr-nom">
                {fijo ? <b>{e.nombre}</b>
                    : <input className="psim-nom" size={1} value={e.nombre} maxLength={30} name="escenario" autoComplete="off" aria-label="Nombre del escenario" onChange={(ev) => onCambio({ nombre: ev.target.value })} />}
                {(mejor || e.propio) && (
                    <span className="psr-chips">
                        {mejor && <em className="mejor">mejor</em>}
                        {e.propio && <button type="button" onClick={onConfig} title="Tiene su propia configuración">propia</button>}
                    </span>
                )}
            </div>
            {fijo ? <span className="psr-fijo" data-l="Ingresos">{money(e.ingresos, 0)}</span> : (
                <div className="psr-ing">
                    <Dolar rotulo="Ingresos" nombre="ingresos" valor={e.ingresos} onCambio={(v) => onCambio({ ingresos: v })} />
                    <input type="range" min="0" max={tope} step="250" value={Math.min(tope, e.ingresos)} aria-label={`Ingresos de ${nombre}`}
                        style={{ '--p': `${Math.min(100, (e.ingresos / tope) * 100)}%` }} onChange={(ev) => onCambio({ ingresos: Number(ev.target.value) })} />
                </div>
            )}
            {fijo ? <span className="psr-fijo" data-l="Anuncios">{money(e.ads, 0)}</span>
                : <Dolar rotulo="Anuncios" nombre="anuncios" valor={e.ads} onCambio={(v) => onCambio({ ads: v })} />}
            <div className="psr-bar">
                <span style={{ width: `${(total / escala) * 100}%` }}>
                    {r.partes.filter((p) => p[1] > 0).map(([n, v, c]) => <i key={n} title={`${n} ${money(v, 0)} · ${pctDe(v, r.ingresos)}%`} style={{ flexGrow: v, background: c }} />)}
                </span>
            </div>
            <div className="psr-res">
                <b className={r.profit < 0 ? 'neg' : ''}>{signo(r.profit)}</b>
                <small>margen {r.margen}%{!fijo && real ? <> · <span className={dif < 0 ? 'neg' : ''}>{dif >= 0 ? '+' : '−'}{money(Math.abs(dif), 0)}</span></> : ''}</small>
            </div>
            <span className="psim-acc">
                {!fijo && (
                    <>
                        <button type="button" title="Configurar este escenario" aria-label={`Configurar ${nombre}`} onClick={onConfig}><SlidersHorizontal /></button>
                        <button type="button" title="Duplicar" aria-label={`Duplicar ${nombre}`} onClick={onDuplicar}><Copy /></button>
                        <button type="button" className="quitar" title="Quitar" aria-label={`Quitar ${nombre}`} onClick={onQuitar}><X /></button>
                    </>
                )}
            </span>
        </li>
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
    const nuevo = (nombre, cambios = {}) => ({ nombre, ingresos: real.ingresos, ads: real.ads, meta: 0, propio: null, ...cambios });
    const iniciales = () => ({ comun: configDe(real), lista: [nuevo('Igual que hoy'), nuevo('Objetivo', { ingresos: Math.round((real.ingresos * 1.5) / 250) * 250 })] });
    const [estado, setEstado] = useState(leer);
    const [config, setConfig] = useState(null);     // null, 'todos' o el índice del escenario
    // La primera vez (o tras «Reiniciar») todo nace del mes real, cuando ya llegaron los %.
    useEffect(() => {
        if (estado || tasas === undefined || !app.payroll) return;
        const comun = configDe(real);
        const anteriores = leerAnterior(comun);
        setEstado(anteriores ? { comun, lista: anteriores } : iniciales());
    }, [estado, tasas, app.payroll]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (!estado) return;
        try { localStorage.setItem(GUARDADO, JSON.stringify(estado)); } catch { /* sin almacenamiento: dura mientras la página está abierta */ }
    }, [estado]);

    if (!estado || tasas === undefined || !app.payroll) return <section className="card"><div className="vacio">Armando el simulador…</div></section>;

    const { comun, lista } = estado;
    const setLista = (fn) => setEstado((s) => ({ ...s, lista: fn(s.lista) }));
    const rReal = simular(real);
    const res = lista.map((e) => simular(armar(e, comun)));
    const mejor = lista.length > 1 ? res.reduce((m, r, i) => (r.profit > res[m].profit ? i : m), 0) : -1;
    const tope = Math.max(40000, Math.ceil((Math.max(real.ingresos, ...lista.map((e) => e.ingresos)) * 1.6) / 5000) * 5000);
    const escala = Math.max(1, ...[rReal, ...res].map((r) => sum(r.partes, (p) => p[1])));
    const cambiar = (i) => (cambios) => setLista((l) => l.map((x, j) => (j === i ? { ...x, ...cambios } : x)));
    const quitar = (i) => setLista((l) => l.filter((_, j) => j !== i));
    const agregar = () => setLista((l) => (l.length < MAX ? [...l, nuevo(`Escenario ${l.length + 1}`)] : l));
    const duplicar = (i) => setLista((l) => (l.length < MAX ? [...l.slice(0, i + 1), { ...l[i], propio: l[i].propio && configDe(l[i].propio), nombre: `${l[i].nombre} (copia)`.slice(0, 30) }, ...l.slice(i + 1)] : l));
    const cerrar = () => setConfig(null);
    const propias = lista.filter((e) => e.propio).length;
    const elegido = typeof config === 'number' ? lista[config] : null;

    return (
        <section className="liq aura psim">
            <Humo />
            <div className="head" style={{ margin: 0 }}>
                <div><div className="eyebrow">Simulador</div><h2>¿Y si cobráramos…?</h2></div>
                <div className="lqb">
                    <button type="button" className="salb" title="Comisiones, sueldos y gastos de todos los escenarios" onClick={() => setConfig('todos')}><Settings2 />Configurar</button>
                    <button type="button" className="salb" title="Volver a empezar desde el mes real" onClick={() => setEstado(iniciales())}><RotateCcw />Reiniciar</button>
                    {lista.length < MAX && <button type="button" className="salb psim-mas" onClick={agregar}><Plus />Escenario</button>}
                </div>
            </div>

            <div className="psr-cab" aria-hidden="true">
                <span>Escenario</span><span>Ingresos</span><span>Anuncios</span>
                <span className="psr-ley">{rReal.partes.filter((_, k) => [rReal, ...res].some((r) => r.partes[k][1] > 0)).map(([n, , c]) => <span key={n}><i style={{ background: c }} />{n}</span>)}</span>
                <span>Profit</span><span />
            </div>
            <ol className="psr-li">
                <Escenario e={real} r={rReal} tope={tope} escala={escala} />
                {lista.map((e, i) => (
                    <Escenario key={i} e={e} r={res[i]} real={rReal} mejor={i === mejor} tope={tope} escala={escala} onCambio={cambiar(i)}
                        onConfig={() => setConfig(i)} onDuplicar={() => duplicar(i)} onQuitar={() => quitar(i)} />
                ))}
            </ol>
            {lista.length < MAX && <button type="button" className="psim-add" onClick={agregar}><Plus /><span>Agregar escenario</span></button>}

            {config === 'todos' && (
                <Config titulo="Configuración de todos" subtitulo={propias ? `${propias} ${propias === 1 ? 'escenario tiene' : 'escenarios tienen'} la suya y no cambia.` : 'Vale para todos los escenarios.'}
                    inicial={comun} muestra={real} notas={notas} real={real} onCerrar={cerrar}
                    onGuardar={(c) => { setEstado((s) => ({ ...s, comun: c })); cerrar(); }} />
            )}
            {elegido && (
                <Config titulo={`Configurar ${elegido.nombre || 'el escenario'}`} subtitulo="Solo cambia este escenario." conMeta
                    inicial={elegido.propio || comun} muestra={elegido} notas={notas} real={real} onCerrar={cerrar}
                    deTodos={elegido.propio ? () => { cambiar(config)({ propio: null }); cerrar(); } : null}
                    onGuardar={(c, { meta, ingresos }) => { cambiar(config)({ propio: igual(c, comun) ? null : c, meta, ingresos }); cerrar(); }} />
            )}
        </section>
    );
};

export default Simulador;
