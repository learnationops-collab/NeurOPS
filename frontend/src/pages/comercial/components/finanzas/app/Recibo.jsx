import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download } from 'lucide-react';
import { Button, Modal, ModalHeader } from '../../../../../components/standard';
import { conTitulos, pctTxt, sum } from './modelo';
import { NOTA_RECIBO, descargarRecibo, emitidoEl, pm, resumenDelRecibo } from './reciboPdf';
import './recibo.css';

/**
 * El recibo antes de bajarlo (Mario, 31/12/2026): la misma hoja del PDF, en pantalla, con «Descargar PDF».
 * Se dibuja con HTML y no con el visor del navegador, que en el teléfono no abre un PDF embebido.
 */
const Recibo = ({ p, d, titulo, onCerrar }) => {
    const [bajando, setBajando] = useState(false);
    const ok = d.rows.filter((r) => !r.fuera);
    const { renglones, final } = resumenDelRecibo(p);
    const bajar = async () => {
        setBajando(true);
        try {
            await descargarRecibo(p, d, titulo);
            toast.success('Recibo descargado');
        } catch { toast.error('No se pudo generar el PDF'); }
        setBajando(false);
    };
    return (
        <Modal onClose={onCerrar} labelledBy="rcb-t" className="rcb">
            <ModalHeader title={`Recibo de ${p.n}`} subtitle={titulo} titleId="rcb-t" onClose={onCerrar} />
            <div className="rcb-marco" tabIndex={0} role="region" aria-label="Vista previa del recibo">
                <article className="rcb-hoja">
                    <header>
                        <span className="rcb-marca"><i aria-hidden="true" />LEARNATION</span>
                        <span className="rcb-tit"><b>Recibo de comisiones</b><small>{titulo}</small></span>
                    </header>
                    <div className="rcb-quien">
                        <span><b>{p.n}</b><small>{p.rol} · {d.regla}</small></span>
                        <span><small>Comisión del período</small><strong>{pm(p.com)}</strong></span>
                    </div>
                    <div className="rcb-tabla">
                        <table>
                            <thead><tr><th>{d.h1}</th><th>Cliente</th><th>Tipo</th><th className="n">Pagó</th><th className="n">%</th><th className="n">Comisión</th></tr></thead>
                            <tbody>
                                {conTitulos(d.rows).map((r) => (r.titulo ? <tr key={r.id} className="g"><td colSpan={6}>{r.titulo}</td></tr> : (
                                    <tr key={`${r.id}-${r.sub}`} className={r.fuera ? 'fuera' : ''}>
                                        <td>{r.c1}</td><td>{r.cli}{r.sub ? ` · ${r.sub}` : ''}</td><td>{r.tipo}</td>
                                        <td className="n">{r.fuera ? 'No cuenta' : pm(r.pago)}</td><td className="n">{pctTxt(r.pct)}</td>
                                        <td className="n"><b>{r.fuera ? '-' : pm(r.com)}</b></td>
                                    </tr>
                                )))}
                            </tbody>
                            <tfoot><tr><td /><td>Total</td><td>{ok.length} {ok.length === 1 ? 'cobro' : 'cobros'}</td><td className="n">{pm(sum(ok, (r) => r.pago))}</td><td /><td className="n">{pm(p.com)}</td></tr></tfoot>
                        </table>
                    </div>
                    <div className="rcb-pie">
                        <p>{NOTA_RECIBO}</p>
                        <dl>
                            {renglones.map(([a, b], i) => <div key={`${a}-${i}`}><dt>{a}</dt><dd>{b}</dd></div>)}
                            <div className="fin"><dt>{final[0]}</dt><dd>{final[1]}</dd></div>
                        </dl>
                    </div>
                    <footer><span>{emitidoEl()}</span><span>Learnation · Payroll</span></footer>
                </article>
            </div>
            <div className="rcb-acc">
                <Button onClick={onCerrar}>Cerrar</Button>
                <Button variant="primary" icon={<Download />} onClick={bajar} disabled={bajando}>{bajando ? 'Preparando…' : 'Descargar PDF'}</Button>
            </div>
        </Modal>
    );
};

export default Recibo;
