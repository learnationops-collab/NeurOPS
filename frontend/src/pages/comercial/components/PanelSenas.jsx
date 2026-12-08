import { CheckCircle2, Clock, Coins, PieChart, Ticket, Unlock, XCircle } from 'lucide-react';
import { fmt } from './Shared';
import { abrir } from '../../../components/dashboard/MetricaClicable';
import { DESTINOS_CLOSER as D } from './destinos';
import { Panel, PanelCab, Vacio, v } from './PiezasAnalizar';
import { Fichas } from './MiniGraficos';

/**
 * Señas (ADR-W432): en qué terminó cada seña del período, como un punto por seña; la conversión en un anillo, y la
 * plata en una franja: lo cobrado en señas, su ticket y lo que desbloquearon las ventas que arrancaron con una (ADR-W438).
 */
const ESTADOS = [
    { key: 'completo', label: 'Pago completo', tone: 'cat-1', destino: 'senas_completo', Icono: CheckCircle2 },
    { key: 'parcial', label: 'Pago parcial', tone: 'cat-2', destino: 'senas_parcial', Icono: PieChart },
    { key: 'espera', label: 'En espera', tone: 'cat-3', destino: 'senas_espera', Icono: Clock },
    { key: 'caida', label: 'Caída', tone: 'cat-4', destino: 'senas_caida', Icono: XCircle },
];

const Anillo = ({ pct }) => {
    const r = 30;
    const largo = 2 * Math.PI * r;
    return (
        <svg viewBox="0 0 76 76" className="sn-anillo" aria-hidden="true">
            <circle cx="38" cy="38" r={r} fill="none" stroke="var(--hueco)" strokeWidth="8" />
            {pct > 0 && (
                <circle className="tc-ci-arco" cx="38" cy="38" r={r} fill="none" stroke="var(--success)" strokeWidth="8" strokeLinecap="round"
                    strokeDasharray={largo} transform="rotate(-90 38 38)"
                    style={{ '--largo': largo, strokeDashoffset: largo * (1 - Math.min(pct, 100) / 100) }} />
            )}
        </svg>
    );
};

const PanelSenas = ({ senas, irA }) => {
    const total = senas.total || 0;
    const convertidas = senas.completo + senas.parcial;
    const irTotal = abrir(irA, D.senas_total);
    return (
        <Panel cab={
            <PanelCab titulo="Señas"
                ayuda="Reservas con un pago inicial chico: bloquean un cupo hasta que se completa el pago. Una seña no es una venta; lo que importa es en qué terminó.">
                {irTotal
                    ? <button type="button" className="tc-chip tc-ir" onClick={irTotal} title="Ver las señas del período">{fmt.plural(total, 'seña', 'señas')}</button>
                    : <span className="tc-chip">{fmt.plural(total, 'seña', 'señas')}</span>}
            </PanelCab>
        }>
            {total === 0 ? <Vacio texto="Sin señas en el período." /> : (
                <div className="sn">
                    <div className="sn-arriba">
                        {(() => {
                            const ir = abrir(irA, D.senas_convirtio);
                            const Tag = ir ? 'button' : 'div';
                            return (
                                <Tag className={`sn-conv${ir ? ' tc-ir' : ''}`} title={`${convertidas} de ${total} pasaron a pago completo o parcial`}
                                    {...(ir ? { type: 'button', onClick: ir, 'aria-label': `Convirtió ${fmt.pct(senas.conversion)}. Ver las señas` } : {})}>
                                    <Anillo pct={senas.conversion} />
                                    <span className="sn-conv-c"><b>{senas.conversion == null ? '—' : `${Math.round(senas.conversion)}%`}</b><small>convirtió</small></span>
                                </Tag>
                            );
                        })()}
                        <div className="sn-estados">
                            <div className="tc-pc-barra" aria-hidden="true">
                                {ESTADOS.map(e => senas[e.key] > 0 && <span key={e.key} style={{ flex: senas[e.key], background: v(e.tone) }} />)}
                            </div>
                            {/* Un estado por celda (ADR-W438): el anillo es su parte de las señas. */}
                            <Fichas className="mg-tira--panel" cols={2} items={ESTADOS.map((e) => {
                                const n = senas[e.key] || 0;
                                const pct = Math.round((n / total) * 100);
                                return { clave: e.key, Icono: e.Icono, rot: e.label, color: v(e.tone), base: n || 0, valor: n, pct,
                                    titulo: `${e.label}: ${fmt.plural(n, 'seña', 'señas')}, ${pct}% del total.`, onClick: n ? abrir(irA, D[e.destino]) : undefined };
                            })} />
                        </div>
                    </div>
                    {/* La plata en la franja de los tiles (ADR-W438): lo cobrado en señas, su ticket y lo que desbloquearon. */}
                    <Fichas className="mg-tira--panel" items={[
                        { clave: 'cobrado', Icono: Coins, rot: 'Cobrado', color: v('brand-secondary'), valor: fmt.money(senas.cobrado),
                            titulo: 'Cobrado en señas, neto. Ya está dentro del cash collected.', onClick: abrir(irA, D.senas_cobrado) },
                        { clave: 'ticket', Icono: Ticket, rot: 'Ticket', color: v('brand-secondary-light'), valor: fmt.money(senas.ticket),
                            titulo: 'Monto promedio de cada seña.', onClick: abrir(irA, D.senas_ticket) },
                        { clave: 'desbloqueado', Icono: Unlock, rot: 'Desbloqueado', color: v('success'), valor: fmt.money(senas.desbloqueado),
                            titulo: 'Cash neto de las ventas que arrancaron con una seña.', onClick: abrir(irA, D.senas_desbloqueado) },
                    ]} />
                </div>
            )}
        </Panel>
    );
};

export default PanelSenas;
