import { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button, Input, InputGroup, Segmented, Select } from '../../../../../components/standard';
import { numero } from './PanelAjustes';
import { Humo, Titulo } from './piezas';
import { Barra, Editar, Leyenda, coma } from './profitPiezas';
import { CATEGORIAS, aReales, categoriaDe, enOrden, pagadoEnMes, personalDe, plata } from './personalModelo';
import usePersonal, { mesDe } from './usePersonal';
import './personal.css';

/**
 * Finanzas › Personal (31/12/2026, Mario): el Profit, que se transfiere solo, más lo que ya está en reales; el
 * total en las dos monedas y, descontando los gastos por pagar, lo que se puede gastar. La cuenta está en
 * `personalModelo`. Solo la ve quien la tiene habilitada (`puede_ver_personal`).
 */
const MONEDAS = [{ value: 'BRL', label: 'R$' }, { value: 'USD', label: 'US$' }];
const OPCIONES_CATEGORIA = CATEGORIAS.map(([value, label]) => ({ value, label }));
const hoyIso = () => { const d = new Date(); return `${mesDe(d)}-${String(d.getDate()).padStart(2, '0')}`; };
const diaMes = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const nombreMes = (mes) => new Date(`${mes}-15T12:00:00`).toLocaleDateString('es-AR', { month: 'long' });
/** Con un − adelante es un descuento o un reintegro. */
const conSigno = (txt) => (/^\s*[-−]/.test(txt) ? -numero(txt.replace(/^\s*[-−]/, '')) : numero(txt));
const vacio = () => ({ concepto: '', monto: '', moneda: 'BRL', categoria: 'otros', fecha: hoyIso() });

/** Un monto en reales con su equivalente en dólares debajo. */
const Doble = ({ reales, tasa, principal = 'BRL' }) => {
    const enDolares = plata(reales / tasa, 'USD'), enReales = plata(reales, 'BRL');
    return <><b className={reales < 0 ? 'fzp-neg' : undefined}>{principal === 'BRL' ? enReales : enDolares}</b><small>{principal === 'BRL' ? enDolares : enReales}</small></>;
};

const Saldo = ({ valor, onGuardar, onCerrar }) => {
    const [txt, setTxt] = useState(coma(valor));
    const [ocupado, setOcupado] = useState(false);
    const guardar = async (e) => {
        e.preventDefault();
        setOcupado(true);
        if (await onGuardar(numero(txt))) onCerrar(); else setOcupado(false);
    };
    return (
        <form className="fzp-saldo" onSubmit={guardar} onKeyDown={(e) => { if (e.key === 'Escape') onCerrar(); }}>
            <InputGroup prefix="R$"><input autoFocus inputMode="decimal" value={txt} aria-label="Saldo en reales" onFocus={(e) => e.target.select()} onChange={(e) => setTxt(e.target.value)} /></InputGroup>
            <button type="submit" className="fzp-ic ok" aria-label="Guardar saldo" title="Guardar" disabled={ocupado}><Check /></button>
            <button type="button" className="fzp-ic" aria-label="Cancelar" title="Cancelar" onClick={onCerrar}><X /></button>
        </form>
    );
};

/** El alta y la edición de un gasto: una sola fila arriba de la lista. */
const Formulario = ({ inicial, onGuardar, onCancelar }) => {
    const [g, setG] = useState(inicial);
    const [ocupado, setOcupado] = useState(false);
    const poner = (campo) => (x) => setG((a) => ({ ...a, [campo]: x }));
    const listo = g.concepto.trim() && conSigno(g.monto) !== 0 && g.fecha;
    const enviar = async (e) => {
        e.preventDefault();
        if (!listo || ocupado) return;
        setOcupado(true);
        const ok = await onGuardar({ ...g, concepto: g.concepto.trim(), monto: conSigno(g.monto) });
        setOcupado(false);
        if (ok && !onCancelar) setG((a) => ({ ...vacio(), moneda: a.moneda, categoria: a.categoria, fecha: a.fecha }));
    };
    return (
        <form className="fzp-form" onSubmit={enviar}>
            <label className="fzp-c1"><span>Gasto</span><Input value={g.concepto} maxLength={80} autoComplete="off" onChange={(e) => poner('concepto')(e.target.value)} /></label>
            <label className="fzp-c2"><span>Monto</span><Input value={g.monto} title="Con − adelante es un descuento" autoComplete="off" onChange={(e) => poner('monto')(e.target.value)} /></label>
            <div className="fzp-c3"><span>Moneda</span><Segmented label="Moneda" value={g.moneda} options={MONEDAS} onChange={poner('moneda')} /></div>
            <div className="fzp-c4"><span>Categoría</span><Select label="Categoría" value={g.categoria} options={OPCIONES_CATEGORIA} onChange={poner('categoria')} /></div>
            <label className="fzp-c5"><span>Fecha</span><Input type="date" value={g.fecha} onChange={(e) => poner('fecha')(e.target.value)} /></label>
            <div className="fzp-c6">
                <Button type="submit" variant="primary" icon={onCancelar ? <Check /> : <Plus />} disabled={!listo || ocupado}>{onCancelar ? 'Guardar' : 'Agregar'}</Button>
                {onCancelar && <Button type="button" onClick={onCancelar}>Cancelar</Button>}
            </div>
        </form>
    );
};

