import React, { useCallback, useEffect, useState } from 'react';
import { Check, Lock, Pencil, Plus, RotateCcw, X } from 'lucide-react';
import toast from 'react-hot-toast';
import InlineConfirm from '../../../../components/ui/InlineConfirm';
import { EsqueletoFilas, EsqueletoTablero, PanelCab, Tip } from '../Shared';
import { CampoMonto, Cifron, HUMOS, conSigno, dinero, mesesDelRango, nombreDelMes, textoPeriodo, tonoDe } from './comun';
import { esFresco, guardarCache, leerCache } from '../../../../services/cacheDeVistas';
import * as apiFz from './finanzasApi';
import Procedencia from './Procedencia';
import { useMontosOcultos } from './app/montos';
import Diferencias from './Diferencias';
import Cobros from './Cobros';

/**
 * Sección Finanzas del dashboard comercial (desde el 08/10/2026; antes /admin/finance).
 *
 * Las cinco vistas son las mismas de siempre y van en la barra de pestañas de arriba, como las de
 * Analizar: Resumen, Medios de pago, Anuncios, Nómina y Software. Cada vista pide lo suyo al abrirse.
 * Desde el 09/10/2026 hay una sexta, Diferencias: los CSV de Stripe y Hotmart contra lo reportado
 * (`Diferencias.jsx`). Desde el 04/11/2026, Cobros: cada cobro con su bruto y su neto (`Cobros.jsx`).
 *
 * El período lo elige la píldora de la derecha (`MenuPeriodoFinanzas`) y queda guardado en el
 * navegador: un mes o, desde el 08/10/2026, un rango personalizado. Cada vista recibe `periodo` =
 * {desde, hasta, mes}; `mes` existe solo si el período es justo un mes calendario. Lo fechado
 * (ingresos, software) va por las fechas exactas. Los libros mensuales (nómina, saldos, anuncios,
 * ahorros) se editan solo con `mes`: en un rango se ven sumados (el mes cortado, proporcional a sus
 * días) y en solo lectura, con la nota `SoloPorMes`.
 */
export const TABS_FINANZAS = [
    { key: 'resumen', label: 'Resumen' },
    { key: 'medios', label: 'Medios de pago' },
    { key: 'anuncios', label: 'Anuncios' },
    { key: 'nomina', label: 'Nómina' },
    { key: 'software', label: 'Software' },
    { key: 'diferencias', label: 'Diferencias' },
    { key: 'cobros', label: 'Cobros' },
];

const v = (tono) => `var(--${tono})`;
const PASARELAS = ['Mercury', 'AirTM'];

/**
 * Pide al montar y cada vez que cambia `clave`; `recargar` vuelve a pedir sin parpadeo.
 * Lo pedido se recuerda por `vista` + `clave` (cacheDeVistas): volver a una pestaña de Finanzas no
 * lo vuelve a pedir, y lo que ya es viejo se muestra y se actualiza en silencio.
 */
const useDatos = (pedir, clave, vista) => {
    const claveCache = `finanzas:${vista}:${clave}`;
    const [datos, ponerDatos] = useState(() => leerCache(claveCache)?.datos ?? null);
    const setDatos = useCallback((cambio) => ponerDatos((prev) => {
        const nuevo = typeof cambio === 'function' ? cambio(prev) : cambio;
        if (nuevo != null) guardarCache(claveCache, nuevo);
        return nuevo;
    }), [claveCache]);
    const recargar = useCallback(() => pedir().then(setDatos)
        .catch(() => toast.error('No se pudieron cargar los datos de Finanzas')), [pedir, setDatos]);
    useEffect(() => {
        const guardado = leerCache(claveCache);
        ponerDatos(guardado ? guardado.datos : null);
        if (!esFresco(guardado)) recargar();
    }, [claveCache]); // eslint-disable-line react-hooks/exhaustive-deps
    return [datos, recargar, setDatos];
};

const claveDe = (periodo) => `${periodo.desde}|${periodo.hasta}`;

/** Lo que dicen los libros mensuales en un período que no es un mes: se ven sumados y no se editan. */
const SoloPorMes = () => (
    <span className="fz-nota"><Lock aria-hidden="true" />Se edita por mes: elegí un mes en el período</span>
);

// Lo mismo que corta el backend: cada mes de un rango pide su nómina con las comisiones.
const MAX_MESES = 24;

// ------------------------------------------------------------------------------------------------
// Resumen

/**
 * Lo que entró por transferencia en el período, según a quién del equipo se le hizo (pedido de
 * Kerwin, 09/10/2026): es parte del ingreso de arriba, pero la plata está en la cuenta de esa
 * persona y no en una de la empresa. Una fila por destino con plata, y las que todavía no se
 * marcaron. Sin ninguna transferencia en el período, nada.
 */
export const TransferenciasPorDestino = ({ transferencias }) => {
    if (!transferencias?.ventas) return null;
    const filas = [
        ...(transferencias.destinos || []).filter(d => d.ventas > 0).map(d => ({
            ...d, sub: d.descuenta ? 'Se le descuenta de su pago' : 'No se descuenta a nadie',
        })),
        ...(transferencias.sin_marcar?.ventas
            ? [{ clave: 'sin_marcar', label: 'Sin marcar', sub: 'Marcalas en la ficha › Pagos', ...transferencias.sin_marcar }]
            : []),
    ];
    return (
        <>
            <p className="fz-grupo" style={{ '--c': v('warning') }}>
                <i />Transferencias · en la cuenta de
                <Tip titulo="Transferencias"
                    texto="Lo que entró por transferencia en el período, según a quién del equipo se le hizo. Es parte del ingreso, pero la plata está en la cuenta de esa persona. A Pedro y a Jean Carlo se les descuenta de lo que se les paga (Nómina y Payroll); «Otro» solo se anota acá. Las sin marcar se marcan en la ficha del cliente, sección Pagos." />
            </p>
            {filas.map(d => (
                <div key={d.clave} className="fz-fila">
                    <span className="fz-nom"><b>{d.label}</b><small>{d.sub}</small></span>
                    <span className="tdatos-p">{d.ventas}</span>
                    <span className="fz-n fz-der" style={{ color: d.clave === 'sin_marcar' ? v('warning') : undefined }}>
                        {dinero(d.total)}
                    </span>
                </div>
            ))}
        </>
    );
};

