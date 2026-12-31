import { useState } from 'react';
import { Panel, PanelCab, Tabs, Vacio } from '../../../comercial/components/PiezasAnalizar';
import { BANDERA, div, num, usd } from '../setting-analizar/cuentas';
import { POCOS, SIN, lecturaCierre, pctDe, suma } from './datos';
import { Anillo, Puntos, personasPorPunto } from './Dibujos';
import { ThOrden, useOrden } from './orden';
import { useEntrada } from './useEntrada';

const PERSONAS = [['compro', 'Compró'], ['vino', 'Vino'], ['falto', 'No vino']];
const VALORES = {
    llamadas: (f) => f.llamadas || null,
    agendas: (f) => f.agendas || null, show_up: (f) => div(f.presentes, f.llamadas), close: (f) => div(f.cierres, f.presentes),
    ventas: (f) => f.ventas || null, cash: (f) => f.cash || null, ticket: (f) => div(f.cash_ventas, f.ventas),
};
const COLOR_ESTADO = { asistio: 'var(--success)', no_show: 'var(--error)', cancelada: 'var(--warning)', pendiente: 'var(--text-muted)' };

/** Cómo terminaron las agendas del período: una barra partida y su leyenda, que abre cada lista. */
const Estados = ({ estados, ver }) => {
    const total = suma(estados, 'n');
    const vivos = estados.filter((e) => e.n);
    return (
        <div className="wp-estados">
            <span className="tc-rot">Cómo van las {num(total)} agendas</span>
            <div className="wp-est-barra" aria-hidden="true">
                {vivos.map((e) => <i key={e.key} style={{ flexGrow: e.n, background: COLOR_ESTADO[e.key] }} />)}
            </div>
            <div className="wp-est-ley">
                {vivos.map((e) => (
                    <button key={e.key} type="button" onClick={() => ver('agendas', { corte: 'estado', valor: e.key, titulo: `Agendas · ${e.label}` })}>
                        <i style={{ background: COLOR_ESTADO[e.key] }} aria-hidden="true" />{e.label}<b>{num(e.n)}</b><small>{pctDe(e.n, total)}</small>
                    </button>
                ))}
            </div>
        </div>
    );
};

/** Una tasa en su anillo, con la cuenta al lado. Verde o rojo contra la de todo Workshop, solo si el grupo tiene base. */
const Tasa = ({ a, b, ref0, onClick, que, i }) => {
    if (!b) return <td className="wp-n">—</td>;
    const t = a / b;
    const color = b < POCOS || Math.abs(t - ref0) < 0.02 ? 'var(--info)' : t > ref0 ? 'var(--success)' : 'var(--error)';
    return (
        <td className="wp-n wp-tasa">
            <button type="button" onClick={onClick} title={`${que}: ${a} de ${b} · Workshop: ${Math.round(100 * ref0)}%${b < POCOS ? ' · poca base' : ''}`}>
                <Anillo parte={t} color={color} n={i} /><span><b>{Math.round(100 * t)}%</b><small>{a} de {b}</small></span>
            </button>
        </td>
    );
};

/**
 * Quién agenda y quién compra (Mario, 31/12/2026): agendas, show up, close rate, ventas, cash y ticket por país, segmento y lo que
 * respondieron en el formulario. Show up y close rate son los de las tarjetas: personas con llamada en el período.
 */
