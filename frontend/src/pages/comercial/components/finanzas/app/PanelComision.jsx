import React, { useState } from 'react';
import { Button } from '../../../../../components/standard';
import { FileText } from 'lucide-react';
import { createPortal } from 'react-dom';
import Recibo from './Recibo';
import { conTitulos, pctTxt, r2, sum } from './modelo';
import { verMonto } from './montos';

/**
 * Las comisiones de una persona: cada cobro con el cliente, lo que pagó (el neto que llegó, o el
 * estimado si todavía no está verificado), el % y su comisión, y el recibo en PDF. Un cobro que no
 * llegó o que fue impugnado se saca de la nómina desde acá («No cuenta»): deja de sumar comisión.
 */
const FUENTES = { renovacion: 'Renovación', upsell: 'Upsell', conversion: 'Conversión', cuota: 'Cuota' };
const PROGRAMAS = { AL: 'Ace Learners', RR: 'Residency Roadmap', SI: 'SI' };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** Un cobro de otro mes que cerró otro closer y se paga en este (`heredada`). */
const grupoDe = (s) => (s.heredada ? `De ${MESES[Number((s.date || '').slice(5, 7)) - 1] || 'otro mes'} · eran de ${s.closer}` : '');
const fecha = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '—');

/** Las filas del detalle de comisiones de `p` (de Payroll) y la regla que las explica. */
export const comisionDe = (p, payroll) => {
    const d = payroll?.[p.clave];
    if (!d) return null;
    // Dari cobra Fulfillment y Triage (ADR-W365): `p.parte` abre una sola de las dos partidas.
    const tri = (s) => s.concepto === 'triage';
    const ventas = !p.parte ? d.sales : d.sales.filter((s) => (p.parte === 'triage') === tri(s));
    const ff = ventas.some((s) => s.fuente);
    const rows = [...ventas].sort((a, b) => (!!a.heredada - !!b.heredada) || ((a.date || '') < (b.date || '') ? -1 : 1)).map((s) => ({
        id: s.id, c1: tri(s) && ff ? 'Triage' : ff ? PROGRAMAS[s.programa] || s.programa : fecha(s.date), cli: s.nombre_cliente || '—',
        sub: s.concepto === 'director' || tri(s) ? s.closer : '', tipo: ff && !tri(s) ? FUENTES[s.fuente] || s.fuente : s.tipo_pago || '—',
        pago: r2(s.monto_neto), pct: s.porcentaje, com: r2(s.comision), fuera: !!s.is_excluded_from_payroll,
        sinVerificar: s.verificacion !== 'verified', grupo: grupoDe(s),
    }));
    const pcts = [...new Set(rows.map((r) => r.pct))];
    const conTriage = !!d.desglose?.triage && p.parte !== 'fulfillment';
    const regla = ff ? `según programa y tipo de pago${conTriage ? ` · triage ${pctTxt(d.desglose.triage.porcentaje)}` : ''}`
        : conTriage ? `${pctTxt(d.desglose.triage.porcentaje)} de lo que venden los closers con sus pases`
        : d.desglose ? 'ventas propias y de director' : pcts.length === 1 ? `${pctTxt(pcts[0])} de lo que cobró` : 'según el % de cada mes';
    return { h1: ff ? 'Programa' : 'Fecha', regla, rows };
};

const PanelComision = ({ p, payroll, titulo, onExcluir, editable }) => {
    const [recibo, setRecibo] = useState(false);
    const d = comisionDe(p, payroll);
    if (!d) return <div className="pan cmp"><div className="vacio">Cargando las comisiones…</div></div>;
    const ok = d.rows.filter((r) => !r.fuera);
    return (
        <div className="pan cmp">
            <div className="cmh">
                <div>
                    <div className="fz-pt">Comisiones de {p.n}</div>
                    <div className="cms">{d.rows.length} {d.rows.length === 1 ? 'cobro' : 'cobros'} · {d.regla}</div>
                </div>
                <div className="cmk">
                    <span>Cobrado<b>{verMonto(sum(ok, (r) => r.pago))}</b></span>
                    <span>Comisión<b className="mg">{verMonto(p.com)}</b></span>
                </div>
            </div>
            <div className="dscroll">
                <table className="dt">
                    <thead><tr><th>{d.h1}</th><th>Cliente</th><th>Tipo</th><th className="n">Pagó</th><th className="n">%</th><th className="n">Comisión</th><th className="n" aria-label="Cuenta" /></tr></thead>
                    <tbody>
                        {conTitulos(d.rows).map((r) => (r.titulo ? <tr key={r.id} className="dt-g"><td colSpan={7}>{r.titulo}</td></tr> : (
                            <tr key={`${r.id}-${r.sub}`} className={r.fuera ? 'nul' : ''}>
                                <td>{r.c1}</td>
                                <td>{r.cli}{r.sub ? <small> · {r.sub}</small> : null}</td>
                                <td>{r.tipo}</td>
                                <td className={`n${r.fuera ? ' x' : ''}`} title={r.sinVerificar ? 'Estimado: el pago todavía no está verificado' : undefined}>
                                    {r.fuera ? 'No cuenta' : `${verMonto(r.pago)}${r.sinVerificar ? ' *' : ''}`}
                                </td>
                                <td className="n">{pctTxt(r.pct)}</td>
                                <td className="n">{verMonto(r.com)}</td>
                                <td className="n">
                                    {/* La de otro mes no se saca desde acá: cambiaría una nómina ya pagada. */}
                                    {!r.grupo && <button type="button" className="aj" disabled={!editable}
                                        title={r.fuera ? 'Volver a contar este cobro' : 'Sacar este cobro de la nómina (no llegó o fue impugnado)'}
                                        onClick={() => onExcluir(r.id, !r.fuera)}>{r.fuera ? 'Contar' : 'No cuenta'}</button>}
                                </td>
                            </tr>
                        )))}
                    </tbody>
                </table>
            </div>
            <div className="cmf">
                <span className="cmmsg">{p.comManual ? 'Comisión escrita a mano en Registros › Nómina' : '* estimado: pago sin verificar'}</span>
                <Button variant="primary" icon={<FileText />} onClick={() => setRecibo(true)}>Ver recibo</Button>
            </div>
            {recibo && createPortal(<div className="dc-shell menu-capa"><Recibo p={p} d={d} titulo={titulo} onCerrar={() => setRecibo(false)} /></div>, document.body)}
        </div>
    );
};

export default PanelComision;
