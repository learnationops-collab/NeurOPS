import { useState } from 'react';
import { ArrowUp, Lock, Plus, X } from 'lucide-react';
import { numero } from './PanelAjustes';
import { COLOR_PAYROLL, colorGasto, gastosDe, profitDe, r2, sum } from './modelo';
import { verMonto } from './montos';
import { Humo } from './piezas';
import { coma, money0, useAnimacion } from './profitPiezas';

/**
 * Profit › Comprometido (Mario, 24/12/2026): todos los compromisos del mes, en el orden en que se pagan.
 * Primero el payroll (sale de Payroll, no se edita acá) y después los que se cargan a mano: anuncios del mes
 * que viene, anuncios de este mes, Claude, extras de software. Cada fila dice cuánto queda de lo disponible
 * después de pagarla; la última es el Profit. Se editan en el lugar y se guardan juntos en la foto del mes
 * (`expenses`), la misma lista que resta en Summary. Reemplaza a «Mes actual».
 */
const aTexto = (g) => ({ nombre: g.nombre, monto: coma(g.monto), gastado: coma(g.gastado || 0) });
const falta = (f) => Math.max(0, r2(numero(f.monto) - numero(f.gastado)));

const Monto = ({ valor, onCambio, rotulo, corto, disabled }) => (
    <label className="pfc-in" data-l={corto}><span aria-hidden="true">$</span>
        <input inputMode="decimal" size={1} autoComplete="off" value={valor} aria-label={rotulo} disabled={disabled} onChange={(e) => onCambio(e.target.value)} />
    </label>
);

