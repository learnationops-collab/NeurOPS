import React from 'react';
import { verMonto } from './app/montos';
import { Numero } from './app/piezas';
import './nucleo.css';

/**
 * Lo de arriba de Diferencias (Mario, 04/12/2026): cuánto llegó de verdad a los bancos, cuánto se reportó
 * y la diferencia, en grande y después de comisiones; debajo de cada cifra, la misma antes de comisiones.
 * Las dos barras comparan lo que llegó con lo reportado; debajo, lo conciliado y lo que falta. Los números vienen de `conciliacion_service._nucleo`.
 */
const conSigno = (v) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${verMonto(Math.abs(v))}`);
const tonoDe = (v) => (v == null || Math.abs(v) < 1 ? 'ok' : v < 0 ? 'mal' : 'aviso');

const Cifra = ({ rotulo, valor, antes, clase = '', signo = false }) => (
    <div className={`nuc-c ${clase}`}>
        <span>{rotulo}</span>
        {valor == null ? <b>—</b> : <Numero valor={valor} dec={2} signo={signo} />}
        <small>Antes de comisiones <b>{signo ? conSigno(antes) : antes == null ? '—' : verMonto(antes)}</b></small>
    </div>
);

/**
 * Cuánto ya se concilió y cuánto falta (Mario, 04/12/2026): cada fila cuenta por lo que movió (lo de bancos,
 * o lo de equipo si no llegó), antes de comisiones. Conciliada = coincide o ya se resolvió.
 */
const avance = (filas) => {
    const monto = (f) => (f.movimientos.length ? f.ingresado : f.reportado) || 0;
    const listas = filas.filter((f) => f.estado === 'coincide' || f.revisada);
    const faltan = filas.filter((f) => f.estado !== 'coincide' && !f.revisada);
    const suma = (l) => l.reduce((t, f) => t + monto(f), 0);
    const de = (estado) => suma(faltan.filter((f) => f.estado === estado));
    return { listo: suma(listas), nListo: listas.length, falta: suma(faltan), nFalta: faltan.length,
        bancos: de('sin_reportar'), equipo: de('sin_ingreso'), distintos: de('monto_distinto') };
};

const Avance = ({ filas }) => {
    const a = avance(filas);
    const total = a.listo + a.falta;
    const pct = total ? Math.round((a.listo / total) * 100) : 100;
    const partes = [a.bancos && `en bancos sin equipo ${verMonto(a.bancos)}`, a.equipo && `en equipo sin bancos ${verMonto(a.equipo)}`,
        a.distintos && `montos distintos ${verMonto(a.distintos)}`].filter(Boolean);
    return (
        <div className="nuc-av">
            <div className="nuc-av-c nuc-av-c--ok">
                <span>Conciliado</span><b>{verMonto(a.listo)}</b>
                <small>{a.nListo} de {a.nListo + a.nFalta} · {pct}%</small>
            </div>
            <div className="nuc-av-c nuc-av-c--falta">
                <span>Falta conciliar</span><b>{verMonto(a.falta)}</b>
                <small>{a.nFalta} {a.nFalta === 1 ? 'pendiente' : 'pendientes'}{partes.length ? ` · ${partes.join(' · ')}` : ''}</small>
            </div>
            <div className="nuc-av-barra" role="img" aria-label={`${pct}% conciliado`}>
                <i style={{ flex: a.listo || 0.0001 }} /><i style={{ flex: a.falta, '--d': '.15s' }} />
            </div>
        </div>
    );
};

const NucleoDiferencias = ({ nucleo, filas = [] }) => {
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
            {filas.length > 0 && <Avance filas={filas} />}
            <p className="nuc-pie">
                Llegó: pasarelas {verMonto(real.pasarelas)} · transferencias {verMonto(real.transferencias)}.
                {' '}Reportado: {reportado.ventas} ventas, con la comisión estimada ({verMonto(reportado.comision)}) descontada.
            </p>
        </section>
    );
};

export default NucleoDiferencias;
