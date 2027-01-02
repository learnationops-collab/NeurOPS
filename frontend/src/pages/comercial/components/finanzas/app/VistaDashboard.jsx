import { useEffect, useState } from 'react';
import * as apiFz from '../finanzasApi';
import { PAL, agrupar, dashboardDe, origenDe, pctDe, porDia, procesadorDe, profitDe, r2, tipoDe } from './modelo';
import { verMonto } from './montos';
import { Barras, Humo, Numero, Titulo } from './piezas';
import { tieneSaldos } from './profitPiezas';

/**
 * Dashboard (rehecho el 04/12/2026, Mario: «las estadísticas están mal diseñadas»). Una sola fuente por
 * cifra: lo que llegó sale de Conciliación (los CSV y los pagos a mano, como Diferencias), el payroll de
 * la nómina y el profit de Profit. Arriba, cuatro cifras y una barra con qué pasó con cada dólar que
 * entró; después Equipo contra Bancos y la nómina; abajo, el cash por día y de dónde vino.
 */
const Dias = ({ filas, desde, hasta }) => {
    const d = porDia(filas, desde, hasta);
    const mx = Math.max(1, ...d.map((x) => x.v));
    const [tip, setTip] = useState(null);
    const marcas = [0, Math.floor(d.length / 4), Math.floor(d.length / 2), Math.floor((3 * d.length) / 4), d.length - 1];
    const fecha = (iso) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;
    return (
        <>
            <div className="days" onPointerLeave={() => setTip(null)}>
                {d.map((x, i) => (
                    <i key={x.iso} className={x.v ? '' : 'z'} style={{ height: `${x.v ? Math.max(3, (x.v / mx) * 100) : 2}%`, '--d': `${i * 0.025}s` }}
                        onPointerOver={(e) => setTip({ i, left: e.currentTarget.offsetLeft + e.currentTarget.offsetWidth / 2, top: e.currentTarget.offsetTop })} />
                ))}
                {tip && (
                    <div className="dtip" style={{ left: tip.left, top: tip.top }}>
                        {fecha(d[tip.i].iso)} · {d[tip.i].v ? `${verMonto(d[tip.i].v)} · ${d[tip.i].n} ${d[tip.i].n === 1 ? 'cobro' : 'cobros'}` : 'sin cobros'}
                    </div>
                )}
            </div>
            <div className="dax">{[...new Set(marcas)].map((i) => <span key={i}>{fecha(d[i].iso)}</span>)}</div>
        </>
    );
};

const Tarjeta = ({ titulo, sub, children, onVer }) => (
    <div className="card dc">
        <div className="db-th">
            <div><h3>{titulo}</h3>{sub && <p>{sub}</p>}</div>
            {onVer && <button type="button" className="db-ver" onClick={onVer}>Ver</button>}
        </div>
        <div className="hb">{children}</div>
    </div>
);

const Cifra = ({ rotulo, valor, sub, clase = '', onIr }) => (
    <button type="button" className={`db-k ${clase}`} onClick={onIr}>
        <span>{rotulo}</span>
        {valor == null ? <b>—</b> : <Numero valor={valor} className={valor < 0 ? 'neg' : undefined} />}
        <small>{sub}</small>
    </button>
);

/** Las filas de un desglose con su parte del total: «3 cobros · 24%». */
const desglose = (filas, clave, total) => agrupar(filas, clave)
    .map(([k, v, n], i) => [k, v, PAL[i % PAL.length], `${n} ${n === 1 ? 'cobro' : 'cobros'} · ${pctDe(v, total)}%`]);

/** El día del último cobro cargado de las pasarelas, «2/12»: dice hasta dónde llega la cifra. */
const hastaDe = (pasarelas) => {
    const h = Object.values(pasarelas || {}).map((p) => p.hasta).filter(Boolean).sort().pop();
    return h ? `${Number(h.slice(8, 10))}/${Number(h.slice(5, 7))}` : null;
};

