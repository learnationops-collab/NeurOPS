import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Download } from 'lucide-react';
import { Button, Modal, ModalHeader } from '../../../../../components/standard';
import { conTitulos, pctTxt, sum } from './modelo';
import { verTexto } from './montos';
import { NOTA_RECIBO, archivoDelRecibo, descargarRecibo, emitidoEl, pm, resumenDelRecibo } from './reciboPdf';
import './recibo.css';

/** Con los montos ocultos la hoja se tapa; el PDF que se baja sale siempre completo. */
const ver = (n) => verTexto(pm(n));

/** La hoja A4 del recibo, igual al PDF que se descarga. */
const Hoja = ({ p, d, titulo }) => {
    const ok = d.rows.filter((r) => !r.fuera);
    const { renglones, final } = resumenDelRecibo(p);
    return (
        <article className="rcb-hoja">
            <header>
                <span className="rcb-marca"><i aria-hidden="true" />LEARNATION</span>
                <span className="rcb-tit"><b>Recibo de comisiones</b><small>{titulo}</small></span>
            </header>
            <div className="rcb-quien">
                <span><b>{p.n}</b><small>{p.rol} · {d.regla}</small></span>
                <span><small>Comisión del período</small><strong>{ver(p.com)}</strong></span>
            </div>
            <div className="rcb-tabla">
                <table>
                    <thead><tr><th>{d.h1}</th><th>Cliente</th><th>Tipo</th><th className="n">Pagó</th><th className="n">%</th><th className="n">Comisión</th></tr></thead>
                    <tbody>
                        {conTitulos(d.rows).map((r) => (r.titulo ? <tr key={r.id} className="g"><td colSpan={6}>{r.titulo}</td></tr> : (
                            <tr key={`${r.id}-${r.sub}`} className={r.fuera ? 'fuera' : ''}>
                                <td>{r.c1}</td><td>{r.cli}{r.sub ? ` · ${r.sub}` : ''}</td><td>{r.tipo}</td>
                                <td className="n">{r.fuera ? 'No cuenta' : ver(r.pago)}</td><td className="n">{pctTxt(r.pct)}</td>
                                <td className="n"><b>{r.fuera ? '-' : ver(r.com)}</b></td>
                            </tr>
                        )))}
                    </tbody>
                    <tfoot><tr><td /><td>Total</td><td>{ok.length} {ok.length === 1 ? 'cobro' : 'cobros'}</td><td className="n">{ver(sum(ok, (r) => r.pago))}</td><td /><td className="n">{ver(p.com)}</td></tr></tfoot>
                </table>
            </div>
            <div className="rcb-pie">
                <p>{NOTA_RECIBO}</p>
                <dl>
                    {renglones.map(([a, b], i) => <div key={`${a}-${i}`}><dt>{a}</dt><dd>{verTexto(b)}</dd></div>)}
                    <div className="fin"><dt>{final[0]}</dt><dd>{verTexto(final[1])}</dd></div>
                </dl>
            </div>
            <footer><span>{emitidoEl()}</span><span>Learnation · Payroll</span></footer>
        </article>
    );
};

const quieto = () => document.documentElement.dataset.liviano === 'si' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Lo que tarda en desplegarse (recibo.css); después queda la hoja sola.
const DESPLIEGUE = 1500;

/** La hoja doblada en tres, como una carta: se abre un pliegue y después el otro. Es solo para mirar. */
const Pliegues = (props) => {
    const tercio = (i) => <div className="rcb-frente"><div style={{ top: `${-100 * i}%` }}><Hoja {...props} /></div></div>;
    return (
        <div className="rcb-pliegues" aria-hidden="true" inert="">
            <div className="rcb-pl">{tercio(0)}</div>
            <div className="rcb-pl rcb-pl2">
                {tercio(1)}
                <div className="rcb-dorso"><span className="rcb-marca"><i />LEARNATION</span></div>
                <div className="rcb-pl rcb-pl3">{tercio(2)}<div className="rcb-dorso" /></div>
            </div>
        </div>
    );
};

/**
 * El recibo antes de bajarlo (Mario, 31/12/2026): se abre como un PDF, la hoja A4 se despliega y desde la barra
 * se descarga. Se dibuja con HTML y no con el visor del navegador, que en el teléfono no abre un PDF embebido.
 */
const Recibo = ({ p, d, titulo, onCerrar }) => {
    const [bajando, setBajando] = useState(false);
    const [plegado, setPlegado] = useState(() => !quieto());
    useEffect(() => {
        if (!plegado) return undefined;
        const t = setTimeout(() => setPlegado(false), DESPLIEGUE);
        return () => clearTimeout(t);
    }, [plegado]);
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
            <ModalHeader flush icon={<span className="rcb-pdf" aria-hidden="true">PDF</span>} title={archivoDelRecibo(p, titulo)} titleId="rcb-t" onClose={onCerrar}
                actions={<Button variant="primary" icon={<Download />} onClick={bajar} disabled={bajando}>{bajando ? 'Preparando…' : 'Descargar'}</Button>} />
            <div className="rcb-marco" tabIndex={0} role="region" aria-label="Vista previa del recibo">
                <div className={`rcb-pliego${plegado ? ' plegado' : ''}`}>
                    <Hoja p={p} d={d} titulo={titulo} />
                    {plegado && <Pliegues p={p} d={d} titulo={titulo} />}
                </div>
            </div>
        </Modal>
    );
};

export default Recibo;
