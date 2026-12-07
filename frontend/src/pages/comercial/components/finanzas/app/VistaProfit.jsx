import { useEffect, useState } from 'react';
import { Landmark, Pencil, Plus, Receipt, RotateCcw, SlidersHorizontal, Wallet, X } from 'lucide-react';
import { Button, IconButton, Input, InputGroup, Modal, ModalHeader, Segmented } from '../../../../../components/standard';
import { numero } from './PanelAjustes';
import { cuentasDe, gastosDe, money, profitDe, r2, sum } from './modelo';
import { Humo, Titulo, tween, wait } from './piezas';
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
        <Ventana id="pfe-gastos" icono={<Receipt />} titulo="Comprometido del mes" subtitulo="Lo que hay que guardar o pagar. Resta lo que falta; lo gastado pasa a Ejecutado."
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

/**
 * Profit híbrido (07/12/2026, Mario): la cuenta arriba (Disponible − Comprometido = Profit, con la
 * cobertura), debajo las dos barras a la misma escala (el déficit rayado en la de Disponible, el
 * excedente en la de Comprometido) y a la derecha lo Ejecutado y el presupuesto de publicidad.
 * Comprometido es lo que falta de cada gasto; Ejecutado, lo que ya salió y no resta.
 */
const esAnuncios = (n) => /anunc|public/i.test(n);
const colorDe = (nombre, cuentas, propio) => {
    if (esAnuncios(nombre)) return 'var(--pub)';
    if (/payroll|n[oó]mina/i.test(nombre)) return 'var(--blue)';
    if (/software/i.test(nombre)) return 'var(--sec)';
    if (/mario/i.test(nombre)) return 'var(--ok)';
    const c = cuentas.find((x) => new RegExp(`\\b${x.nombre}\\b`, 'i').test(nombre));
    return c ? c.color : propio;
};
const money0 = (n) => money(n, 0);
const ETIQUETA = 0.09; // un tramo más angosto que esto no lleva texto: va en la línea de abajo

const Editar = ({ que, onEditar }) => (
    <button type="button" className="pfh-ed" aria-label={`Editar ${que}`} title={`Editar ${que}`} onClick={onEditar}><Pencil /></button>
);

const Barra = ({ items, escala, hueco, w }) => (
    <div className="pfh-bar">
        {items.filter((x) => x.v > 0).map((x, i) => (
            <div key={x.n} className="pfh-sg" title={`${x.n} ${money(x.v)}`}
                style={{ width: `${(x.v / escala) * 100 * w}%`, '--c': x.c, '--d': `${i * 60}ms` }}>
                {x.v / escala > ETIQUETA && <><small>{x.n}</small><strong>{money0(x.v)}</strong></>}
            </div>
        ))}
        {hueco && <div className={`pfh-sg ${hueco.clase}`} title={hueco.t} style={{ width: `${(hueco.v / escala) * 100 * w}%` }} />}
    </div>
);

