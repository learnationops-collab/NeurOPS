import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Percent } from 'lucide-react';
import { Button, Modal, ModalHeader } from '../../../../../components/standard';
import './editorTasas.css';
import * as apiFz from '../finanzasApi';
import { nombreDelMes } from '../comun';
import { r2 } from './modelo';
import { verMonto } from './montos';

/**
 * Los % de comisión del mes, editables en el lugar (el editor del artifact): una pestaña por programa
 * de Fulfillment (persona × fuente) y una de Ventas (setting, closing y director). Los cambios quedan
 * en borrador, marcados en magenta, hasta «Guardar y aplicar», que los guarda desde el mes elegido y
 * recalcula el payroll. Ámbar: distinto a los de fábrica.
 *
 * En una ventana por pasos (Mario, 04/12/2026): primero Fulfillment, después Ventas, y al final
 * «Guardar y aplicar». En la pestaña queda un resumen de cada área con su «Configurar». Cerrar la
 * ventana no pierde lo cambiado: queda en borrador hasta guardar o descartar.
 */
const PASOS = [['fulfillment', 'Fulfillment', 'por programa y fuente'], ['ventas', 'Ventas', 'setting, closing, director y triage']];
const FUENTES = [['renovacion', 'Renovación'], ['upsell', 'Upsell'], ['conversion', 'Conversión'], ['cuota', 'Cuota']];
const PROGS = [['AL', 'Ace Learners'], ['RR', 'Residency Roadmap'], ['SI', 'SI']];
const AYUDA = { director: 'de lo que cobran los otros closers', triage: 'de lo que venden los closers con sus pases' };
const copia = (o) => JSON.parse(JSON.stringify(o));
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const limitar = (v) => Math.min(100, Math.max(0, Math.round(v * 2) / 2));

/** {AL+renovacion: {v, n}}: lo que entró a Fulfillment en el período, por programa y fuente. */
const poolsDe = (payroll, claves) => {
    const vistas = new Set(), pool = {};
    claves.forEach((k) => (payroll?.[k]?.sales || []).forEach((s) => {
        if (vistas.has(s.id) || s.is_excluded_from_payroll) return;
        vistas.add(s.id);
        const c = s.programa + s.fuente;
        pool[c] = pool[c] || { v: 0, n: 0 };
        pool[c].v += s.monto_neto || 0;
        pool[c].n += 1;
    }));
    return pool;
};

const Paso = ({ v, onCambiar, etiqueta, clases }) => {
    const [txt, setTxt] = useState(String(v).replace('.', ','));
    useEffect(() => { setTxt(String(v).replace('.', ',')); }, [v]);
    const fijar = (x) => onCambiar(limitar(x));
    return (
        <div className={`stp ${clases}`}>
            <button type="button" aria-label={`Bajar ${etiqueta}`} onClick={() => fijar(v - 0.5)}>−</button>
            <label>
                <input inputMode="decimal" aria-label={etiqueta} value={txt} onChange={(e) => setTxt(e.target.value)}
                    onBlur={() => { const n = parseFloat(txt.replace(',', '.')); fijar(Number.isNaN(n) ? 0 : n); }}
                    onKeyDown={(e) => {
                        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); fijar(v + (e.key === 'ArrowUp' ? 0.5 : -0.5)); }
                        if (e.key === 'Enter') e.currentTarget.blur();
                    }} />
                <i>%</i>
            </label>
            <button type="button" aria-label={`Subir ${etiqueta}`} onClick={() => fijar(v + 0.5)}>+</button>
        </div>
    );
};

