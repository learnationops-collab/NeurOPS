import { AlertCircle, CalendarClock, CalendarX, Coins } from 'lucide-react';
import { fmt } from './Shared';
import { abrir } from '../../../components/dashboard/MetricaClicable';
import { DESTINOS_CLOSER as D } from './destinos';
import { Panel, PanelCab, v } from './PiezasAnalizar';
import { Fichas } from './MiniGraficos';

/**
 * Por cobrar a hoy, compacto (ADR-W430; separado de Cash el 09/11/2026): el saldo de las inscripciones vivas,
 * partido en vencido, por vencer y sin cronograma. No es del período: no cambia con las fechas ni compara.
 * El total, la barra partida y las partes en una franja de 2×2; cada cosa abre su lista.
 */
const PARTES = [
    { label: 'Vencido', campo: 'vencido', tone: 'error', Icono: AlertCircle, destino: 'por_cobrar_vencido',
        help: 'Cuotas con vencimiento ya pasado y sin pagar.' },
    { label: 'Por vencer', campo: 'por_vencer', tone: 'info', Icono: CalendarClock, destino: 'por_cobrar_por_vencer',
        help: 'Cuotas con fecha futura: el cronograma normal.' },
    { label: 'Sin cronograma', campo: 'sin_plan', tone: 'warning', Icono: CalendarX, destino: 'por_cobrar_sin_plan',
        help: 'Saldo sin ninguna cuota programada: falta armarle un plan de cobro.' },
];
// Los que solo pagaron la seña: lo que falta es una promesa, no una deuda. Va a la vista, pero fuera del total.
const SENAS = { label: 'Señas', campo: 'senas', tone: 'brand-secondary', Icono: Coins, destino: 'por_cobrar_senas', aparte: true,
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
                {/* Las partes en la franja de los tiles, 2×2 (ADR-W438): el anillo es su parte del total; las señas, aparte, sin %. */}
                <Fichas className="mg-tira--panel" cols={2} items={[...PARTES, SENAS].map((x) => {
                    const monto = porCobrar[x.campo] || 0;
                    return {
                        clave: x.campo, Icono: x.Icono, rot: x.label, color: v(x.tone), base: monto ? undefined : 0, valor: fmt.money(monto),
                        pct: x.aparte ? null : pct(monto),
                        titulo: x.aparte
                            ? `${x.help}${porCobrar.clientes_senas ? ` ${fmt.plural(porCobrar.clientes_senas, 'cliente', 'clientes')}.` : ''}`
                            : `${x.help} ${pct(monto)}% del total.`,
                        onClick: monto ? abrir(irA, D[x.destino]) : undefined,
                    };
                })} />
            </div>
        </Panel>
    );
};

export default PanelPorCobrar;