const VistaDashboard = ({ app, periodo, onIr }) => {
    const [conc, setConc] = useState(null);
    useEffect(() => {
        let vivo = true;
        apiFz.getConciliacion(periodo).then((d) => { if (vivo) setConc(d?.kpis ? { ...d.kpis, hasta: hastaDe(d.pasarelas) } : null); }).catch(() => { if (vivo) setConc(null); });
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [periodo.desde, periodo.hasta]);

    if (!app.cobros || !app.personas) {
        return <><Titulo num="00" texto="Dashboard" /><section className="card"><div className="vacio">Cargando el período…</div></section></>;
    }
    const D = dashboardDe({ cobros: app.cobros, personas: app.personas, puente: app.puente });
    const pro = tieneSaldos(app.foto) ? profitDe({ personas: app.personas, foto: app.foto, presupuesto: app.anuncios?.budget || 0, gastadoAnuncios: app.anuncios?.spent }).pro : null;

    // Lo que llegó: el de Conciliación si hay CSV; si no, el de los cobros del período.
    const n = conc?.nucleo;
    const real = n?.con_csv ? n.real : null;
    const neto = real ? real.neto : D.cobrado;
    const comisiones = real ? real.comision : D.fees;
    const bruto = r2(neto + comisiones);
    const cobrosN = real ? real.cobros : D.n;
    const queda = r2(neto - D.out);
    const flujo = [['Comisiones de plataformas', comisiones, 'var(--bad)'],
        ...D.areas.map(([t, v, c]) => [`Payroll ${t}`, v, c]),
        ['Queda', Math.max(0, queda), 'var(--ok)']].filter((x) => x[1] > 0);
    const reportado = n?.reportado?.neto;
    const dif = n?.diferencia?.neto;
    const pendientes = conc?.todas?.pendientes?.total ?? 0;
    const tipo = agrupar(D.filas, tipoDe);

    return (
        <>
            <Titulo num="00" texto="Dashboard" />
            <section className="card kpi aura db-hero">
                <Humo />
                <div className="db-k4">
                    <Cifra rotulo="Llegó a bancos" valor={neto} onIr={() => onIr('procesadores')}
                        sub={`${cobrosN} ${cobrosN === 1 ? 'cobro' : 'cobros'}${conc?.hasta ? ` · hasta el ${conc.hasta}` : ''} · neto de comisiones`} />
                    <Cifra rotulo="Payroll" valor={D.out} onIr={() => onIr('payroll')} sub={`${pctDe(D.out, neto)}% de lo que llegó`} />
                    <Cifra rotulo="Queda después del payroll" valor={queda} onIr={() => onIr('payroll')} sub={`margen ${pctDe(queda, neto)}%`} />
                    <Cifra rotulo="Profit libre" clase="db-pro" valor={pro} onIr={() => onIr('profit')}
                        sub={pro == null ? 'faltan los saldos' : 'en las cuentas, después de gastos'} />
                </div>
                <div className="db-flujo">
                    <div className="db-fc"><span>Qué pasó con cada dólar cobrado</span><b>{verMonto(bruto, 0)} bruto</b></div>
                    <div className="db-fbar">
                        {flujo.map(([t, v, c], i) => (
                            <i key={t} className="grow" title={`${t} ${verMonto(v, 0)}`} style={{ flex: v, background: c, '--d': `${i * 0.1}s` }} />
                        ))}
                    </div>
                    <div className="db-fley">
                        {flujo.map(([t, v, c]) => (
                            <span key={t} style={{ '--c': c }}><i>{t}</i><b>{verMonto(v, 0)}</b><em>{pctDe(v, bruto)}%</em></span>
                        ))}
                    </div>
                </div>
            </section>

            <div className="dgrid">
                <Tarjeta titulo="Equipo contra bancos" sub="Lo reportado y lo que llegó, netos" onVer={() => onIr('diferencias')}>
                    {n ? (
                        <>
                            <Barras items={[['Equipo', reportado || 0, 'var(--vio)', `${n.reportado.ventas} ventas`],
                                ['Bancos', real?.neto || 0, 'var(--neu)', real ? `${real.cobros} cobros` : 'falta el CSV']]} />
                            <div className="db-pie">
                                <span>Diferencia <b className={dif == null ? '' : Math.abs(dif) < 10 ? 'ok' : 'amb'}>{dif == null ? '—' : `${dif > 0 ? '+' : dif < 0 ? '−' : ''}${verMonto(Math.abs(dif), 0)}`}</b></span>
                                <span>{pendientes ? `${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'} de conciliar` : 'Todo conciliado'}</span>
                            </div>
                        </>
                    ) : <div className="db-cargando">Cargando la conciliación…</div>}
                </Tarjeta>
                <Tarjeta titulo="Nómina" sub="Por departamento y por concepto" onVer={() => onIr('payroll')}>
                    <Barras items={D.areas.map(([t, v, c, k]) => [t, v, c, `${k} ${k === 1 ? 'persona' : 'personas'} · ${pctDe(v, D.out)}%`])} />
                    <div className="db-chips">
                        {D.cats.map(([t, v, c]) => <span key={t} style={{ '--c': c }}>{t}<b>{verMonto(v, 0)}</b></span>)}
                    </div>
                </Tarjeta>
            </div>

            <div className="card dc">
                <div className="db-th"><div><h3>Cash por día</h3><p>Lo que entró cada día · ticket promedio {verMonto(D.n ? D.cobrado / D.n : 0, 0)}</p></div></div>
                <Dias filas={D.filas} desde={periodo.desde} hasta={periodo.hasta} />
            </div>

            <div className="dgrid db-3">
                <Tarjeta titulo="Por programa"><Barras items={desglose(D.filas, 'programa', D.cobrado)} /></Tarjeta>
                <Tarjeta titulo="Por tipo de pago"><Barras items={desglose(D.filas, tipoDe, D.cobrado)} /></Tarjeta>
                <Tarjeta titulo="Por origen"><Barras items={desglose(D.filas, origenDe, D.cobrado)} /></Tarjeta>
                <Tarjeta titulo="Por procesador"><Barras items={desglose(D.filas, procesadorDe, D.cobrado)} /></Tarjeta>
                <Tarjeta titulo="Por closer"><Barras items={desglose(D.filas, 'closer', D.cobrado)} /></Tarjeta>
                <Tarjeta titulo="Ticket por tipo" sub="Promedio por cobro">
                    <Barras items={tipo.map(([k, v, c], i) => [k, r2(v / c), PAL[i % PAL.length], `${c} ${c === 1 ? 'cobro' : 'cobros'}`]).sort((x, y) => y[1] - x[1])} />
                </Tarjeta>
            </div>
        </>
    );
};

export default VistaDashboard;