const EditorTasas = ({ mes, payroll, onGuardado }) => {
    const [datos, setDatos] = useState(null);
    const [ok, setOk] = useState(null);
    const [tasas, setTasas] = useState(null);
    const [prog, setProg] = useState('AL');
    const [paso, setPaso] = useState(null);
    const [aviso, setAviso] = useState('');
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        let vivo = true;
        setTasas(null);
        apiFz.getTasas(mes).then((d) => {
            if (!vivo) return;
            setDatos(d); setOk(copia(d.tasas)); setTasas(copia(d.tasas));
            setAviso(d.vigente_desde ? `Vigentes desde ${nombreDelMes(d.vigente_desde)}` : 'Los de fábrica');
        }).catch(() => setAviso('No se pudieron cargar los porcentajes'));
        return () => { vivo = false; };
    }, [mes]);

    const ff = datos?.personas?.fulfillment || [];
    const pool = useMemo(() => poolsDe(payroll, ff.map((p) => p.clave)), [payroll, ff]);
    if (!tasas) return <section className="card ff"><div className="vacio">{aviso || 'Cargando los porcentajes…'}</div></section>;

    const fabrica = datos.fabrica || null;
    const pend = !igual(tasas, ok);
    const comProg = (k, p, T) => FUENTES.reduce((t, [f], i) => t + (pool[p + f]?.v || 0) * (+T.fulfillment[k][p][i] || 0) / 100, 0);
    const comFF = (k, T) => r2(PROGS.reduce((s, [p]) => s + comProg(k, p, T), 0));
    const nCambios = () => {
        let n = 0;
        ff.forEach((p) => PROGS.forEach(([g]) => tasas.fulfillment[p.clave][g].forEach((v, i) => { if (v !== ok.fulfillment[p.clave][g][i]) n += 1; })));
        ['setters', 'closers', 'director', 'triage'].forEach((g) => Object.keys(tasas[g] || {}).forEach((k) => { if (tasas[g][k] !== ok?.[g]?.[k]) n += 1; }));
        return n;
    };
    const ponerFF = (k, i, v) => setTasas((t) => { const n = copia(t); n.fulfillment[k][prog][i] = v; return n; });
    const ponerVenta = (g, k, v) => setTasas((t) => ({ ...t, [g]: { ...t[g], [k]: v } }));
    const guardar = async () => {
        setGuardando(true);
        setAviso('Guardando…');
        try {
            await apiFz.guardarTasas(mes, tasas);
            setOk(copia(tasas));
            setAviso(`Guardado desde ${nombreDelMes(mes)} · comisiones del payroll actualizadas`);
            setPaso(null);
            onGuardado();
        } catch (error) {
            setAviso('No se pudo guardar. Probá de nuevo.');
            toast.error(error?.response?.data?.error || 'No se pudieron guardar los porcentajes');
        }
        setGuardando(false);
    };
    const clases = (v, vOk, vFab, vacio) => [!v && 'cero', vFab != null && v !== vFab && 'mod', v !== vOk && 'pen', vacio && 'vac'].filter(Boolean).join(' ');
    const ventas = [...(datos.personas.setters || []).map((p) => ['setters', p, 'Setting']),
        ...(datos.personas.closers || []).map((p) => ['closers', p, 'Closing']),
        ...(datos.personas.director || []).map((p) => ['director', p, 'Director · sin renovaciones']),
        ...(datos.personas.triage || []).map((p) => ['triage', p, 'Triage · sin renovaciones'])];

    const grupos = [['setters', 'Setting'], ['closers', 'Closing'], ['director', 'Director · sin renovaciones'], ['triage', 'Triage · sin renovaciones']]
        .map(([g, rol]) => [g, rol, ventas.filter(([x]) => x === g)]).filter(([, , ps]) => ps.length);
    const totFF = r2(ff.reduce((t, p) => t + comFF(p.clave, tasas), 0));
    const n = pend ? nCambios() : 0;
    const iPaso = PASOS.findIndex(([k]) => k === paso);

    const tablaFulfillment = (
        <>
            <div className="tabs" role="tablist" aria-label="Programa">
                {PROGS.map(([p, nom]) => {
                    const t = FUENTES.reduce((sm, [f]) => sm + (pool[p + f]?.v || 0), 0);
                    return (
                        <button key={p} type="button" className="tab" role="tab" aria-selected={p === prog} onClick={() => setProg(p)}>
                            <b>{nom}</b><small>{t ? `${verMonto(t, 0)} en el período` : 'sin ingresos'}</small>
                        </button>
                    );
                })}
            </div>
            <div className="tscroll">
                <table className="ed">
                    <thead>
                        <tr>
                            <th><b>Persona</b><small>&nbsp;</small></th>
                            {FUENTES.map(([f, l]) => {
                                const x = pool[prog + f];
                                return <th key={f} className={x ? '' : 'vac'}><b>{l}</b><small>{x ? `${verMonto(x.v, 0)} · ${x.n} ${x.n === 1 ? 'pago' : 'pagos'}` : 'sin ingresos'}</small></th>;
                            })}
                            <th><b>Comisión</b><small>del período</small></th>
                        </tr>
                    </thead>
                    <tbody>
                        {ff.map((p) => {
                            const tot = comFF(p.clave, tasas), guardada = comFF(p.clave, ok);
                            return (
                                <tr key={p.clave}>
                                    <td className="pn"><b>{p.nombre}</b><small>&nbsp;</small></td>
                                    {FUENTES.map(([f, l], i) => {
                                        const v = +tasas.fulfillment[p.clave][prog][i] || 0;
                                        return (
                                            <td key={f}><Paso v={v} etiqueta={`${l} de ${p.nombre}`} onCambiar={(x) => ponerFF(p.clave, i, x)}
                                                clases={clases(v, +ok.fulfillment[p.clave][prog][i] || 0, fabrica?.fulfillment?.[p.clave]?.[prog]?.[i], !pool[prog + f])} /></td>
                                        );
                                    })}
                                    <td className="ct"><b>{verMonto(tot)}</b><small>{tot !== guardada ? <><s>{verMonto(guardada)}</s> sin guardar</> : `${verMonto(r2(comProg(p.clave, prog, tasas)))} en ${prog}`}</small></td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            <div className="key">
                <span><b>Conversión</b> pago de alguien que dejó seña antes</span><span><b>Cuota</b> pago de un plan en cuotas</span>
                <span><b>Borde magenta</b> sin guardar</span><span><b>Ámbar</b> distinto al de fábrica</span>
            </div>
        </>
    );

    const tablaVentas = (
        <div className="tas-ventas">
            {grupos.map(([g, rol, ps]) => (
                <div key={g} className="tas-grupo">
                    <h4>{rol}</h4>
                    {ps.map(([, p]) => (
                        <div key={p.clave} className="tas-fila">
                            <b>{p.nombre}</b>
                            {/* Marlon (Mario, 04/12/2026): sus ventas van al 10% de closer; el 5% es solo de los otros. */}
                            {/* Triage (ADR-W365): de lo que compran los leads que pasó a un closer. */}
                            <small>{AYUDA[g] || 'de lo que cobra'}</small>
                            <Paso v={+tasas[g][p.clave] || 0} etiqueta={`${p.nombre} ${rol}`} onCambiar={(v) => ponerVenta(g, p.clave, v)}
                                clases={clases(+tasas[g][p.clave] || 0, +ok[g][p.clave] || 0, fabrica?.[g]?.[p.clave], false)} />
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );

    return (
        <section className={`card ff tas${pend ? ' pending' : ''}`}>
            <div className="head">
                <div><div className="eyebrow">Configuración</div><h2>Porcentajes de comisión</h2></div>
                <Button variant="primary" icon={<Percent />} onClick={() => setPaso('fulfillment')}>Configurar</Button>
            </div>
            <div className="tas-areas">
                <button type="button" className="tas-area" style={{ '--c': 'var(--neu)' }} onClick={() => setPaso('fulfillment')}>
                    <span className="tas-area-cab"><b>Fulfillment</b><small>Paso 1 · {ff.length} {ff.length === 1 ? 'persona' : 'personas'}</small></span>
                    <span className="tas-chips">
                        {PROGS.map(([p, nom]) => {
                            const t = FUENTES.reduce((sm, [f]) => sm + (pool[p + f]?.v || 0), 0);
                            return <i key={p} title={nom}><em>{p}</em>{t ? verMonto(t, 0) : 'sin ingresos'}</i>;
                        })}
                    </span>
                    <span className="tas-area-pie"><span>Comisión del período</span><b>{verMonto(totFF)}</b></span>
                </button>
                <button type="button" className="tas-area" style={{ '--c': 'var(--mag)' }} onClick={() => setPaso('ventas')}>
                    <span className="tas-area-cab"><b>Ventas</b><small>Paso 2 · {ventas.length} {ventas.length === 1 ? 'persona' : 'personas'}</small></span>
                    <span className="tas-chips">
                        {ventas.map(([g, p]) => <i key={g + p.clave} title={g}><em>{p.nombre}</em>{(+tasas[g][p.clave] || 0).toString().replace('.', ',')} %</i>)}
                    </span>
                    <span className="tas-area-pie"><span>Setting, closing, director y triage</span><b>Configurar</b></span>
                </button>
            </div>
            <div className="edfoot">
                <div className="sync">{pend ? `${n} ${n === 1 ? 'cambio' : 'cambios'} sin guardar · el payroll todavía usa los anteriores` : aviso}</div>
                {pend && (
                    <div className="edbtns">
                        <button type="button" className="undo" onClick={() => { setTasas(copia(ok)); setAviso('Cambios descartados.'); }}>Descartar</button>
                        <button type="button" className="save" disabled={guardando} onClick={guardar}>Guardar y aplicar</button>
                    </div>
                )}
            </div>

            {paso && (
                <Modal onClose={() => setPaso(null)} labelledBy="tas-tit" className="tas-modal">
                    <ModalHeader title="Porcentajes de comisión" titleId="tas-tit" icon={<Percent />}
                        subtitle={`Valen desde ${nombreDelMes(mes)} · primero Fulfillment, después Ventas`} onClose={() => setPaso(null)}>
                        <div className="tas-pasos" role="tablist" aria-label="Pasos">
                            {PASOS.map(([k, nom, sub], i) => (
                                <button key={k} type="button" role="tab" aria-selected={k === paso} className={i < iPaso ? 'hecho' : ''} onClick={() => setPaso(k)}>
                                    <i>{i + 1}</i><span><b>{nom}</b><small>{sub}</small></span>
                                </button>
                            ))}
                        </div>
                    </ModalHeader>
                    <div className="tas-cuerpo">{paso === 'fulfillment' ? tablaFulfillment : tablaVentas}</div>
                    <div className="tas-pie">
                        <span className="sync">{pend ? `${n} ${n === 1 ? 'cambio' : 'cambios'} sin guardar` : 'Sin cambios'}</span>
                        {pend && <Button variant="ghost" onClick={() => { setTasas(copia(ok)); setAviso('Cambios descartados.'); }}>Descartar</Button>}
                        {paso === 'ventas' && <Button onClick={() => setPaso('fulfillment')}>Atrás</Button>}
                        {paso === 'fulfillment'
                            ? <Button variant="primary" onClick={() => setPaso('ventas')}>Siguiente: Ventas</Button>
                            : <Button variant="primary" disabled={!pend || guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar y aplicar'}</Button>}
                    </div>
                </Modal>
            )}
        </section>
    );
};

export default EditorTasas;
