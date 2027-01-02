import { useState } from 'react';
import { Landmark, ListChecks, Plus, Projector, RotateCcw, SlidersHorizontal, Wallet, X } from 'lucide-react';
import { Button, IconButton, Input, Segmented } from '../../../../../components/standard';
import { numero } from './PanelAjustes';
import Comprometido from './Comprometido';
import { COLOR_PAYROLL, colorGasto, cuentasDe, profitDe, r2, sum } from './modelo';
import { verMonto } from './montos';
import { Humo, Titulo } from './piezas';
import Proyector from './Proyector';
import { Barra, Editar, Lapiz, Leyenda, Monto, Ventana, coma, money0, tieneSaldos, useAnimacion } from './profitPiezas';
import Simulador from './Simulador';

/**
 * Profit (Mario, 04/12/2026): una sola vista, sin pestañas. A la izquierda el Profit, al lado lo
 * Disponible (las cuentas) y los Gastos (payroll que falta y lo que hay que guardar del mes); abajo, una
 * barra con cómo se reparte lo disponible. Saldos y gastos se editan en una ventana.
 *
 * Los saldos se cargan ANTES de pagar el payroll: desde ese momento el payroll que resta queda fijo
 * aunque se marque gente como pagada, porque esa plata sale de estas mismas cuentas.
 *
 * Summary y Comprometido (Mario, 24/12/2026): la primera pestaña pasa a llamarse «Summary» y «Mes actual»
 * deja su lugar a «Comprometido», donde se cargan los compromisos del mes (antes, una ventana). En Summary
 * cada cuenta y cada compromiso se toca: la barra lo marca y la leyenda dice qué parte es y de qué está hecho.
 */