const Resumen = ({ periodo }) => {
    // `periodo.desde`/`periodo.hasta` son el período exacto (YYYY-MM-DD): lo que necesita un bloque
    // fechado del resumen. `mes`, solo si es justo un mes: lo único editable acá (los ahorros).
    const { mes } = periodo;
    const pedir = useCallback(async () => {
        const [resumen, ahorros] = await Promise.all([apiFz.getResumen(periodo), apiFz.getAhorros(periodo)]);
        return { ...resumen, ahorros: ahorros.savings };
    }, [periodo]);
    const [datos, recargar] = useDatos(pedir, claveDe(periodo), 'resumen');

    if (!datos) return <EsqueletoTablero rotulo="Cargando el resumen…" />;
    const { kpis, expenses_breakdown: gastos, income_breakdown: ingresos } = datos;

    const guardarAhorros = async (n) => {
        try {
            await apiFz.guardarAhorros(mes, n);
            await recargar();
            toast.success('Ahorros guardados');
        } catch {
            toast.error('No se pudieron guardar los ahorros');
        }
    };

    const rubros = [
        { key: 'sueldos', label: 'Equipo (nómina)', tono: 'error', ayuda: 'Sueldos fijos, comisiones y bonos del equipo. Si el período corta un mes, la parte proporcional a sus días.' },
        { key: 'anuncios', label: 'Inversión en anuncios', tono: 'brand-secondary', ayuda: 'El presupuesto de anuncios cargado para cada mes del período (proporcional a los días si el período corta un mes).' },
        { key: 'software', label: 'Software', tono: 'warning', ayuda: 'Suscripciones y herramientas con fecha en el período.' },
    ];
    const totalGastos = kpis.total_expenses || 0;

    return (
        <>
            <div className="fz-grid fz-grid--4">
                <Cifron rotulo="Ingresos" valor={dinero(kpis.total_income)} tono="success" humo={HUMOS.ingreso}
                    sub="Cash collect neto de ventas completadas"
                    ayuda="Monto neto de las ventas completadas y confirmadas con fecha en el período, ya sin la comisión de la pasarela (4,4% Stripe, 8,2% Hotmart)." />
                <Cifron rotulo="Gastos" valor={dinero(totalGastos)} tono="error" humo={HUMOS.gasto}
                    sub="Nómina, anuncios y software"
                    ayuda="La suma de la nómina del equipo, el presupuesto de anuncios y el software del período. Si el período corta un mes, la nómina y los anuncios de ese mes cuentan proporcionales a sus días." />
                <Cifron rotulo="Profit" valor={dinero(kpis.profit)} tono={tonoDe(kpis.profit)} humo={HUMOS.marca}
                    sub="Ingresos menos gastos" ayuda="Ingresos del período menos sus gastos." />
                <Cifron rotulo="Balance neto" valor={dinero(kpis.balance_neto)} tono={tonoDe(kpis.balance_neto)}
                    humo={HUMOS.info} sub="Profit más los ahorros"
                    ayuda="(Ingresos − Gastos) + los ahorros cargados a mano, que cuentan por mes entero (ver Ahorros abajo)." />
            </div>

            <div className="fz-grid fz-grid--2">
                <section className="panel">
                    <PanelCab titulo="Distribución de gastos"
                        tip="Los egresos del período en sus tres rubros, con lo que pesa cada uno sobre el total." />
                    <div className="fz-tabla" style={{ '--cols': 'minmax(0,1fr) 120px 56px' }}>
                        <div className="fz-cab"><span>Rubro</span><span className="fz-der">Monto</span><span className="fz-der">%</span></div>
                        {rubros.map(r => (
                            <div key={r.key} className="fz-fila">
                                <span className="fila" style={{ gap: 9 }}>
                                    <span className="cab-punto" style={{ background: v(r.tono) }} />
                                    <span className="trunc">{r.label}</span>
                                    <Tip texto={r.ayuda} titulo={r.label} />
                                </span>
                                <span className="fz-n fz-der">{dinero(gastos[r.key])}</span>
                                <span className="tdatos-p">
                                    {totalGastos ? `${Math.round((gastos[r.key] / totalGastos) * 100)}%` : '—'}
                                </span>
                            </div>
                        ))}
                        <div className="fz-fila fz-total">
                            <span className="fz-rot">Total</span>
                            <span className="fz-n fz-der">{dinero(totalGastos)}</span>
                            <span />
                        </div>
                    </div>
                </section>

                <section className="panel">
                    <PanelCab titulo="Ingresos por medio de pago"
                        tip="Lo recaudado en el período por cada pasarela, neto de su comisión." />
                    <div className="fz-tabla" style={{ '--cols': 'minmax(0,1fr) 80px 120px' }}>
                        <div className="fz-cab"><span>Medio</span><span className="fz-der">Ventas</span><span className="fz-der">Neto</span></div>
                        {ingresos.map(i => (
                            <div key={i.metodo_pago} className="fz-fila">
                                <span className="trunc" style={{ fontWeight: 700 }}>{i.metodo_pago}</span>
                                <span className="tdatos-p">{i.count}</span>
                                <span className="fz-n fz-der" style={{ color: v('success') }}>{dinero(i.total)}</span>
                            </div>
                        ))}
                        {ingresos.length === 0 && <p className="fz-vacio">No hubo ingresos en este período.</p>}
                        <TransferenciasPorDestino transferencias={datos.transferencias} />
                    </div>
                </section>
            </div>

            <Procedencia desde={periodo.desde} hasta={periodo.hasta} />

            <section className="panel">
                <PanelCab titulo="Balance del período"
                    tip="Ingresos menos gastos, más los ahorros que se cargan a mano: el resultado del período." />
                <div className="fz-grid fz-grid--4">
                    <div className="mini fz-dato">
                        <p className="t-rotulo">Ingresos (A)</p>
                        <b style={{ color: v('success') }}>{dinero(kpis.total_income)}</b>
                    </div>
                    <div className="mini fz-dato">
                        <p className="t-rotulo">Gastos (B)</p>
                        <b style={{ color: v('error') }}>{dinero(-totalGastos)}</b>
                    </div>
                    <div className="mini fz-dato">
                        <p className="t-rotulo">
                            Ahorros (C) · a mano{' '}
                            <Tip titulo="Ahorros"
                                texto="Se cargan a mano, un monto por mes. En un período de varios meses cuentan los meses enteros: el mes que el período corta no suma sus ahorros, porque se cargan al cierre y no se reparten por día como un sueldo." />
                        </p>
                        {mes ? <CampoMonto valor={datos.ahorros} onGuardar={guardarAhorros} etiqueta="Ahorros del mes" />
                            : <><b>{dinero(datos.ahorros)}</b><SoloPorMes /></>}
                    </div>
                    <div className="mini fz-dato">
                        <p className="t-rotulo">Balance neto (A − B + C)</p>
                        <b style={{ color: v(tonoDe(kpis.balance_neto)) }}>{dinero(kpis.balance_neto)}</b>
                    </div>
                </div>
            </section>
        </>
    );
};