const Comprometido = ({ app, vuelta }) => {
    const w = useAnimacion(vuelta);
    const [borrador, setBorrador] = useState(null);     // null = lo guardado
    const [guardando, setGuardando] = useState(false);
    const presupuesto = app.anuncios?.budget || 0;
    const { liq, res } = profitDe({ personas: app.personas || [], foto: app.foto, presupuesto, gastadoAnuncios: app.anuncios?.spent });
    const filas = borrador || gastosDe(app.foto, presupuesto, app.anuncios?.spent).map(aTexto);
    const cambiar = (fn) => setBorrador(fn(filas));
    const poner = (i, campo, x) => cambiar((l) => l.map((f, j) => (j === i ? { ...f, [campo]: x } : f)));
    const subir = (i) => cambiar((l) => l.map((f, j) => (j === i - 1 ? l[i] : j === i ? l[i - 1] : f)));

    const payroll = res[0];
    const items = [{ n: 'Payroll', v: payroll[1], c: COLOR_PAYROLL }, ...filas.map((f, i) => ({ n: f.nombre || 'Sin nombre', v: falta(f), c: colorGasto(i) }))];
    const total = sum(items, (x) => x.v);
    const pro = r2(liq - total);
    const escala = Math.max(liq, total) || 1;
    let antes = 0;
    const tramos = items.map((x) => { const t = { desde: antes, queda: r2(liq - antes - x.v) }; antes += x.v; return t; });
    const cobertura = total ? (liq / total) * 100 : 100;

    const guardar = async () => {
        setGuardando(true);
        await app.guardarFoto({ expenses: filas.filter((f) => f.nombre.trim())
            .map((f) => ({ nombre: f.nombre.trim().slice(0, 40), monto: numero(f.monto), gastado: numero(f.gastado) })) }, 'Compromisos guardados');
        setGuardando(false);
        setBorrador(null);
    };
    const pista = (i) => (
        <span className="pfc-pista" aria-hidden="true">
            <i style={{ left: `${(tramos[i].desde / escala) * 100 * w}%`, width: `${(items[i].v / escala) * 100 * w}%` }} />
        </span>
    );
    const queda = (i) => <span data-l="Queda" className={`pfc-queda${tramos[i].queda < 0 ? ' neg' : ''}`}>{verMonto(tramos[i].queda)}</span>;

    return (
        <div className="pfh">
            <div className="pfh-col">
                <section className="pfh-pn pfc">
                    <header className="pfc-cab">
                        <div><span className="eb">Disponible</span><b>{verMonto(liq * w)}</b></div>
                        <div className="pfc-cols" aria-hidden="true"><span>Del mes</span><span>Ya gastado</span><span>Falta</span><span>Queda</span></div>
                    </header>
                    <ol className="pfc-li">
                        <li className="pfc-row" style={{ '--c': COLOR_PAYROLL }}>
                            <span className="pfc-n">1</span>
                            <span className="pfc-nom"><b>Payroll</b><small><Lock aria-hidden="true" />{payroll[4].personas} {payroll[4].personas === 1 ? 'persona' : 'personas'} por pagar</small></span>
                            <span className="pfc-fijo" data-l="Del mes">{verMonto(payroll[4].total)}</span>
                            <span className="pfc-fijo" data-l="Ya pagado">{verMonto(payroll[4].ya)}</span>
                            <b className="pfc-falta">{verMonto(payroll[1])}</b>
                            {queda(0)}
                            <span />
                            {pista(0)}
                        </li>
                        {filas.map((f, i) => (
                            <li key={i} className="pfc-row" style={{ '--c': colorGasto(i) }}>
                                <span className="pfc-n">{i + 2}</span>
                                <span className="pfc-nom">
                                    <input className="pfc-nombre" size={1} value={f.nombre} maxLength={40} name={`compromiso-${i}`} autoComplete="off" placeholder="Compromiso"
                                        aria-label="Nombre del compromiso" disabled={!app.editable} onChange={(e) => poner(i, 'nombre', e.target.value)} />
                                </span>
                                <Monto valor={f.monto} disabled={!app.editable} onCambio={(x) => poner(i, 'monto', x)} corto="Del mes" rotulo={`Del mes: ${f.nombre || 'compromiso'}`} />
                                <Monto valor={f.gastado} disabled={!app.editable} onCambio={(x) => poner(i, 'gastado', x)} corto="Ya gastado" rotulo={`Ya gastado: ${f.nombre || 'compromiso'}`} />
                                <b className="pfc-falta">{verMonto(falta(f))}</b>
                                {queda(i + 1)}
                                <span className="pfc-acc">
                                    {app.editable && i > 0 && (
                                        <button type="button" aria-label={`Subir ${f.nombre || 'el compromiso'}`} title="Se paga antes" onClick={() => subir(i)}><ArrowUp /></button>
                                    )}
                                    {app.editable && (
                                        <button type="button" aria-label={`Quitar ${f.nombre || 'el compromiso'}`} title="Quitar" onClick={() => cambiar((l) => l.filter((_, j) => j !== i))}><X /></button>
                                    )}
                                </span>
                                {pista(i + 1)}
                            </li>
                        ))}
                    </ol>
                    {app.editable && (
                        <footer className="pfc-pie">
                            <button type="button" className="salb" onClick={() => cambiar((l) => [...l, { nombre: '', monto: '0', gastado: '0' }])}><Plus />Agregar compromiso</button>
                            {borrador && (
                                <span className="pfc-guardar">
                                    <button type="button" className="salb" disabled={guardando} onClick={() => setBorrador(null)}>Descartar</button>
                                    <button type="button" className="salb pri" disabled={guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar'}</button>
                                </span>
                            )}
                        </footer>
                    )}
                </section>
            </div>

            <div className="pfh-col">
                <section className="pfh-pn pfh-ej pfc-lado aura">
                    <Humo tam="mid" />
                    <div className="pfc-tot"><span className="eb">Comprometido</span><b className="pfh-tot gold">{verMonto(total * w)}</b></div>
                    <div className="pfh-stack">
                        {items.filter((x) => x.v > 0).map((x) => <i key={x.n} title={`${x.n} ${verMonto(x.v)}`} style={{ flexGrow: (x.v / (total || 1)) * w, '--c': x.c }} />)}
                    </div>
                    <ul className="pfh-li">
                        {items.map((x, i) => (
                            <li key={`${x.n}${i}`} style={{ '--c': x.c }}><span>{x.n}</span><b>{money0(x.v)}</b><em>{total ? Math.round((x.v / total) * 100) : 0}%</em></li>
                        ))}
                    </ul>
                </section>
                <section className="pfh-pn pfc-pro">
                    <div className={`pfh-res ${pro < 0 ? 'neg' : 'pos'}`}>
                        <div><span className="eb">Profit</span><b>{verMonto(pro * w)}</b></div>
                        <div className="pfh-cov"><b>{`${(Math.min(cobertura, 999) * w).toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`}</b><span>cobertura</span></div>
                    </div>
                </section>
            </div>
        </div>
    );
};

export default Comprometido;