const Gastos = ({ gastos, tasa, datos }) => {
    const [editando, setEditando] = useState(null);
    const [todos, setTodos] = useState(false);
    const [ocupado, setOcupado] = useState(null);
    const mes = mesDe(new Date());
    // Primero lo que falta pagar, del más viejo al más nuevo; después lo pagado este mes.
    const pendientes = gastos.filter((g) => !g.pagado_at).sort(enOrden);
    const pagados = gastos.filter((g) => g.pagado_at).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const delMes = pagados.filter((g) => g.fecha >= mes);
    const viejos = pagados.length - delMes.length;
    const filas = [...pendientes, ...(todos ? pagados : delMes)];
    const hacer = async (id, fn) => { setOcupado(id); await fn(); setOcupado(null); };
    const enEdicion = gastos.find((g) => g.id === editando);

    return (
        <section className="pfh-pn fzp-g">
            <h2>Gastos</h2>
            {enEdicion
                ? <Formulario key={enEdicion.id} inicial={{ concepto: enEdicion.concepto, monto: coma(enEdicion.monto), moneda: enEdicion.moneda, categoria: enEdicion.categoria, fecha: enEdicion.fecha }}
                    onCancelar={() => setEditando(null)}
                    onGuardar={async (g) => { const ok = await datos.cambiar(enEdicion.id, g, 'Gasto guardado'); if (ok) setEditando(null); return ok; }} />
                : <Formulario key="nuevo" inicial={vacio()} onGuardar={datos.agregar} />}
            {filas.length > 0 ? (
                <table className="fzp-t">
                    <thead><tr><th scope="col">Pagado</th><th scope="col">Gasto</th><th scope="col">Categoría</th><th scope="col">Fecha</th><th scope="col" className="fzp-pn">Monto</th><th scope="col" className="fzp-pn">En la otra moneda</th><th><span className="fzp-sr">Acciones</span></th></tr></thead>
                    <tbody>
                        {filas.map((g) => {
                            const [, cat, color] = categoriaDe(g.categoria);
                            const pagado = !!g.pagado_at;
                            const reales = aReales(g.monto, g.moneda, tasa);
                            return (
                                <tr key={g.id} className={`${pagado ? 'pagado' : ''}${g.id === editando ? ' editando' : ''}`}>
                                    <td className="fzp-pt"><button type="button" role="checkbox" aria-checked={pagado} aria-label={`${g.concepto} pagado`} className="fzp-ck" disabled={ocupado === g.id}
                                        onClick={() => hacer(g.id, () => datos.cambiar(g.id, { pagado: !pagado }))}><Check /></button></td>
                                    <td className="fzp-pc">{g.concepto}</td>
                                    <td className="fzp-pk"><i style={{ background: color }} aria-hidden="true" />{cat}</td>
                                    <td className="fzp-pf">{diaMes(g.fecha)}</td>
                                    <td className={`fzp-pn fzp-pm${g.monto < 0 ? ' fzp-desc' : ''}`}>{plata(g.monto, g.moneda)}</td>
                                    <td className="fzp-pn fzp-po">{g.moneda === 'BRL' ? plata(reales / tasa, 'USD') : plata(reales, 'BRL')}</td>
                                    <td className="fzp-pa">
                                        <button type="button" className="fzp-ic" aria-label={`Editar ${g.concepto}`} title="Editar" onClick={() => setEditando(g.id)}><Pencil /></button>
                                        <button type="button" className="fzp-ic" aria-label={`Borrar ${g.concepto}`} title="Borrar" disabled={ocupado === g.id} onClick={() => hacer(g.id, () => datos.borrar(g.id))}><Trash2 /></button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            ) : <p className="fzp-nada">Agregá tu primer gasto y mirá cuánto te queda.</p>}
            {viejos > 0 && <button type="button" className="salb" onClick={() => setTodos((t) => !t)}>{todos ? 'Ocultar meses anteriores' : `Ver meses anteriores (${viejos})`}</button>}
        </section>
    );
};

const VistaPersonal = () => {
    const datos = usePersonal();
    const { mia, profit, fallo } = datos;
    const [saldo, setSaldo] = useState(false);
    const [elegido, setElegido] = useState(null);
    const listo = mia && profit && mia.tasa;

    if (!listo) {
        const texto = fallo ? 'No se pudieron cargar tus finanzas.' : mia && !mia.tasa ? 'No se pudo leer la cotización del dólar.' : null;
        return (
            <>
                <Titulo num="04" texto="Personal" />
                <section className="card"><div className="vacio">{texto ? <>{texto} <button type="button" className="salb" onClick={datos.cargar}>Reintentar</button></> : 'Cargando…'}</div></section>
            </>
        );
    }

    const { tasa, gastos } = mia;
    const c = personalDe({ saldo: mia.saldo_brl, saldoAt: mia.saldo_at, gastos, tasa, profit: profit.pro, profitDesde: profit.desde });
    const neg = c.libre < 0;
    const escala = Math.max(c.total, c.porPagar, 1);
    const items = c.porCategoria;
    const elegir = (n) => setElegido((e) => (e === n ? null : n));
    const pagado = pagadoEnMes(gastos, mesDe(new Date()), tasa);

    return (
        <>
            <Titulo num="04" texto="Personal" chip={<span className="vchip" title={mia.tasa_vieja ? 'La cotización no respondió: es la última guardada' : 'Cotización de ahora'}>US$ 1 = {plata(tasa, 'BRL')}{mia.tasa_vieja ? ` (${diaMes(mia.tasa_at)})` : ''}</span>} />
            <div className="pfh fzp">
                <div className="pfh-col">
                    <section className="pfh-pn pfh-eq aura">
                        <Humo tam="mid" />
                        <div className="pfh-k">
                            <div className="pfh-kh"><span className="eb">Profit de {nombreMes(profit.mes)}</span></div>
                            <Doble reales={c.dolares * tasa} tasa={tasa} principal="USD" />
                        </div>
                        <span className="pfh-op" aria-hidden="true">+</span>
                        <div className="pfh-k">
                            <div className="pfh-kh"><span className="eb">En reales</span>{!saldo && <Editar que="el saldo en reales" onEditar={() => setSaldo(true)} />}</div>
                            {saldo ? <Saldo valor={c.reales} onGuardar={datos.guardarSaldo} onCerrar={() => setSaldo(false)} /> : <Doble reales={c.reales} tasa={tasa} />}
                        </div>
                        <span className="pfh-op" aria-hidden="true">=</span>
                        <div className="pfh-k fzp-tot">
                            <div className="pfh-kh"><span className="eb">Tenés en total</span></div>
                            <Doble reales={c.total} tasa={tasa} />
                        </div>
                    </section>
                    <section className="pfh-pn fzp-b">
                        <Barra items={items} escala={escala} w={1} elegido={elegido} onElegir={elegir} fmt={(v) => plata(v, 'BRL', 0)}
                            hueco={c.libre > 0 ? { clase: 'excedente', v: c.libre, t: `Podés gastar ${plata(c.libre)}` } : null} />
                        <Leyenda items={items} total={c.total} elegido={elegido} onElegir={elegir} fmt={(v) => plata(v)}>
                            {!neg && c.total > 0 && <span className="pfh-ch-fin pos">Podés gastar {Math.round((c.libre / c.total) * 100)} %</span>}
                        </Leyenda>
                    </section>
                </div>
                <div className="pfh-col">
                    <section className="pfh-pn fzp-libre">
                        <div className={`pfh-res ${neg ? 'neg' : 'pos'}`}>
                            <div><span className="eb">{neg ? 'Te falta' : 'Podés gastar'}</span><b>{plata(Math.abs(c.libre))}</b><small>{plata(Math.abs(c.libre) / tasa, 'USD')}</small></div>
                        </div>
                        <dl>
                            <div><dt>Por pagar</dt><dd>{plata(c.porPagar)}</dd></div>
                            <div><dt>Pagado en {nombreMes(mesDe(new Date()))}</dt><dd>{plata(pagado)}</dd></div>
                        </dl>
                    </section>
                </div>
            </div>
            <Gastos gastos={gastos} tasa={tasa} datos={datos} />
        </>
    );
};

export default VistaPersonal;