// ------------------------------------------------------------------------------------------------
// Medios de pago

const MediosDePago = ({ periodo }) => {
    const pedir = useCallback(() => apiFz.getSaldos(periodo), [periodo]);
    const [datos, recargar] = useDatos(pedir, claveDe(periodo), 'medios');

    const guardar = async (metodo, n) => {
        try {
            await apiFz.guardarSaldo(periodo.mes, metodo, 'actual_amount', n);
            await recargar();
        } catch {
            toast.error('No se pudo guardar el saldo');
        }
    };

    if (!datos) return <section className="panel"><EsqueletoFilas rotulo="Cargando los saldos…" lineas={3} /></section>;
    const filas = datos.balances;
    const totalActual = filas.reduce((s, b) => s + b.actual_amount, 0);
    const totalPorPagar = filas.reduce((s, b) => s + b.expected_amount, 0);
    const cols = { '--cols': 'minmax(120px,1fr) 160px 150px 150px', '--min': '600px' };

    return (
        <section className="panel">
            <PanelCab titulo="Saldos en medios de pago"
                tip="Lo que hay en cada pasarela contra lo que hay que pagarle al equipo por ella. El saldo se carga a mano, por mes; lo que hay que pagar sale de la nómina. En un período de varios meses se suman, y el mes que el período corta cuenta proporcional a sus días.">
                {!periodo.mes && <SoloPorMes />}
            </PanelCab>
            <div className="fz-scroll">
                <div className="fz-tabla" style={cols}>
                    <div className="fz-cab">
                        <span>Pasarela</span>
                        <span className="fz-der">Saldo actual <Tip texto="Lo que hay en la cuenta. Se carga a mano, mes por mes." titulo="Saldo actual" /></span>
                        <span className="fz-der">Por pagar <Tip texto="Sueldos, comisiones y bonos del período de quienes cobran por esta pasarela, menos lo que ya recibieron en su cuenta por transferencia de un cliente." titulo="Por pagar" /></span>
                        <span className="fz-der">Diferencia</span>
                    </div>
                    {filas.map(b => {
                        const diferencia = b.actual_amount - b.expected_amount;
                        return (
                            <div key={b.payment_method} className="fz-fila">
                                <span style={{ fontWeight: 800 }}>{b.payment_method}</span>
                                {periodo.mes ? (
                                    <CampoMonto valor={b.actual_amount} etiqueta={`Saldo actual de ${b.payment_method}`}
                                        onGuardar={(n) => guardar(b.payment_method, n)} />
                                ) : <span className="fz-n fz-der">{dinero(b.actual_amount)}</span>}
                                <span className="fz-n fz-der" style={{ color: v('warning') }}>{dinero(b.expected_amount)}</span>
                                <span className="fz-n fz-der" style={{ color: v(tonoDe(diferencia)) }}>{conSigno(diferencia)}</span>
                            </div>
                        );
                    })}
                    <div className="fz-fila fz-total">
                        <span className="fz-rot">Total</span>
                        <span className="fz-n fz-der">{dinero(totalActual)}</span>
                        <span className="fz-n fz-der" style={{ color: v('warning') }}>{dinero(totalPorPagar)}</span>
                        <span className="fz-n fz-der" style={{ color: v(tonoDe(totalActual - totalPorPagar)) }}>
                            {conSigno(totalActual - totalPorPagar)}
                        </span>
                    </div>
                </div>
            </div>
        </section>
    );
};

// ------------------------------------------------------------------------------------------------
// Anuncios

const Anuncios = ({ periodo }) => {
    const pedir = useCallback(() => apiFz.getAnuncios(periodo), [periodo]);
    const [datos, , setDatos] = useDatos(pedir, claveDe(periodo), 'anuncios');

    const guardar = async (n) => {
        try {
            setDatos(await apiFz.guardarAnuncios(periodo.mes, n));
            toast.success('Presupuesto de anuncios guardado');
        } catch {
            toast.error('No se pudo guardar el presupuesto');
        }
    };

    if (!datos) return <EsqueletoTablero rotulo="Cargando los anuncios…" />;
    const diferencia = (datos.budget || 0) - (datos.spent || 0);

    return (
        <div className="fz-grid fz-grid--3">
            <Cifron rotulo="Presupuesto (A)" valor={dinero(datos.budget)} humo={HUMOS.marca}
                ayuda="Lo que se planea invertir en anuncios: uno por mes, y el mes que el período corta cuenta proporcional a sus días. Es el monto que entra en los gastos del resumen.">
                {periodo.mes ? <CampoMonto valor={datos.budget} onGuardar={guardar} etiqueta="Presupuesto de anuncios" />
                    : <SoloPorMes />}
            </Cifron>
            <Cifron rotulo="Gastado (B)" valor={dinero(datos.spent)} tono="warning" humo={HUMOS.gasto}
                sub="Sale del registro de inversión de Marketing"
                ayuda="La inversión real según los períodos de gasto cargados en Anuncios que tocan el período." />
            <Cifron rotulo="Diferencia (A − B)" valor={conSigno(diferencia)} tono={tonoDe(diferencia)}
                humo={HUMOS.info} sub={diferencia >= 0 ? 'Queda presupuesto' : 'Se pasó del presupuesto'}
                ayuda="Presupuesto menos lo gastado: positivo si sobra, negativo si se gastó de más." />
        </div>
    );
};

