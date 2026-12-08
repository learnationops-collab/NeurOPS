import { fmt } from './Shared';
import { abrir } from '../../../components/dashboard/MetricaClicable';
import { DESTINOS_CLOSER as D } from './destinos';
import { Panel, PanelCab, v } from './PiezasAnalizar';

/**
 * Por cobrar a hoy, compacto (ADR-W430; separado de Cash el 09/11/2026): el saldo de las inscripciones vivas,
 * partido en vencido, por vencer y sin cronograma. No es del período: no cambia con las fechas ni compara.
 * El total, la barra partida y una fila por parte; cada cosa abre su lista.
 */
const PARTES = [
    { label: 'Vencido', campo: 'vencido', tone: 'error', destino: 'por_cobrar_vencido',
        help: 'Cuotas con vencimiento ya pasado y sin pagar.' },
    { label: 'Por vencer', campo: 'por_vencer', tone: 'info', destino: 'por_cobrar_por_vencer',
        help: 'Cuotas con fecha futura: el cronograma normal.' },
    { label: 'Sin cronograma', campo: 'sin_plan', tone: 'warning', destino: 'por_cobrar_sin_plan',
        help: 'Saldo sin ninguna cuota programada: falta armarle un plan de cobro.' },
];
// Los que solo pagaron la seña: lo que falta es una promesa, no una deuda. Va a la vista, pero fuera del total.
const SENAS = { label: 'Señas', campo: 'senas', tone: 'cat-4', destino: 'por_cobrar_senas', aparte: true,
    help: 'Lo que falta pagar de quienes solo dejaron la seña. Lo cobra quien la tomó, al cerrar la venta: no suma al total.' };

const PanelPorCobrar = ({ porCobrar, irA, className }) => {
    const total = porCobrar.total || 0;
    const pct = (x) => (total ? Math.round((x / total) * 100) : 0);
    const irTotal = abrir(irA, D.por_cobrar);
    const Total = irTotal ? 'button' : 'div';
    return (
        <Panel id="p-por-cobrar" className={className} cab={
            <PanelCab titulo="Por cobrar"
                ayuda="El precio que negoció cada cliente menos lo que ya pagó, a hoy: no cambia con el período. Las señas van aparte: son una promesa, no una deuda.">
                <span className="tc-chip">a hoy</span>
            </PanelCab>
        }>
            <div className="tc-pc">
                <Total className={`tc-pc-total${irTotal ? ' tc-ir' : ''}`}
                    {...(irTotal ? { type: 'button', onClick: irTotal, 'aria-label': `Por cobrar: ${fmt.money(total)}. Ver todos los saldos` } : {})}>
                    <b className="tc-cash-n">{fmt.money(total)}</b>
                    {porCobrar.clientes > 0 && <span className="tc-cash-sub">{fmt.plural(porCobrar.clientes, 'cliente', 'clientes')}</span>}
                </Total>
                <div className="tc-pc-chips">
                    {porCobrar.clientes_vencido > 0 && (
                        <span className="tc-chip tc-chip--dn" title="Clientes con al menos una cuota vencida">{porCobrar.clientes_vencido} con cuota vencida</span>
                    )}
                </div>
                {total > 0 && (
                    <div className="tc-pc-barra">
                        {PARTES.map(x => porCobrar[x.campo] > 0 && (
                            <button key={x.campo} type="button" onClick={abrir(irA, D[x.destino])} style={{ flex: porCobrar[x.campo], '--c': v(x.tone) }}
                                title={`${x.label}: ${fmt.money(porCobrar[x.campo])} (${pct(porCobrar[x.campo])}%)`}
                                aria-label={`${x.label}: ${fmt.money(porCobrar[x.campo])}, ${pct(porCobrar[x.campo])}%. Ver la lista`} />
                        ))}
                    </div>
                )}
                <div className="tc-pc-partes">
                    {[...PARTES, SENAS].map((x) => {
                        const ir = porCobrar[x.campo] ? abrir(irA, D[x.destino]) : undefined;
                        const Tag = ir ? 'button' : 'div';
                        return (
                            <Tag key={x.campo} className={`tc-pc-parte${ir ? ' tc-ir' : ''}${x.aparte ? ' tc-pc-parte--aparte' : ''}`}
                                style={{ '--c': v(x.tone), opacity: porCobrar[x.campo] ? 1 : 0.45 }} title={x.help}
                                {...(ir ? { type: 'button', onClick: ir } : {})}>
                                <i aria-hidden="true" />
                                <span className="tc-pc-parte-nom">{x.label}</span>
                                <b>{fmt.money(porCobrar[x.campo])}</b>
                                <small>{x.aparte ? (porCobrar.clientes_senas || '') : `${pct(porCobrar[x.campo])}%`}</small>
                            </Tag>
                        );
                    })}
                </div>
            </div>
        </Panel>
    );
};

export default PanelPorCobrar;
