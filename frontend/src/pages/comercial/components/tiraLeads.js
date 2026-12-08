import { fmt } from './Shared';
import { isMomentum } from '../../../utils/momentum';

/**
 * La tira de Mi cartera por lead (ADR-W424). Cuenta sobre TODAS las llamadas de los leads que se ven,
 * con las reglas del dashboard: show up sobre las llamadas que ya pasaron (1ª y 2ª juntas, ADR-W422),
 * presentación y cierre por lead, y el resto por estado final. Sin Momentum (ADR-W276).
 */
const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : null);
const de = (a, b) => `${fmt.num(a)} de ${fmt.num(b)}`;
const segun = (n, uno, varios) => (n === 1 ? uno : varios);

const showUp = (filas) => {
    const base = filas.filter(f => f.base_show_up);
    return { asistieron: base.filter(f => f.asistio).length, base: base.length };
};

export const itemsDeLeads = (leads) => {
    const conLlamadas = leads.map(l => ({ ...l, _llamadas: l._llamadas.filter(f => !isMomentum(f)) }))
        .filter(l => l._llamadas.length);
    const llamadas = conLlamadas.flatMap(l => l._llamadas);
    const asistieron = conLlamadas.filter(l => l._llamadas.some(f => f.asistio));
    const presentadas = asistieron.filter(l => l._llamadas.some(f => f.presento)).length;
    const final = (key) => conLlamadas.filter(l => l.estado_final?.key === key);
    const ventas = final('venta').length;
    const senas = final('sena').length;
    const todas = showUp(llamadas);
    const primera = showUp(llamadas.filter(f => (f.tipo_llamada || 'primera') === 'primera'));
    const segunda = showUp(llamadas.filter(f => f.tipo_llamada === 'segunda'));
    const pendientes = final('pendiente');
    const conRetraso = pendientes.filter(l => l.retraso_dias > 0).length;
    const triage = llamadas.filter(f => f.es_triage);
    const triageAsistieron = triage.filter(f => f.asistio).length;
    const pasaron = triage.filter(f => f.closing).length;

    return [
        { key: 'leads', label: segun(leads.length, 'lead', 'leads'), valor: fmt.num(leads.length),
            color: 'var(--text-on-surface)', hint: fmt.plural(leads.reduce((a, l) => a + l._llamadas.length, 0), 'llamada', 'llamadas'),
            ayuda: 'Cada lead cuenta una vez aunque tenga 1ª llamada, 2ª y seguimiento.' },
        { key: 'show_up', label: 'show up', valor: fmt.pct(pct(todas.asistieron, todas.base)), color: 'var(--success)',
            hint: segunda.base ? `1ª ${de(primera.asistieron, primera.base)} · 2ª ${de(segunda.asistieron, segunda.base)}`
                : de(todas.asistieron, todas.base),
            ayuda: 'Llamadas a las que el lead se presentó, sobre las que ya pasaron (presente, canceló, reprogramó o no show). 1ª y 2ª juntas.' },
        ...(triage.length ? [{ key: 'pasaron', label: 'pasó a closing', valor: fmt.pct(pct(pasaron, triageAsistieron)),
            color: 'var(--info)', hint: `${pasaron} de ${triageAsistieron} que asistieron`,
            ayuda: 'De las llamadas de triage que asistieron, cuántas pasaron a una llamada de closing.' }] : []),
        { key: 'presentacion', label: 'presentación', valor: fmt.pct(pct(presentadas, asistieron.length)),
            color: 'var(--info)', hint: de(presentadas, asistieron.length),
            ayuda: 'Leads a los que se les presentó la oferta, sobre los que se presentaron a alguna llamada.' },
        { key: 'close_rate', label: 'close rate', valor: fmt.pct(pct(ventas, asistieron.length)), color: 'var(--brand-secondary)',
            hint: senas ? `con señas ${fmt.pct(pct(ventas + senas, asistieron.length))}` : de(ventas, asistieron.length),
            ayuda: 'Leads con venta (pago completo o split pay) sobre los que se presentaron. Una seña no es venta.' },
        ...(senas ? [{ key: 'senas', label: segun(senas, 'seña', 'señas'), valor: fmt.num(senas), color: 'var(--warning)',
            ayuda: 'Leads que dejaron una seña y todavía no completaron el pago.' }] : []),
        { key: 'seguimiento', label: 'seguimiento', valor: fmt.num(final('seguimiento').length), color: 'var(--warning)',
            ayuda: 'Leads cuya última llamada quedó en seguimiento.' },
        { key: 'no_show', label: 'no show', valor: fmt.num(final('no_show').length), color: 'var(--error)',
            ayuda: 'Leads que no se presentaron a su última llamada.' },
        { key: 'pendientes', label: segun(pendientes.length, 'pendiente', 'pendientes'), valor: fmt.num(pendientes.length),
            color: conRetraso ? 'var(--warning)' : 'var(--idle)', hint: conRetraso ? `${fmt.num(conRetraso)} con retraso` : 'al día',
            ayuda: 'Leads cuya última llamada todavía no tiene resultado cargado.' },
    ];
};