// ------------------------------------------------------------------------------------------------
// Nómina

const INTEGRANTE_VACIO = { name: '', role: '', salary_type: 'fijo', base_salary: '', payment_method: 'Mercury' };

const ModalIntegrante = ({ integrante, onGuardar, onCerrar }) => {
    const [form, setForm] = useState(integrante
        ? { name: integrante.name, role: integrante.role, salary_type: integrante.salary_type,
            base_salary: integrante.base_salary, payment_method: integrante.payment_method || 'Mercury' }
        : INTEGRANTE_VACIO);
    const [guardando, setGuardando] = useState(false);
    const cambiar = (campo) => (e) => setForm(f => ({ ...f, [campo]: e.target.value }));

    const enviar = async (e) => {
        e.preventDefault();
        setGuardando(true);
        try {
            await onGuardar({ ...form, base_salary: parseFloat(form.base_salary) || 0 });
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="scrim" onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
            <form className="modal" role="dialog" aria-modal="true" style={{ width: 'min(520px, 100%)' }}
                aria-label={integrante ? 'Editar integrante' : 'Nuevo integrante'} onSubmit={enviar}>
                <div className="modal-cab" style={{ alignItems: 'center' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <p className="t-eyebrow">Configuración salarial</p>
                        <h2 className="t-h3">{integrante ? `Editar a ${integrante.name}` : 'Nuevo integrante'}</h2>
                    </div>
                    <button type="button" className="ibtn" onClick={onCerrar} aria-label="Cerrar"><X /></button>
                </div>
                <div style={{ display: 'grid', gap: 'var(--s4)' }}>
                    <label className="campo">
                        <span className="t-rotulo">Nombre</span>
                        <input required value={form.name} onChange={cambiar('name')} placeholder="Ej: Juan Pérez" />
                    </label>
                    <div className="fz-grid fz-grid--2">
                        <label className="campo">
                            <span className="t-rotulo">Rol</span>
                            <input required value={form.role} onChange={cambiar('role')} placeholder="Ej: Setter, Closer" />
                        </label>
                        <label className="campo">
                            <span className="t-rotulo">Tipo de sueldo</span>
                            <select className="fz-select" value={form.salary_type} onChange={cambiar('salary_type')}>
                                <option value="fijo">Fijo</option>
                                <option value="variable">Variable (comisión)</option>
                            </select>
                        </label>
                    </div>
                    <div className="fz-grid fz-grid--2">
                        <label className="campo">
                            <span className="t-rotulo">Sueldo base ($)</span>
                            <input type="number" step="0.01" value={form.base_salary} onChange={cambiar('base_salary')} placeholder="0.00" />
                        </label>
                        <label className="campo">
                            <span className="t-rotulo">Medio de pago</span>
                            <select className="fz-select" value={form.payment_method} onChange={cambiar('payment_method')}>
                                {PASARELAS.map(p => <option key={p} value={p}>{p}</option>)}
                            </select>
                        </label>
                    </div>
                </div>
                <div className="fila" style={{ justifyContent: 'flex-end', marginTop: 'var(--s6)' }}>
                    <button type="button" className="btn btn--linea btn--sm" onClick={onCerrar}>Cancelar</button>
                    <button type="submit" className="btn btn--cta btn--sm" disabled={guardando}>
                        {guardando ? 'Guardando…' : integrante ? 'Guardar cambios' : 'Crear integrante'}
                    </button>
                </div>
            </form>
        </div>
    );
};

// La comisión es más ancha que los otros montos: a su lado va la marca «manual» cuando la hay.
const COLS_NOMINA = { '--cols': 'minmax(150px,1.3fr) 130px 200px 130px 116px 120px 120px 64px 82px', '--min': '1190px' };

/**
 * La marca de una comisión cargada a mano (08/10/2026): la calculada ya no la pisa hasta que se
 * vuelve a ella con un clic. En el `title` va la calculada, para ver qué se recupera. Sin el campo
 * (un backend que todavía no lo manda) no hay marca.
 */
const MarcaManual = ({ fila, onVolver }) => {
    const calculada = fila.commissions_auto == null ? null : dinero(fila.commissions_auto);
    return (
        <button type="button" className="fz-manual" onClick={onVolver}
            title={calculada ? `Cargada a mano. La calculada es ${calculada}: tocá para volver a ella.`
                : 'Cargada a mano: tocá para volver a la calculada.'}
            aria-label={`Volver a la comisión calculada de ${fila.member_name}${calculada ? ` (${calculada})` : ''}`}>
            <small>manual</small>
            <RotateCcw aria-hidden="true" />
        </button>
    );
};

/**
 * La columna «Descuentos» (09/10/2026): lo que el integrante recibió de un cliente por
 * transferencia en el período (Pedro, Jean Carlo), en rojo y negativo, ANTES del Total, que es lo
 * que se le paga: sueldo + comisión + bonos − descuentos (pedido de Kerwin, en lugar del renglón
 * «Transferencias recibidas de clientes … · a pagar …» que iba debajo de la fila). Lo que cuesta,
 * sin descontar, es lo que suma Gastos en el Resumen.
 */
export const CeldaDescuento = ({ monto }) => (monto > 0.004
    ? <span className="fz-n fz-der" style={{ color: v('error') }} title="Recibido por transferencia de un cliente">{dinero(-monto)}</span>
    : <span className="fz-n fz-der mut40">—</span>);

const AYUDA_DESCUENTOS = 'Lo que recibió en su cuenta por transferencia de un cliente en el período (se marca en la ficha del cliente, sección Pagos). Ya lo tiene: se le descuenta del Total, que es lo que se le paga.';
const AYUDA_TOTAL = 'Lo que se le paga: sueldo base + comisión + bonos − descuentos. Negativo: tiene que devolver la diferencia.';

const FilaNomina = ({ fila, integrante, onCambiar, onEditar, onEliminar }) => {
    // Un medio que no es una pasarela ('Stripe' de los integrantes viejos) se paga por Mercury:
    // es lo que suma «Medios de pago» (ver `manage_balances`), así que es lo que se muestra.
    const medio = PASARELAS.includes(fila.payment_method) ? fila.payment_method : 'Mercury';
    return (
        <div className="fz-fila" style={fila.is_paid ? { opacity: 0.7 } : undefined}>
            <span className="fz-nom">
                <b>{fila.member_name}</b>
                <small>{integrante?.role || 'Integrante'}</small>
            </span>
            <CampoMonto valor={fila.base_salary} etiqueta={`Sueldo base de ${fila.member_name}`}
                onGuardar={(n) => onCambiar(fila, 'base_salary', n)} />
            <span className="fz-comision">
                {fila.commissions_manual && (
                    <MarcaManual fila={fila} onVolver={() => onCambiar(fila, 'commissions_manual', false)} />
                )}
                <CampoMonto valor={fila.commissions} etiqueta={`Comisión de ${fila.member_name}`}
                    onGuardar={(n) => onCambiar(fila, 'commissions', n)} />
            </span>
            <CampoMonto valor={fila.bonuses} etiqueta={`Bonos de ${fila.member_name}`}
                onGuardar={(n) => onCambiar(fila, 'bonuses', n)} />
            <CeldaDescuento monto={fila.transferencias_recibidas || 0} />
            <span className="fz-n fz-der">{dinero(aPagarDe(fila))}</span>
            <select className="fz-select" value={medio} aria-label={`Medio de pago de ${fila.member_name}`}
                onChange={(e) => onCambiar(fila, 'payment_method', e.target.value)}>
                {PASARELAS.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
            <span className="fz-centro" style={{ display: 'flex' }}>
                <button type="button" className="fz-check" aria-pressed={!!fila.is_paid}
                    aria-label={`${fila.is_paid ? 'Desmarcar' : 'Marcar'} como pagado a ${fila.member_name}`}
                    onClick={() => onCambiar(fila, 'is_paid', !fila.is_paid)}>
                    <Check />
                </button>
            </span>
            <span className="fz-acciones">
                <button type="button" className="ibtn ibtn--sm" title="Editar" aria-label={`Editar a ${fila.member_name}`}
                    onClick={() => onEditar(integrante)} disabled={!integrante}>
                    <Pencil />
                </button>
                <InlineConfirm tema="oscuro" compacto alto={32} tamIcono={13} label={`Eliminar a ${fila.member_name}`}
                    question="¿Borrar?" confirmLabel="Sí" doneLabel="Borrado"
                    onConfirm={() => onEliminar(fila)} />
            </span>
        </div>
    );
};

const totalFila = (f) => (f.base_salary || 0) + (f.commissions || 0) + (f.bonuses || 0);
const totalNomina = (filas) => filas.reduce((s, f) => s + totalFila(f), 0);
const descuentosDe = (filas) => filas.reduce((s, f) => s + (f.transferencias_recibidas || 0), 0);
// Lo que hay que pagarle a un integrante (09/10/2026): lo que cobra menos lo que ya recibió de un
// cliente por transferencia (`a_pagar_de_item` en el backend). Negativo: lo tiene que devolver.
const aPagarDe = (f) => totalFila(f) - (f.transferencias_recibidas || 0);
// Lo pagado de una fila: lo que había que pagarle, si está tildada. Sumada de varios meses
// (`sumarNominas`) trae lo de los meses tildados en `pagado`.
const pagadoDe = (f) => (f.pagado != null ? f.pagado : f.is_paid ? aPagarDe(f) : 0);
const nIntegrantes = (n) => `${n} ${n === 1 ? 'integrante' : 'integrantes'}`;

/**
 * Las cuatro cifras de arriba de la nómina, en el orden de la tabla: los descuentos (lo que el
 * equipo ya recibió de clientes por transferencia, 09/10/2026), el total (lo que se paga: lo que
 * cuesta menos los descuentos), lo pagado (las filas tildadas) y lo que falta pagar (las que no).
 * Total = pagado + por pagar. Al tildar una fila las dos últimas cuentan hasta su valor nuevo.
 */
const TotalesNomina = ({ filas, rotulo }) => {
    const pagadas = filas.filter(f => f.is_paid);
    const total = totalNomina(filas);   // lo que cuesta
    const conTransferencias = filas.filter(f => (f.transferencias_recibidas || 0) > 0.004);
    const recibidas = conTransferencias.reduce((s, f) => s + f.transferencias_recibidas, 0);
    const pagado = filas.reduce((s, f) => s + pagadoDe(f), 0);
    return (
        <div className="fz-grid fz-grid--4">
            <Cifron rotulo="Descuentos" valor={dinero(-recibidas)} tono={recibidas > 0.004 ? 'error' : undefined} humo={HUMOS.gasto}
                sub={conTransferencias.length ? conTransferencias.map(f => f.member_name).join(', ')
                    : 'Nadie recibió plata de un cliente'}
                ayuda="Lo que alguien del equipo recibió en su cuenta por transferencia de un cliente en el período (se marca en la ficha del cliente, sección Pagos). Ya lo tiene: se le descuenta del Total." />
            <Cifron rotulo={rotulo} valor={dinero(total - recibidas)} humo={HUMOS.marca}
                sub={recibidas > 0.004 ? `${nIntegrantes(filas.length)} · costo ${dinero(total)}` : nIntegrantes(filas.length)}
                ayuda="Lo que se le paga al equipo: sueldos, comisiones y bonos, menos los descuentos. Es lo que suma la columna Total. Lo que cuesta la nómina sin descontar (el «costo») es lo que va a Gastos en el Resumen." />
            <Cifron rotulo="Pagado" valor={dinero(pagado)} tono="success" humo={HUMOS.ingreso}
                sub={`${pagadas.length} de ${nIntegrantes(filas.length)}`}
                ayuda="Lo que se les pagó a las filas tildadas como pagadas, sin lo que ya tenían por transferencia." />
            <Cifron rotulo="Por pagar" valor={dinero(total - recibidas - pagado)} tono="warning" humo={HUMOS.gasto}
                sub={`${filas.length - pagadas.length} de ${nIntegrantes(filas.length)}`}
                ayuda="Lo que falta pagarles a las filas que todavía no se tildaron, menos lo que ya recibieron por transferencia." />
        </div>
    );
};

/** Las filas en sus dos grupos, fijo y variable, según el tipo de sueldo del integrante. */
const gruposDe = (filas, integranteDe) => [
    { key: 'fijo', label: 'Equipo fijo', tono: 'info', filas: filas.filter(f => integranteDe(f)?.salary_type !== 'variable') },
    { key: 'variable', label: 'Equipo variable · comisiones', tono: 'success', filas: filas.filter(f => integranteDe(f)?.salary_type === 'variable') },
];

const EsqueletoNomina = () => <section className="panel"><EsqueletoFilas rotulo="Cargando la nómina…" lineas={8} /></section>;

/** La nómina: la del mes se edita; la de un período que no es un mes se ve sumada. */
const Nomina = ({ periodo }) => (periodo.mes ? <NominaDelMes mes={periodo.mes} /> : <NominaDelPeriodo periodo={periodo} />);

const NominaDelMes = ({ mes }) => {
    const pedir = useCallback(() => apiFz.getNomina(mes), [mes]);
    const [datos, recargar, setDatos] = useDatos(pedir, mes, 'nomina');
    const [modal, setModal] = useState(null); // null | { integrante } (integrante null = nuevo)

    if (!datos) return <EsqueletoNomina />;
    const { nomina, integrantes } = datos;
    const integranteDe = (fila) => integrantes.find(i => i.id === fila.member_id);

    // Solo el campo que cambió (08/10/2026). Antes iba la fila entera: tildar «pagado» o tocar el
    // sueldo guardaba también la comisión de ese momento, y cambiar después los % en Payroll ya no
    // se reflejaba. Ahora la comisión queda en el cálculo hasta que se la edita (y se marca manual).
    const cambiar = async (fila, campo, valor) => {
        try {
            const guardada = await apiFz.guardarNomina({ member_id: fila.member_id, month: mes, [campo]: valor });
            setDatos(d => ({ ...d, nomina: d.nomina.map(p => (p.member_id === fila.member_id ? guardada : p)) }));
            toast.success('Nómina guardada');
        } catch {
            toast.error('No se pudo guardar el cambio');
        }
    };

    const guardarIntegrante = async (form) => {
        try {
            if (modal.integrante) await apiFz.editarIntegrante(modal.integrante.id, form);
            else await apiFz.crearIntegrante(form);
            toast.success(modal.integrante ? 'Integrante actualizado' : 'Integrante creado');
            setModal(null);
            await recargar();
        } catch {
            toast.error('No se pudo guardar el integrante');
        }
    };

    const eliminar = async (fila) => {
        try {
            await apiFz.eliminarIntegrante(fila.member_id);
            setDatos(d => ({ ...d, nomina: d.nomina.filter(p => p.member_id !== fila.member_id),
                integrantes: d.integrantes.filter(i => i.id !== fila.member_id) }));
        } catch {
            toast.error('No se pudo eliminar el integrante');
        }
    };

    const grupos = gruposDe(nomina, integranteDe);
    const total = totalNomina(nomina);

    return (
        <>
            <TotalesNomina filas={nomina} rotulo="Total del mes" />
            <section className="panel">
                <PanelCab titulo="Nómina del mes"
                    tip="Sueldo fijo, comisión y bonos de cada integrante. La comisión se calcula sola desde las ventas con los porcentajes de Payroll, y sigue al cálculo aunque se cambie el sueldo, los bonos, el medio o el pagado. Si la escribís a mano queda marcada «manual» y vale esa, hasta que vuelvas a la calculada desde la marca.">
                    <button type="button" className="btn btn--linea btn--sm" onClick={() => setModal({ integrante: null })}>
                        <Plus /> Nuevo integrante
                    </button>
                </PanelCab>
                <div className="fz-scroll">
                    <div className="fz-tabla" style={COLS_NOMINA}>
                        <div className="fz-cab">
                            <span>Integrante</span>
                            <span className="fz-der">Sueldo base</span>
                            <span className="fz-der">Comisión</span>
                            <span className="fz-der">Bonos</span>
                            <span className="fz-der">Descuentos <Tip titulo="Descuentos" texto={AYUDA_DESCUENTOS} /></span>
                            <span className="fz-der">Total <Tip titulo="Total" texto={AYUDA_TOTAL} /></span>
                            <span>Medio de pago</span>
                            <span className="fz-centro">Pagado</span>
                            <span />
                        </div>
                        {grupos.map(g => (
                            <React.Fragment key={g.key}>
                                <p className="fz-grupo" style={{ '--c': v(g.tono) }}><i />{g.label}</p>
                                {g.filas.map(fila => (
                                    <React.Fragment key={fila.member_id}>
                                        <FilaNomina fila={fila} integrante={integranteDe(fila)}
                                            onCambiar={cambiar} onEliminar={eliminar}
                                            onEditar={(integrante) => setModal({ integrante })} />
                                    </React.Fragment>
                                ))}
                                {g.filas.length === 0 && <p className="fz-vacio">Nadie en este grupo.</p>}
                            </React.Fragment>
                        ))}
                        <div className="fz-fila fz-total">
                            <span className="fz-rot">Total del mes · {nombreDelMes(mes)}</span>
                            <span /><span /><span />
                            <CeldaDescuento monto={descuentosDe(nomina)} />
                            <span className="fz-n fz-der">{dinero(total - descuentosDe(nomina))}</span>
                            <span /><span /><span />
                        </div>
                    </div>
                </div>
                {modal && <ModalIntegrante integrante={modal.integrante} onGuardar={guardarIntegrante} onCerrar={() => setModal(null)} />}
            </section>
        </>
    );
};

/**
 * La nómina de varios meses sumada por integrante (08/10/2026): el mes que el período cubre entero
 * cuenta entero y el que corta, proporcional a sus días (la regla de los libros mensuales). Cada
 * fila trae lo pagado (lo de sus meses tildados), en cuántos meses aparece y en cuántos se pagó, y
 * el medio de pago del último. `is_paid` es «todos sus meses pagados».
 */
export const sumarNominas = (meses, nominas) => {
    const porIntegrante = new Map();
    meses.forEach(({ parte }, i) => (nominas[i] || []).forEach((f) => {
        const fila = porIntegrante.get(f.member_id) || {
            member_id: f.member_id, member_name: f.member_name, base_salary: 0, commissions: 0, bonuses: 0,
            transferencias_recibidas: 0, pagado: 0, meses: 0, mesesPagados: 0,
        };
        const base = (f.base_salary || 0) * parte;
        const comision = (f.commissions || 0) * parte;
        const bonos = (f.bonuses || 0) * parte;
        // Lo recibido por transferencia sigue la regla de los libros mensuales: el mes cortado,
        // proporcional a sus días, como la comisión de ese mes.
        const recibidas = (f.transferencias_recibidas || 0) * parte;
        fila.base_salary += base;
        fila.commissions += comision;
        fila.bonuses += bonos;
        fila.transferencias_recibidas += recibidas;
        fila.meses += 1;
        if (f.is_paid) {
            fila.pagado += base + comision + bonos - recibidas;
            fila.mesesPagados += 1;
        }
        fila.member_name = f.member_name;
        fila.payment_method = f.payment_method;
        porIntegrante.set(f.member_id, fila);
    }));
    return [...porIntegrante.values()].map(f => ({ ...f, is_paid: f.mesesPagados === f.meses }));
};

const COLS_NOMINA_PERIODO = { '--cols': 'minmax(150px,1.3fr) 130px 130px 130px 116px 130px 120px 116px', '--min': '1080px' };

/** Pagado en un período de varios meses: todos, ninguno o algunos (con cuántos en su title). */
const EstadoPago = ({ fila }) => {
    const [texto, tono] = fila.is_paid ? ['Pagado', 'success']
        : fila.mesesPagados ? ['Parcial', 'warning'] : ['Pendiente', 'text-muted'];
    return (
        <span className="chip" style={{ '--c': v(tono) }}
            title={`Pagado en ${fila.mesesPagados} de ${fila.meses} ${fila.meses === 1 ? 'mes' : 'meses'}`}>
            {texto}
        </span>
    );
};

const NominaDelPeriodo = ({ periodo }) => {
    const pedir = useCallback(async () => {
        const meses = mesesDelRango(periodo.desde, periodo.hasta);
        const { nominas, integrantes } = await apiFz.getNominas(meses.map(m => m.mes));
        return { filas: sumarNominas(meses, nominas), integrantes };
    }, [periodo]);
    const [datos] = useDatos(pedir, claveDe(periodo), 'nomina-periodo');

    if (!datos) return <EsqueletoNomina />;
    const { filas, integrantes } = datos;
    const integranteDe = (fila) => integrantes.find(i => i.id === fila.member_id);
    const medio = (fila) => (PASARELAS.includes(fila.payment_method) ? fila.payment_method : 'Mercury');

    return (
        <>
            <TotalesNomina filas={filas} rotulo="Total del período" />
            <section className="panel">
                <PanelCab titulo="Nómina del período"
                    tip="La nómina de cada mes del período, sumada por integrante: el mes que el período cubre entero cuenta entero, y el que corta, proporcional a sus días. «Pagado» dice si se tildaron todos sus meses, algunos o ninguno; lo pagado de arriba suma los meses tildados.">
                    <SoloPorMes />
                </PanelCab>
                <div className="fz-scroll">
                    <div className="fz-tabla" style={COLS_NOMINA_PERIODO}>
                        <div className="fz-cab">
                            <span>Integrante</span>
                            <span className="fz-der">Sueldo base</span>
                            <span className="fz-der">Comisión</span>
                            <span className="fz-der">Bonos</span>
                            <span className="fz-der">Descuentos <Tip titulo="Descuentos" texto={AYUDA_DESCUENTOS} /></span>
                            <span className="fz-der">Total <Tip titulo="Total" texto={AYUDA_TOTAL} /></span>
                            <span>Medio de pago</span>
                            <span className="fz-centro">Pagado</span>
                        </div>
                        {gruposDe(filas, integranteDe).map(g => (
                            <React.Fragment key={g.key}>
                                <p className="fz-grupo" style={{ '--c': v(g.tono) }}><i />{g.label}</p>
                                {g.filas.map(fila => (
                                    <React.Fragment key={fila.member_id}>
                                        <div className="fz-fila">
                                            <span className="fz-nom">
                                                <b>{fila.member_name}</b>
                                                <small>{integranteDe(fila)?.role || 'Integrante'}</small>
                                            </span>
                                            <span className="fz-n fz-der">{dinero(fila.base_salary)}</span>
                                            <span className="fz-n fz-der">{dinero(fila.commissions)}</span>
                                            <span className="fz-n fz-der">{dinero(fila.bonuses)}</span>
                                            <CeldaDescuento monto={fila.transferencias_recibidas || 0} />
                                            <span className="fz-n fz-der">{dinero(aPagarDe(fila))}</span>
                                            <span className="trunc">{medio(fila)}</span>
                                            <span className="fz-centro" style={{ display: 'flex' }}><EstadoPago fila={fila} /></span>
                                        </div>
                                    </React.Fragment>
                                ))}
                                {g.filas.length === 0 && <p className="fz-vacio">Nadie en este grupo.</p>}
                            </React.Fragment>
                        ))}
                        <div className="fz-fila fz-total">
                            <span className="fz-rot">Total · {textoPeriodo(periodo)}</span>
                            <span /><span /><span />
                            <CeldaDescuento monto={descuentosDe(filas)} />
                            <span className="fz-n fz-der">{dinero(totalNomina(filas) - descuentosDe(filas))}</span>
                            <span /><span />
                        </div>
                    </div>
                </div>
            </section>
        </>
    );
};

// ------------------------------------------------------------------------------------------------
// Software

// Hoy en calendario local: `toISOString()` es la fecha en UTC, y en UTC−3 después de las 21 h ya
// es «mañana» (ver RangoFechas).
const hoyLocal = () => {
    const f = new Date();
    return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
};

/** La fecha con la que arranca un gasto nuevo: hoy, o la punta más cercana si hoy cae fuera del
 *  período (mirando un mes cerrado, el gasto nuevo casi siempre es de ese mes). */
const fechaInicial = ({ desde, hasta }) => {
    const hoy = hoyLocal();
    return hoy < desde ? desde : hoy > hasta ? hasta : hoy;
};

const Software = ({ periodo }) => {
    const pedir = useCallback(() => apiFz.getGastosSoftware(periodo), [periodo]);
    const [gastos, recargar, setGastos] = useDatos(pedir, claveDe(periodo), 'software');
    const [nuevo, setNuevo] = useState(() => ({ description: '', amount: '', date: fechaInicial(periodo) }));
    const [guardando, setGuardando] = useState(false);

    const registrar = async (e) => {
        e.preventDefault();
        setGuardando(true);
        try {
            await apiFz.crearGasto({ ...nuevo, amount: parseFloat(nuevo.amount) });
            // La lista es la del período: uno con fecha afuera se guarda pero no aparece abajo.
            const afuera = nuevo.date < periodo.desde || nuevo.date > periodo.hasta;
            toast.success(afuera ? 'Gasto registrado: su fecha queda fuera del período elegido' : 'Gasto registrado');
            setNuevo({ description: '', amount: '', date: fechaInicial(periodo) });
            await recargar();
        } catch {
            toast.error('No se pudo registrar el gasto');
        } finally {
            setGuardando(false);
        }
    };

    const eliminar = async (gasto) => {
        try {
            await apiFz.eliminarGasto(gasto.id);
            setGastos(lista => lista.filter(g => g.id !== gasto.id));
        } catch {
            toast.error('No se pudo eliminar el gasto');
        }
    };

    const total = (gastos || []).reduce((s, g) => s + (g.amount || 0), 0);

    return (
        <div className="fz-grid fz-grid--2" style={{ alignItems: 'start' }}>
            <form className="panel" onSubmit={registrar}>
                <PanelCab titulo="Nuevo gasto" tip="Una suscripción o herramienta pagada. Entra en los gastos de cualquier período que incluya su fecha." />
                <div style={{ display: 'grid', gap: 'var(--s4)' }}>
                    <label className="campo">
                        <span className="t-rotulo">Descripción</span>
                        <input required value={nuevo.description} placeholder="Ej: Suscripción de Zoom"
                            onChange={(e) => setNuevo(n => ({ ...n, description: e.target.value }))} />
                    </label>
                    <div className="fz-grid fz-grid--2">
                        <label className="campo">
                            <span className="t-rotulo">Monto ($)</span>
                            <input required type="number" step="0.01" value={nuevo.amount} placeholder="0.00"
                                onChange={(e) => setNuevo(n => ({ ...n, amount: e.target.value }))} />
                        </label>
                        <label className="campo">
                            <span className="t-rotulo">Fecha de pago</span>
                            <input required type="date" value={nuevo.date}
                                onChange={(e) => setNuevo(n => ({ ...n, date: e.target.value }))} />
                        </label>
                    </div>
                    <button type="submit" className="btn btn--cta" disabled={guardando}>
                        <Plus /> {guardando ? 'Registrando…' : 'Registrar gasto'}
                    </button>
                </div>
            </form>

            <section className="panel">
                <PanelCab titulo="Software del período" tip="Los gastos de software con fecha en el período elegido.">
                    {gastos && <span className="chip" style={{ '--c': v('warning') }}>{dinero(total)}</span>}
                </PanelCab>
                {!gastos ? <EsqueletoFilas rotulo="Cargando los gastos…" lineas={4} /> : (
                    <div className="fz-tabla" style={{ '--cols': 'minmax(0,1fr) 70px 110px 40px' }}>
                        <div className="fz-cab"><span>Descripción</span><span>Fecha</span><span className="fz-der">Monto</span><span /></div>
                        {gastos.map(g => (
                            <div key={g.id} className="fz-fila">
                                <span className="trunc" style={{ fontWeight: 700 }}>{g.description}</span>
                                <span className="tdatos-p" style={{ textAlign: 'left' }}>{g.date?.slice(8, 10)}/{g.date?.slice(5, 7)}</span>
                                <span className="fz-n fz-der" style={{ color: v('error') }}>{dinero(-(g.amount || 0))}</span>
                                <span className="fz-acciones">
                                    <InlineConfirm tema="oscuro" compacto alto={32} tamIcono={13} label={`Eliminar ${g.description}`}
                                        question="¿Borrar?" confirmLabel="Sí" doneLabel="Borrado" onConfirm={() => eliminar(g)} />
                                </span>
                            </div>
                        ))}
                        {gastos.length === 0 && <p className="fz-vacio">No hay gastos de software en este período.</p>}
                    </div>
                )}
            </section>
        </div>
    );
};

// ------------------------------------------------------------------------------------------------

const VISTAS = {
    resumen: Resumen, medios: MediosDePago, anuncios: Anuncios, nomina: Nomina, software: Software, diferencias: Diferencias, cobros: Cobros,
};

/** `periodo` = {desde, hasta, mes}: ver el docstring de arriba y `periodoDe` en comun.jsx. */
const Finanzas = ({ tab, periodo }) => {
    useMontosOcultos(); // el ojito (en la barra) redibuja la vista entera
    const Vista = VISTAS[tab] || Resumen;
    if (mesesDelRango(periodo.desde, periodo.hasta).length > MAX_MESES) {
        return (
            <section className="panel">
                <p className="fz-vacio">El período no puede pasar de {MAX_MESES} meses: elegí uno más corto.</p>
            </section>
        );
    }
    return <Vista key={`${tab}-${claveDe(periodo)}`} periodo={periodo} />;
};

export default Finanzas;