const Profit = ({ app, onEditar, vuelta }) => {
    const [w, setW] = useState(0);
    const presupuesto = app.anuncios?.budget || 0;
    const gastadoAnuncios = app.anuncios?.spent;
    useEffect(() => {
        let vivo = true;
        (async () => { setW(0); await wait(200); if (vivo) await tween(1400, (x) => vivo && setW(x)); })();
        return () => { vivo = false; };
    }, [vuelta]);

    if (!app.foto) {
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
    const disp = cuentas.map((c) => ({ n: c.nombre, v: c.monto, c: c.color }));
    const comp = res.filter((r) => r[1] > 0).map((r) => ({ n: r[0], v: r[1], c: colorDe(r[0], cuentas, r[2]) }));
    const ejec = res.filter((r) => r[4].ya > 0).map((r) => ({ n: r[0], v: r[4].ya, c: colorDe(r[0], cuentas, r[2]) }));
    const totEjec = sum(ejec, (x) => x.v);
    const ads = res.find((r) => esAnuncios(r[0]));
    const neg = pro < 0;
    const escala = Math.max(liq, gastos) || 1;
    const cobertura = gastos ? (liq / gastos) * 100 : 100;
    const chicos = (l) => l.filter((x) => x.v > 0 && x.v / escala <= ETIQUETA);
    const ceros = disp.filter((x) => !x.v);
    const editar = (que, clave) => app.editable && <Editar que={que} onEditar={() => onEditar(clave)} />;

    return (
        <div className="pfh">
            <div className="pfh-col">
                <section className="pfh-pn pfh-eq aura">
                    <Humo tam="mid" />
                    <div className="pfh-k">
                        <div className="pfh-kh"><span className="eb">Disponible</span>{editar('disponible', 'saldos')}</div>
                        <b>{money(liq * w)}</b>
                    </div>
                    <span className="pfh-op" aria-hidden="true">−</span>
                    <div className="pfh-k gold">
                        <div className="pfh-kh"><span className="eb">Comprometido</span>{editar('comprometido', 'gastos')}</div>
                        <b>{money(gastos * w)}</b>
                    </div>
                    <span className="pfh-op" aria-hidden="true">=</span>
                    <div className={`pfh-res ${neg ? 'neg' : 'pos'}`}>
                        <div><span className="eb">Profit</span><b>{money(pro * w)}</b></div>
                        <div className="pfh-cov"><b>{`${(Math.min(cobertura, 999) * w).toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`}</b><span>cobertura</span></div>
                    </div>
                </section>

                <section className="pfh-pn pfh-bars">
                    <div className="pfh-bh"><span className="eb">Disponible vs. comprometido</span><span>Escala {money0(escala)}</span></div>
                    <div className="pfh-fila">
                        <span className="pfh-rl">Disponible</span>
                        <Barra items={disp} escala={escala} w={w} hueco={neg ? { clase: 'deficit', v: -pro, t: `Déficit ${money(-pro)}` } : null} />
                        <div className="pfh-meta">
                            <span>{[...ceros, ...chicos(disp)].map((x) => `${x.n} ${money(x.v)}`).join(' · ')}</span>
                            {neg && <span className="neg">Déficit {money(-pro)}</span>}
                        </div>
                    </div>
                    <div className="pfh-fila">
                        <span className="pfh-rl">Comprometido</span>
                        <Barra items={comp} escala={escala} w={w} hueco={!neg && pro > 0 ? { clase: 'excedente', v: pro, t: `Excedente ${money(pro)}` } : null} />
                        <div className="pfh-meta">
                            {!neg && pro > 0 ? <span className="pos">Excedente {money(pro)}</span> : <span />}
                            <span>{chicos(comp).map((x) => `${x.n} ${money0(x.v)}`).join(' · ')}</span>
                        </div>
                    </div>
                </section>
            </div>

            <div className="pfh-col">
                <section className="pfh-pn pfh-ej">
                    <div><span className="eb">Ejecutado</span><b className="pfh-tot">{money(totEjec * w)}</b></div>
                    <div className="pfh-stack">
                        {ejec.map((x) => <i key={x.n} title={`${x.n} ${money(x.v)}`} style={{ width: `${totEjec ? (x.v / totEjec) * 100 * w : 0}%`, '--c': x.c }} />)}
                    </div>
                    <ul className="pfh-li">
                        {ejec.map((x) => (
                            <li key={x.n} style={{ '--c': x.c }}>
                                <span>{x.n}</span><b>{money(x.v)}</b><em>{totEjec ? Math.round((x.v / totEjec) * 100) : 0}%</em>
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
    const [vuelta, setVuelta] = useState(0);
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
                    {pestana === 'profit' && app.foto && (
                        <button type="button" className="pfh-re" aria-label="Ver la animación de nuevo" title="Ver de nuevo"
                            onClick={() => setVuelta((v) => v + 1)}><RotateCcw /></button>
                    )}
                    <Segmented className="fz-tabs" label="Vistas de Profit" value={pestana} options={PESTANAS} onChange={elegir} />
                </>
            )} />
            {cargando ? <section className="card"><div className="vacio">Cargando…</div></section>
                : pestana === 'simulador' ? <Simulador app={app} mes={mes} /> : <Profit app={app} onEditar={setEditando} vuelta={vuelta} />}
            {editando === 'saldos' && <EditorSaldos foto={app.foto} onCerrar={cerrar} onGuardar={guardar('Saldos guardados')} />}
            {editando === 'gastos' && datos && (
                <EditorGastos gastos={gastosDe(app.foto, app.anuncios?.budget || 0, app.anuncios?.spent)} payroll={datos.res[0][1]} liq={datos.liq}
                    onCerrar={cerrar} onGuardar={guardar('Gastos guardados')} />
            )}
        </>
    );
};

export default VistaProfit;
