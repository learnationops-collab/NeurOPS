import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import FichaLeadModal from '../../../../../components/ficha/FichaLeadModal';
import { verMonto } from './montos';

/**
 * Lo que una persona recibió en su cuenta por transferencia de un cliente (Mario, 04/12/2026): cada pago
 * con la fecha, el cliente, qué pagó, quién lo cargó y el monto, y su ficha para confirmarlo. Es lo que
 * Payroll le descuenta («Recibió»). La marca «transferido a» se corrige en la ficha, sección Pagos.
 */
const fecha = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '—');

const PanelRecibio = ({ p }) => {
    const [ficha, setFicha] = useState(null);
    return (
        <div className="pan cmp">
            <div className="cmh">
                <div>
                    <div className="fz-pt">Lo que recibió {p.n}</div>
                    <div className="cms">Pagos de clientes por transferencia a su cuenta: se le descuentan</div>
                </div>
                <div className="cmk"><span>Recibió<b style={{ color: 'var(--bad)' }}>−{verMonto(p.recibio)}</b></span></div>
            </div>
            <div className="dscroll">
                <table className="dt">
                    <thead><tr><th>Fecha</th><th>Cliente</th><th>Tipo</th><th>Lo cargó</th><th className="n">Monto</th><th className="n" aria-label="Ficha" /></tr></thead>
                    <tbody>
                        {p.recibidos.map((r) => (
                            <tr key={r.id}>
                                <td>{fecha(r.date)}</td>
                                <td>{r.nombre_cliente || '—'}</td>
                                <td>{r.tipo_pago || '—'}</td>
                                <td>{r.cargo || '—'}</td>
                                <td className="n">{verMonto(r.monto)}</td>
                                <td className="n">
                                    {(r.client_id || r.person_uuid) && (
                                        <button type="button" className="aj" onClick={() => setFicha(r)}>Ver ficha</button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {ficha && createPortal(
                <FichaLeadModal clientId={ficha.client_id || null} personUuid={ficha.person_uuid || null} pestanaInicial="hist"
                    seccionInicial="pagos" onCerrar={() => setFicha(null)} />,
                document.body,
            )}
        </div>
    );
};

export default PanelRecibio;
