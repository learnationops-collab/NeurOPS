import { useState } from 'react';
import { Landmark, Plus, Receipt, SlidersHorizontal, Wallet, X } from 'lucide-react';
import { Button, IconButton, Input, InputGroup, Modal, ModalHeader, Segmented } from '../../../../../components/standard';
import { numero } from './PanelAjustes';
import { cuentasDe, gastosDe, money, profitDe, r2, sum } from './modelo';
import { BotonAnimar, Humo, Titulo, tween, wait } from './piezas';
import Simulador from './Simulador';

/**
 * Profit (Mario, 04/12/2026): una sola vista, sin pestañas. A la izquierda el Profit, al lado lo
 * Disponible (las cuentas) y los Gastos (payroll que falta y lo que hay que guardar del mes); abajo, una
 * barra con cómo se reparte lo disponible. Saldos y gastos se editan en una ventana.
 *
 * Los saldos se cargan ANTES de pagar el payroll: desde ese momento el payroll que resta queda fijo
 * aunque se marque gente como pagada, porque esa plata sale de estas mismas cuentas.
 */
const fechaFoto = (iso) => {
    if (!iso) return 'Sin saldos';
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return `Saldos al ${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const coma = (x) => String(x ?? 0).replace('.', ',');
const pct = (x, de) => (de > 0 ? `${Math.round((x / de) * 100)}%` : '—');

const Lapiz = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></svg>
);

// ---------- Las ventanas de edición

const Monto = ({ valor, onCambio, rotulo }) => (
    <InputGroup prefix="$" className="pfe-monto">
        <input inputMode="decimal" value={valor} aria-label={rotulo} onChange={(e) => onCambio(e.target.value)} />
    </InputGroup>
);

const Ventana = ({ id, icono, titulo, subtitulo, onCerrar, onGuardar, guardar, pie, children }) => (
    <Modal onClose={onCerrar} labelledBy={id} className="pfe">
        <form onSubmit={(e) => { e.preventDefault(); onGuardar(); }} className="pfe-form">
            <ModalHeader title={titulo} subtitle={subtitulo} icon={icono} titleId={id} onClose={onCerrar} />
            {children}
            <div className="pfe-pie">
                <span className="pfe-total">{pie}</span>
                <Button type="button" onClick={onCerrar}>Cancelar</Button>
                <Button type="submit" variant="primary">{guardar}</Button>
            </div>
        </form>
    </Modal>
);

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
            onCerrar={onCerrar} onGuardar={guardar} guardar="Guardar saldos" pie={<>Disponible <b>{money(total)}</b></>}>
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

/** Los gastos del mes: nombre, total y lo ya gastado. El payroll no se edita acá: sale de Payroll. */
const EditorGastos = ({ gastos, payroll, liq, onGuardar, onCerrar }) => {
    const [filas, setFilas] = useState(() => gastos.map((g) => ({ nombre: g.nombre, monto: coma(g.monto), gastado: coma(g.gastado || 0) })));
    const poner = (i, campo, x) => setFilas((l) => l.map((f, j) => (j === i ? { ...f, [campo]: x } : f)));
    const queda = (f) => Math.max(0, r2(numero(f.monto) - numero(f.gastado)));
    const sobra = r2(liq - payroll - sum(filas, queda));
    const guardar = () => onGuardar({
        expenses: filas.filter((f) => f.nombre.trim())
            .map((f) => ({ nombre: f.nombre.trim().slice(0, 40), monto: numero(f.monto), gastado: numero(f.gastado) })),
    });
    return (
        <Ventana id="pfe-gastos" icono={<Receipt />} titulo="Gastos del mes" subtitulo="Lo que hay que guardar o pagar. Se resta lo que falta."
            onCerrar={onCerrar} onGuardar={guardar} guardar="Guardar gastos"
            pie={<>Sobra <b className={sobra < 0 ? 'pfe-neg' : 'pfe-ok'}>{money(sobra)}</b></>}>
            <div className="pfe-lista">
                <div className="pfe-fila pfe-cab pfe-3"><span>Gasto</span><span>Del mes</span><span>Ya gastado</span><span>Falta</span><span /></div>
                <div className="pfe-fila pfe-3 pfe-fijo">
                    <span>Payroll</span><span>{money(payroll)}</span><span className="pfe-nota">sale de Payroll</span><b>{money(payroll)}</b><span />
                </div>
                {filas.map((f, i) => (
                    <div key={i} className="pfe-fila pfe-3">
                        <Input value={f.nombre} maxLength={40} placeholder="Nombre del gasto" aria-label="Nombre del gasto"
                            onChange={(e) => poner(i, 'nombre', e.target.value)} />
                        <Monto valor={f.monto} onCambio={(x) => poner(i, 'monto', x)} rotulo={`Total de ${f.nombre || 'el gasto'}`} />
                        <Monto valor={f.gastado} onCambio={(x) => poner(i, 'gastado', x)} rotulo={`Ya gastado de ${f.nombre || 'el gasto'}`} />
                        <b>{money(queda(f))}</b>
                        <IconButton size="sm" icon={<X />} label={`Quitar ${f.nombre || 'el gasto'}`}
                            onClick={() => setFilas((l) => l.filter((_, j) => j !== i))} />
                    </div>
                ))}
            </div>
            <Button type="button" variant="ghost" icon={<Plus />} className="pfe-mas"
                onClick={() => setFilas((l) => [...l, { nombre: '', monto: '0', gastado: '0' }])}>
                Agregar gasto
            </Button>
        </Ventana>
    );
};

// ---------- La vista

const Columna = ({ rotulo, valor, clase = '', accion, children }) => (
    <div className={`pf-col ${clase}`}>
        <div className="pf-cab">
            <span className="l">{rotulo}</span>
            {accion}
        </div>
        <div className="pf-n">{valor}</div>
        {children}
    </div>
);

const Profit = ({ app, onEditar }) => {
    const [w, setW] = useState(1);
    const presupuesto = app.anuncios?.budget || 0;
    const gastadoAnuncios = app.anuncios?.spent;
    const { liq, res, pro, gastos, mb } = profitDe({ personas: app.personas || [], foto: app.foto, presupuesto, gastadoAnuncios });
    const cuentas = cuentasDe(app.foto);
    const maxCuenta = Math.max(...cuentas.map((c) => c.monto), 0) || 1;
    const base = Math.max(liq, gastos) || 1;
    const reparto = [...res.map((r) => ({ n: r[0], v: r[1], c: r[2] })), { n: 'Profit', v: Math.max(0, pro), c: 'var(--ok)' }].filter((x) => x.v > 0);

    const animar = async () => {
        setW(0);
        await wait(250);
        await tween(1500, setW);
    };
    const editar = (que) => app.editable && (
        <button type="button" className="salb pf-ed" title={`Editar ${que}`} onClick={() => onEditar(que)}><Lapiz />Editar</button>
    );

    return (
        <section className="liq aura pf">
            <Humo />
            <div className="head" style={{ margin: 0 }}>
                <div><div className="eyebrow">Liquidez</div><h2>Lo que queda libre</h2></div>
                <div className="lqb"><BotonAnimar onAnimar={animar} auto={!!app.foto} /></div>
            </div>
            {!app.foto ? (
                <div className="vacio">
                    {app.editable ? <>Cargá los saldos de las cuentas antes de pagar el payroll. <button type="button" className="salb" onClick={() => onEditar('saldos')}><Lapiz />Cargar saldos</button></>
                        : 'Elegí un mes para ver la liquidez.'}
                </div>
            ) : (
                <>
                    <div className="pf-grid">
                        <Columna rotulo="Profit" clase="pf-pro" valor={<span className={pro < 0 ? 'neg' : 'ok'}>{money(pro * w)}</span>}>
                            <div className="pf-anillo" style={{ '--p': `${Math.max(0, Math.min(100, liq ? (pro / liq) * 100 : 0)) * w}%` }}>
                                <span><b>{pct(Math.max(0, pro), liq)}</b>de lo disponible</span>
                            </div>
                            <div className="pf-kpis">
                                <span><i>Disponible</i><b>{money(liq)}</b></span>
                                <span><i>Por gastar</i><b>−{money(gastos)}</b></span>
                            </div>
                        </Columna>
                        <Columna rotulo="Disponible" valor={money(liq * w)} accion={editar('saldos')}>
                            <ul className="pf-lista">
                                {cuentas.map((c) => (
                                    <li key={c.clave} style={{ '--c': c.color }}>
                                        <span className="pf-nom">{c.nombre}</span>
                                        <span className="pf-bar"><i style={{ width: `${(c.monto / maxCuenta) * 100 * w}%` }} /></span>
                                        <b>{money(c.monto)}</b>
                                        <small>{pct(c.monto, liq)}</small>
                                    </li>
                                ))}
                            </ul>
                        </Columna>
                        {/* «Por gastar» y «Ya gastado» (07/12/2026, Mario): resta solo lo que falta; lo que ya
                            salió (la nómina pagada, un pago ya hecho, lo gastado en anuncios) se ve aparte. */}
                        <Columna rotulo="Por gastar" valor={<span className="pf-gas">−{money(gastos * w)}</span>} accion={editar('gastos')}>
                            <ul className="pf-lista">
                                {res.filter((r) => r[1] > 0).map(([n, x, c, ps, meta]) => (
                                    <li key={n} style={{ '--c': c }}>
                                        <span className="pf-nom" title={n}>{n}</span>
                                        <span className="pf-bar">
                                            {ps.filter((q) => n === 'Payroll' || q[1] !== 'sp').map(([y, k, t], j) => <i key={j} className={k} title={t} style={{ width: `${mb ? (y / mb) * 100 * w : 0}%` }} />)}
                                        </span>
                                        <b>{money(x)}</b>
                                        <small>{n === 'Payroll' ? `${meta.personas} ${meta.personas === 1 ? 'persona' : 'personas'}`
                                            : meta.ya > 0 ? `falta de ${money(meta.total, 0)}` : pct(x, liq)}</small>
                                    </li>
                                ))}
                                {!res.some((r) => r[1] > 0) && <li className="pf-nada">Nada por gastar</li>}
                            </ul>
                            {res.some((r) => r[4].ya > 0) && (
                                <div className="pf-ya">
                                    <span className="pf-ya-t">Ya gastado <b>{money(sum(res, (r) => r[4].ya))}</b></span>
                                    <ul>
                                        {res.filter((r) => r[4].ya > 0).map(([n, , c, , meta]) => (
                                            <li key={n} style={{ '--c': c }}><span>{n}</span><b>{money(meta.ya)}</b></li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </Columna>
                    </div>
                    <div className="pf-reparto">
                        <div className="pf-rbar">
                            {reparto.map((x) => <i key={x.n} title={`${x.n} ${money(x.v)}`} style={{ width: `${(x.v / base) * 100 * w}%`, background: x.c }} />)}
                        </div>
                        <div className="pf-rley">
                            {reparto.map((x) => <span key={x.n} style={{ '--c': x.c }}>{x.n}<b>{pct(x.v, liq)}</b></span>)}
                        </div>
                    </div>
                </>
            )}
        </section>
    );
};

// Profit y, al lado, el Simulador (Mario, 04/12/2026): la pestaña queda guardada en el navegador.
const PESTANA_GUARDADA = 'finanzas.profit.pestana';
const PESTANAS = [
    { value: 'profit', label: 'Profit', icon: <Wallet /> },
    { value: 'simulador', label: 'Simulador', icon: <SlidersHorizontal /> },
];
const leerPestana = () => {
    try { return localStorage.getItem(PESTANA_GUARDADA) === 'simulador' ? 'simulador' : 'profit'; } catch { return 'profit'; }
};

const VistaProfit = ({ app, mes }) => {
    const [editando, setEditando] = useState(null);
    const [pestana, setPestana] = useState(leerPestana);
    const elegir = (p) => {
        setPestana(p);
        try { localStorage.setItem(PESTANA_GUARDADA, p); } catch { /* sin almacenamiento */ }
    };
    const cerrar = () => setEditando(null);
    const guardar = (aviso) => async (f) => { setEditando(null); await app.guardarFoto(f, aviso); };
    const cargando = app.foto === undefined || !app.personas;
    const datos = !cargando && profitDe({ personas: app.personas, foto: app.foto, presupuesto: app.anuncios?.budget || 0, gastadoAnuncios: app.anuncios?.spent });
    return (
        <>
            <Titulo num="03" texto="Profit" chip={(
                <>
                    <span className="vchip">{fechaFoto(app.foto?.taken_at)}</span>
                    <Segmented className="fz-tabs" label="Vistas de Profit" value={pestana} options={PESTANAS} onChange={elegir} />
                </>
            )} />
            {cargando ? <section className="card"><div className="vacio">Cargando…</div></section>
                : pestana === 'simulador' ? <Simulador app={app} mes={mes} /> : <Profit app={app} onEditar={setEditando} />}
            {editando === 'saldos' && <EditorSaldos foto={app.foto} onCerrar={cerrar} onGuardar={guardar('Saldos guardados')} />}
            {editando === 'gastos' && datos && (
                <EditorGastos gastos={gastosDe(app.foto, app.anuncios?.budget || 0, app.anuncios?.spent)} payroll={datos.res[0][1]} liq={datos.liq}
                    onCerrar={cerrar} onGuardar={guardar('Gastos guardados')} />
            )}
        </>
    );
};

export default VistaProfit;