const QuienCompra = ({ d, ver }) => {
    const [corte, setCorte] = useState('segmento');
    const { filas: todas, label } = d.cortes.find((c) => c.key === corte);
    const { filas, orden, tocar } = useOrden(todas.filter((f) => f.agendas || f.llamadas || f.cash), VALORES);
    const th = (k, rot, className) => <ThOrden k={k} orden={orden} tocar={tocar} className={className}>{rot}</ThOrden>;
    const t = Object.fromEntries(['agendas', 'llamadas', 'presentes', 'cierres', 'ventas', 'cash', 'cash_ventas'].map((k) => [k, suma(filas, k)]));
    const maxCash = Math.max(...filas.map((f) => f.cash), 1);
    const lectura = lecturaCierre(filas, corte);
    const por = personasPorPunto(Math.max(...filas.map((f) => f.llamadas), 1));
    const caja = useEntrada(corte);
    const abrir = (que, rot, f) => () => ver(que, { corte, valor: f.key, titulo: `${rot} · ${f.label}` });
    return (
        <Panel id="p-ws-quien" cab={
            <PanelCab titulo="Quién agenda y quién compra" ayuda="Etapa, examen, inversión y quién decide: lo que respondieron al agendar. Agendas: las de la tarjeta, por la fecha en que se crearon; en «Cómo van», se presentaron al triage o a un closer. Show up y close rate: las personas que tuvieron su llamada con un closer en el período (el triage no entra), como las tarjetas, por eso pueden no coincidir con las agendas creadas; en verde o rojo contra el promedio de Workshop, si el grupo tiene al menos 8. Ticket: pay in full y split ÷ ventas. Cada título ordena y cada cifra abre su lista.">
                <Tabs valor={corte} onChange={setCorte} aria="Agrupar por" ops={d.cortes.map((c) => [c.key, c.label])} />
            </PanelCab>
        }>
            {t.agendas > 0 && <Estados estados={d.estados} ver={ver} />}
            {!filas.length ? <Vacio texto="Sin agendas de Workshop en el período." /> : (
                <>
                    <div className="wd-ley">
                        {PERSONAS.map(([k, rot]) => <span key={k}><i className={`wd--${k}`} aria-hidden="true" />{rot}</span>)}
                        <small>{por === 1 ? 'Cada punto, una persona con llamada de closer' : `Cada punto, ${por} personas con llamada de closer`}</small>
                    </div>
                    <div ref={caja} className="wp-caja" tabIndex={0} role="region" aria-label={`Workshop por ${label.toLowerCase()}`}>
                        <table className="wp-tabla wp-tabla--quien">
                            <thead>
                                <tr>
                                    <th scope="col">{label}</th>{th('agendas', 'Agendas')}{th('llamadas', 'Con closer', 'wp-izq')}{th('show_up', 'Show up')}{th('close', 'Close rate')}
                                    {th('ventas', 'Ventas')}{th('cash', 'Cash', 'wp-izq')}{th('ticket', 'Ticket')}
                                </tr>
                            </thead>
                            <tbody>
                                {filas.map((f, i) => (
                                    <tr key={f.key} style={{ '--i': i }}>
                                        <th scope="row">
                                            <span className="sa-ppx-pais" title={f.label}>
                                                {corte === 'pais' && <em aria-hidden="true">{BANDERA[f.key] || '🏳️'}</em>}
                                                <span className={f.key === SIN ? 'mut' : undefined}>{f.label}</span>
                                            </span>
                                        </th>
                                        <td className="wp-n wp-ag">{f.agendas ? <button type="button" onClick={abrir('agendas', 'Agendas', f)}
                                            title={`${f.agendas} de ${t.agendas} agendas (${pctDe(f.agendas, t.agendas)})`}><b>{num(f.agendas)}</b><small>{pctDe(f.agendas, t.agendas)}</small></button> : '—'}</td>
                                        <td className="wp-gente">{f.llamadas ? <button type="button" onClick={abrir('llamadas', 'Llamadas con closer', f)}
                                            title={`${f.llamadas} con llamada: ${f.cierres} compraron, ${f.presentes - f.cierres} vinieron y no compraron, ${f.llamadas - f.presentes} no vinieron`}>
                                            <Puntos fila={i} por={por} partes={[{ n: f.cierres, tipo: 'compro' }, { n: f.presentes - f.cierres, tipo: 'vino' }, { n: f.llamadas - f.presentes, tipo: 'falto' }]} />
                                        </button> : <span className="wp-nada">—</span>}</td>
                                        <Tasa i={i} a={f.presentes} b={f.llamadas} ref0={div(t.presentes, t.llamadas)} que="Se presentaron" onClick={abrir('llamadas', 'Llamadas', f)} />
                                        <Tasa i={i} a={f.cierres} b={f.presentes} ref0={div(t.cierres, t.presentes)} que="Compraron" onClick={abrir('presentes', 'Presentes', f)} />
                                        <td className="wp-n">{f.ventas ? <button type="button" onClick={abrir('ventas', 'Ventas', f)}><b>{num(f.ventas)}</b></button> : '—'}</td>
                                        <td>{f.cash ? <button type="button" className="wp-barra" style={{ '--w': f.cash / maxCash, '--c': 'var(--success)' }} onClick={abrir('cash', 'Cash', f)}
                                            title={`${usd(f.cash)} de ${usd(t.cash)} (${pctDe(f.cash, t.cash)})`}><i data-m="barra" data-n={i} /><b>{usd(f.cash)}</b><small>{pctDe(f.cash, t.cash)}</small></button> : <span className="wp-nada">—</span>}</td>
                                        <td className="wp-n">{usd(div(f.cash_ventas, f.ventas))}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {lectura && <div className="sa-lectura"><b>{lectura.fuerte}</b> {lectura.resto}</div>}
                </>
            )}
        </Panel>
    );
};

export default QuienCompra;
