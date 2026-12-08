import { ArrowRight } from 'lucide-react';
import { fmt, Tip } from './Shared';
import { abrir } from '../../../components/dashboard/MetricaClicable';
import { DESTINOS_CLOSER as D } from './destinos';
import { Panel, PanelCab, Vacio, v } from './PiezasAnalizar';

/**
 * Señas (ADR-W432): en qué terminó cada seña del período, como un punto por seña; la conversión en un anillo, y la
 * plata como un recorrido: lo cobrado en señas → lo que desbloquearon las ventas que arrancaron con una.
 */
const ESTADOS = [
    { key: 'completo', label: 'Pago completo', tone: 'cat-1', destino: 'senas_completo' },
    { key: 'parcial', label: 'Pago parcial', tone: 'cat-2', destino: 'senas_parcial' },
    { key: 'espera', label: 'En espera', tone: 'cat-3', destino: 'senas_espera' },
    { key: 'caida', label: 'Caída', tone: 'cat-4', destino: 'senas_caida' },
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

/** Un monto que abre su lista. */
const Monto = ({ label, valor, ayuda, destino, irA, chico }) => {
    const ir = abrir(irA, destino);
    const Tag = ir ? 'button' : 'div';
    return (
        <Tag className={`sn-monto${ir ? ' tc-ir' : ''}`} {...(ir ? { type: 'button', onClick: ir, 'aria-label': `${label}: ${valor}. Ver la lista` } : {})}>
            <span className="tc-rot">{label}<Tip titulo={label} texto={ayuda} /></span>
            <b className={chico ? 'sn-monto-n sn-monto-n--chico' : 'sn-monto-n'}>{valor}</b>
        </Tag>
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
                            {ESTADOS.map((e) => {
                                const n = senas[e.key] || 0;
                                const ir = n ? abrir(irA, D[e.destino]) : undefined;
                                const Tag = ir ? 'button' : 'div';
                                return (
                                    <Tag key={e.key} className={`tc-pc-parte${ir ? ' tc-ir' : ''}`} style={{ '--c': v(e.tone), opacity: n ? 1 : 0.45 }}
                                        {...(ir ? { type: 'button', onClick: ir, 'aria-label': `${e.label}: ${n}. Ver la lista` } : {})}>
                                        <i aria-hidden="true" />
                                        <span className="tc-pc-parte-nom">{e.label}</span>
                                        <b>{n}</b>
                                        <small>{Math.round((n / total) * 100)}%</small>
                                    </Tag>
                                );
                            })}
                        </div>
                    </div>
                    <div className="sn-flujo">
                        <div className="sn-flujo-par">
                            <Monto label="Cobrado" valor={fmt.money(senas.cobrado)} destino={D.senas_cobrado} irA={irA}
                                ayuda="Cobrado en señas, neto. Ya está dentro del cash collected." />
                            <Monto label="Ticket" valor={fmt.money(senas.ticket)} destino={D.senas_ticket} irA={irA} chico
                                ayuda="Monto promedio de cada seña." />
                        </div>
                        <ArrowRight size={18} className="sn-flecha" aria-hidden="true" />
                        <Monto label="Desbloqueado" valor={fmt.money(senas.desbloqueado)} destino={D.senas_desbloqueado} irA={irA}
                            ayuda="Cash neto de las ventas que arrancaron con una seña." />
                    </div>
                </div>
            )}
        </Panel>
    );
};

export default PanelSenas;