const fechaFoto = (iso) => {
    if (!iso) return 'Sin saldos';
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return `Saldos al ${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
// ---------- Las ventanas de edición

/** Las cuentas: nombre y saldo, se agregan y se quitan. */
const EditorSaldos = ({ foto, onGuardar, onCerrar }) => {
    const [filas, setFilas] = useState(() => cuentasDe(foto).map((c) => ({ ...c, monto: coma(c.monto) })));
    const poner = (i, campo, x) => setFilas((l) => l.map((f, j) => (j === i ? { ...f, [campo]: x } : f)));
    const total = sum(filas, (f) => numero(f.monto));
    const guardar = () => {
        const accounts = {};
        filas.forEach((f) => {
            const nombre = f.nombre.trim().slice(0, 40);
            if (nombre) accounts[nombre] = [r2((accounts[nombre]?.[0] || 0) + numero(f.monto))];
        });
        onGuardar({ accounts });
    };
    return (
        <Ventana id="pfe-saldos" icono={<Landmark />} titulo="Saldos de las cuentas" subtitulo="Cargalos antes de pagar el payroll."
            onCerrar={onCerrar} onGuardar={guardar} guardar="Guardar saldos" pie={<>Disponible <b>{verMonto(total)}</b></>}>
            <div className="pfe-lista">
                <div className="pfe-fila pfe-cab pfe-2"><span>Cuenta</span><span>Saldo</span><span /></div>
                {filas.map((f, i) => (
                    <div key={i} className="pfe-fila pfe-2" style={{ '--c': f.color }}>
                        <Input value={f.nombre} maxLength={40} placeholder="Nombre de la cuenta" aria-label="Nombre de la cuenta"
                            onChange={(e) => poner(i, 'nombre', e.target.value)} />
                        <Monto valor={f.monto} onCambio={(x) => poner(i, 'monto', x)} rotulo={`Saldo de ${f.nombre || 'la cuenta'}`} />
                        <IconButton size="sm" icon={<X />} label={`Quitar ${f.nombre || 'la cuenta'}`}
                            onClick={() => setFilas((l) => l.filter((_, j) => j !== i))} />
                    </div>
                ))}
            </div>
            <Button type="button" variant="ghost" icon={<Plus />} className="pfe-mas"
                onClick={() => setFilas((l) => [...l, { clave: `n${l.length}`, nombre: '', color: 'var(--sec)', monto: '0' }])}>
                Agregar cuenta
            </Button>
        </Ventana>
    );
};

// ---------- La vista

/**
 * Profit híbrido (07/12/2026, Mario): la cuenta arriba (Disponible − Comprometido = Profit, con la
 * cobertura), debajo las dos barras a la misma escala (el déficit rayado en la de Disponible, el
 * excedente en la de Comprometido) y a la derecha lo Ejecutado y el presupuesto de publicidad.
 * Comprometido es lo que falta de cada gasto; Ejecutado, lo que ya salió y no resta.
 */
const Profit = ({ app, onEditar, vuelta }) => {
    const w = useAnimacion(vuelta);
    const [elegido, setElegido] = useState({ disp: null, comp: null });
    const elegir = (lado) => (n) => setElegido((e) => ({ ...e, [lado]: e[lado] === n ? null : n }));
    const presupuesto = app.anuncios?.budget || 0;
    const gastadoAnuncios = app.anuncios?.spent;

    if (!tieneSaldos(app.foto)) {
        return (
            <section className="card pf">
                <div className="vacio">
                    {app.editable ? <>Cargá los saldos de las cuentas antes de pagar el payroll. <button type="button" className="salb" onClick={() => onEditar('saldos')}><Lapiz />Cargar saldos</button></>
                        : 'Elegí un mes para ver la liquidez.'}
                </div>
            </section>
        );
    }

    const { liq, res, pro, gastos } = profitDe({ personas: app.personas || [], foto: app.foto, presupuesto, gastadoAnuncios });
    const cuentas = cuentasDe(app.foto);
    // De mayor a menor: la cuenta más grande primero. Una cuenta con varias partes (dos saldos de Stripe) las dice al tocarla.
    const disp = cuentas.map((c) => ({ n: c.nombre, v: c.monto, c: c.color, d: c.partes.length > 1 ? c.partes.map((x) => verMonto(x)).join(' + ') : null }))
        .sort((a, b) => b.v - a.v);
    const color = (i) => (i ? colorGasto(i - 1) : COLOR_PAYROLL);
    const conColor = res.map((r, i) => ({ r, c: color(i) }));
    const comp = conColor.filter(({ r }) => r[1] > 0).map(({ r, c }) => ({ n: r[0], v: r[1], c,
        d: r[4].personas ? `${r[4].personas} ${r[4].personas === 1 ? 'persona' : 'personas'}` : r[4].ya > 0 ? `gastado ${money0(r[4].ya)} de ${money0(r[4].total)}` : null }));
    const ejec = conColor.filter(({ r }) => r[4].ya > 0).map(({ r, c }) => ({ n: r[0], v: r[4].ya, c }));
    const totEjec = sum(ejec, (x) => x.v);
    // La publicidad que ya se está gastando: la del mes en curso, no la reservada para el que viene.
    const ads = res.find((r) => /anunc|public/i.test(r[0]) && r[4].ya > 0);
    const neg = pro < 0;
    const escala = Math.max(liq, gastos) || 1;
    const cobertura = gastos ? (liq / gastos) * 100 : 100;
    const editar = (que, clave) => app.editable && <Editar que={que} onEditar={() => onEditar(clave)} />;

    return (
        <div className="pfh">
            <div className="pfh-col">
                <section className="pfh-pn pfh-eq aura">
                    <Humo tam="mid" />
                    <div className="pfh-k">
                        <div className="pfh-kh"><span className="eb">Disponible</span>{editar('disponible', 'saldos')}</div>
                        <b>{verMonto(liq * w)}</b>
                    </div>
                    <span className="pfh-op" aria-hidden="true">−</span>
                    <div className="pfh-k gold">
                        <div className="pfh-kh"><span className="eb">Comprometido</span>{editar('comprometido', 'gastos')}</div>
                        <b>{verMonto(gastos * w)}</b>
                    </div>
                    <span className="pfh-op" aria-hidden="true">=</span>
                    <div className={`pfh-res ${neg ? 'neg' : 'pos'}`}>
                        <div><span className="eb">Profit</span><b>{verMonto(pro * w)}</b></div>
                        <div className="pfh-cov"><b>{`${(Math.min(cobertura, 999) * w).toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`}</b><span>cobertura</span></div>
                    </div>
                </section>

                <section className="pfh-pn pfh-bars">
                    <div className="pfh-bh"><span className="eb">Disponible vs. comprometido</span><span>Escala {money0(escala)}</span></div>
                    <div className="pfh-fila">
                        <span className="pfh-rl">Disponible<b>{money0(liq)}</b></span>
                        <Barra items={disp} escala={escala} w={w} elegido={elegido.disp} onElegir={elegir('disp')}
                            hueco={neg ? { clase: 'deficit', v: -pro, t: `Déficit ${verMonto(-pro)}` } : null} />
                        <Leyenda items={disp} total={liq} elegido={elegido.disp} onElegir={elegir('disp')}>
                            {neg && <span className="pfh-ch-fin neg">Déficit {verMonto(-pro)}</span>}
                        </Leyenda>
                    </div>
                    <div className="pfh-fila">
                        <span className="pfh-rl">Comprometido<b>{money0(gastos)}</b></span>
                        <Barra items={comp} escala={escala} w={w} elegido={elegido.comp} onElegir={elegir('comp')}
                            hueco={!neg && pro > 0 ? { clase: 'excedente', v: pro, t: `Excedente ${verMonto(pro)}` } : null} />
                        <Leyenda items={comp} total={gastos} elegido={elegido.comp} onElegir={elegir('comp')}>
                            {!neg && pro > 0 && <span className="pfh-ch-fin pos">Excedente {verMonto(pro)}</span>}
                        </Leyenda>
                    </div>
                </section>
            </div>

            <div className="pfh-col">
                <section className="pfh-pn pfh-ej">
                    <div><span className="eb">Ejecutado</span><b className="pfh-tot">{verMonto(totEjec * w)}</b></div>
                    <div className="pfh-stack">
                        {ejec.map((x) => <i key={x.n} title={`${x.n} ${verMonto(x.v)}`} style={{ flexGrow: (x.v / (totEjec || 1)) * w, '--c': x.c }} />)}
                    </div>
                    <ul className="pfh-li">
                        {ejec.map((x) => (
                            <li key={x.n} style={{ '--c': x.c }}>
                                <span>{x.n}</span><b>{verMonto(x.v)}</b><em>{totEjec ? Math.round((x.v / totEjec) * 100) : 0}%</em>
                            </li>
                        ))}
                        {!ejec.length && <li className="pfh-nada">Nada ejecutado todavía</li>}
                    </ul>
                </section>
                {ads && ads[4].total > 0 && (
                    <section className="pfh-pn pfh-ads">
                        <span className="eb">Presupuesto publicitario</span>
                        <div className="pfh-adv">
                            <span><b>{money0(ads[4].ya)}</b> / {money0(ads[4].total)}</span>
                            <b className="pfh-pct">{Math.round((ads[4].ya / ads[4].total) * 100)}%</b>
                        </div>
                        <div className="pfh-track"><i style={{ width: `${Math.min(100, (ads[4].ya / ads[4].total) * 100) * w}%` }} /></div>
                        <span className="pfh-nota">Saldo {money0(ads[1])}</span>
                    </section>
                )}
            </div>
        </div>
    );
};

// Profit y, al lado, el Simulador (Mario, 04/12/2026): la pestaña queda guardada en el navegador.
const PESTANA_GUARDADA = 'finanzas.profit.pestana';
// «Summary» y «Comprometido» (24/12/2026, Mario): la cuenta del mes y, al lado, los compromisos que la arman.
// «Proyector» (24/12/2026, Mario): dónde termina el mes si entra más plata, ya sin las comisiones.
const PESTANAS = [
    { value: 'profit', label: 'Summary', icon: <Wallet /> },
    { value: 'comprometido', label: 'Comprometido', icon: <ListChecks /> },
    { value: 'proyector', label: 'Proyector', icon: <Projector /> },
    { value: 'simulador', label: 'Simulador', icon: <SlidersHorizontal /> },
];
const leerPestana = () => {
    try { const v = localStorage.getItem(PESTANA_GUARDADA); return PESTANAS.some((x) => x.value === v) ? v : 'profit'; } catch { return 'profit'; }
};

const VistaProfit = ({ app, mes }) => {
    const [editando, setEditando] = useState(null);
    const [pestana, setPestana] = useState(leerPestana);
    const [vuelta, setVuelta] = useState(0);
    const elegir = (p) => {
        setPestana(p);
        try { localStorage.setItem(PESTANA_GUARDADA, p); } catch { /* sin almacenamiento */ }
    };
    const cerrar = () => setEditando(null);
    const guardar = (aviso) => async (f) => { setEditando(null); await app.guardarFoto(f, aviso); };
    const cargando = app.foto === undefined || !app.personas;
    // El lápiz de «Comprometido» lleva a su pestaña; el de «Disponible» abre los saldos.
    const editar = (que) => (que === 'gastos' ? elegir('comprometido') : setEditando(que));
    return (
        <>
            <Titulo num="03" texto="Profit" chip={(
                <>
                    {pestana === 'profit' && <span className="vchip">{fechaFoto(tieneSaldos(app.foto) ? app.foto.taken_at : null)}</span>}
                    {pestana !== 'simulador' && tieneSaldos(app.foto) && (
                        <button type="button" className="pfh-re" aria-label="Ver la animación de nuevo" title="Ver de nuevo"
                            onClick={() => setVuelta((v) => v + 1)}><RotateCcw /></button>
                    )}
                    <Segmented className="fz-tabs fz-tabs--ico" label="Vistas de Profit" value={pestana} options={PESTANAS} onChange={elegir} />
                </>
            )} />
            {cargando ? <section className="card"><div className="vacio">Cargando…</div></section>
                : pestana === 'simulador' ? <Simulador app={app} mes={mes} />
                    : pestana === 'comprometido' ? <Comprometido key={mes} app={app} vuelta={vuelta} />
                        : pestana === 'proyector' ? <Proyector app={app} onEditar={editar} vuelta={vuelta} />
                        : <Profit app={app} onEditar={editar} vuelta={vuelta} />}
            {editando === 'saldos' && <EditorSaldos foto={app.foto} onCerrar={cerrar} onGuardar={guardar('Saldos guardados')} />}
        </>
    );
};

export default VistaProfit;
