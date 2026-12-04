import React from 'react';
import { money } from './app/modelo';
import { Numero } from './app/piezas';
import './nucleo.css';

/**
 * Lo de arriba de Diferencias (Mario, 04/12/2026): cuánto llegó de verdad a los bancos, cuánto se reportó
 * y la diferencia, en grande y después de comisiones; debajo de cada cifra, la misma antes de comisiones.
 * Las dos barras comparan lo que llegó con lo reportado. Los números vienen de `conciliacion_service._nucleo`.
 */
const conSigno = (v) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${money(Math.abs(v))}`);
const tonoDe = (v) => (v == null || Math.abs(v) < 1 ? 'ok' : v < 0 ? 'mal' : 'aviso');

const Cifra = ({ rotulo, valor, antes, clase = '', signo = false }) => (
    <div className={`nuc-c ${clase}`}>
        <span>{rotulo}</span>
        {valor == null ? <b>—</b> : <Numero valor={valor} dec={2} signo={signo} />}
        <small>Antes de comisiones <b>{signo ? conSigno(antes) : antes == null ? '—' : money(antes)}</b></small>
    </div>
);

const NucleoDiferencias = ({ nucleo }) => {
    if (!nucleo) return null;
    if (!nucleo.con_csv) {
        return <section className="nuc nuc--vacio">Subí los CSV de Stripe y Hotmart del período para comparar.</section>;
    }
    const { real, reportado, diferencia } = nucleo;
    const mx = Math.max(1, real.neto || 0, reportado.neto || 0);
    const tono = tonoDe(diferencia.neto);
    return (
        <section className="nuc">
            <div className="nuc-fila">
                <Cifra rotulo="Llegó a los bancos" valor={real.neto} antes={real.bruto} clase="nuc-c--real" />
                <Cifra rotulo="Se reportó" valor={reportado.neto} antes={reportado.bruto} />
                <Cifra rotulo={tono === 'ok' ? 'Diferencia · cuadra' : 'Diferencia'} valor={diferencia.neto}
                    antes={diferencia.bruto} clase={`nuc-c--dif nuc--${tono}`} signo />
            </div>
            <div className="nuc-barras" aria-hidden="true">
                <div className="nuc-b nuc-b--real"><span>Llegó</span><i style={{ width: `${(real.neto / mx) * 100}%` }} /></div>
                <div className="nuc-b"><span>Reportado</span><i style={{ width: `${(reportado.neto / mx) * 100}%`, '--d': '.12s' }} /></div>
            </div>
            <p className="nuc-pie">
                Llegó: pasarelas {money(real.pasarelas)} · transferencias {money(real.transferencias)}.
                {' '}Reportado: {reportado.ventas} ventas, con la comisión estimada ({money(reportado.comision)}) descontada.
            </p>
        </section>
    );
};

export default NucleoDiferencias;
