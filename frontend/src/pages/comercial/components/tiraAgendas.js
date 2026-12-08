import { fmt } from './Shared';
import { isMomentum } from '../../../utils/momentum';

/**
 * La tira de totales de la tabla Agendas, contada por PERSONA (Mario, 08/12/2026): la 1ª llamada, la
 * 2ª y el seguimiento de un mismo lead son tres agendas pero una sola persona. Personas, presentación y
 * cierre van por persona; el show up se mira aparte en 1ª y en 2ª llamada (cada una sobre su base,
 * ADR-W112: presente, canceló, reprogramó o no show); no show y pendientes siguen siendo agendas.
 * Las Momentum suman como agenda y no entran en ninguna tasa (ADR-W276).
 */
const quienEs = (f) => (f.person_uuid ? `p:${f.person_uuid}` : (f.client_id ? `c:${f.client_id}` : `a:${f.id}`));
const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : null);
const de = (a, b) => `${fmt.num(a)} de ${fmt.num(b)}`;
const segun = (n, uno, varios) => (n === 1 ? uno : varios);

const porPersona = (filas) => {
    const mapa = new Map();
    filas.forEach(f => {
        const k = quienEs(f);
        if (!mapa.has(k)) mapa.set(k, []);
        mapa.get(k).push(f);
    });
    return [...mapa.values()];
};

const ultima = (filas) => filas.reduce((a, b) => ((b.fecha || '') > (a.fecha || '') ? b : a));

const showUp = (filas) => {
    const base = filas.filter(f => f.base_show_up);
    return { asistieron: base.filter(f => f.asistio).length, base: base.length };
};

export const itemsDeAgendas = (lista, def) => {
    const deCierre = lista.filter(f => !isMomentum(f));
    const personas = porPersona(deCierre);
    const asistieron = personas.filter(p => p.some(f => f.asistio));
    const presentadas = asistieron.filter(p => p.some(f => f.presento)).length;
    const conVenta = asistieron.filter(p => p.some(f => f.con_venta)).length;
    const conSena = asistieron.filter(p => p.some(f => f.con_sena) && !p.some(f => f.con_venta)).length;
    const enSeguimiento = personas.filter(p => ultima(p).post_call?.key === 'seguimiento').length;
    const primera = showUp(deCierre.filter(f => (f.tipo_llamada || 'primera') === 'primera'));
    const segunda = showUp(deCierre.filter(f => f.tipo_llamada === 'segunda'));
    const noShow = deCierre.filter(f => f.post_call?.key === 'no_show');
    const noShow2 = noShow.filter(f => f.tipo_llamada === 'segunda').length;
    const pendientes = lista.filter(f => f.post_call?.key === 'pendiente');
    const conRetraso = pendientes.filter(f => f.retraso_dias > 0).length;
    const triage = lista.filter(f => f.es_triage);
    const triageAsistieron = triage.filter(f => f.asistio).length;
    const pasaron = triage.filter(f => f.closing).length;
    const realizadas = lista.filter(f => f.realizada).length;

    return [
        def.pistaDelTotal
            ? { key: 'agendas', label: segun(lista.length, 'agenda', 'agendas'), valor: fmt.num(lista.length),
                color: 'var(--text-on-surface)', hint: def.pistaDelTotal(lista),
                ayuda: 'Las agendas de la lista, con los filtros puestos.' }
            : { key: 'personas', label: segun(personas.length, 'persona', 'personas'), valor: fmt.num(personas.length),
                color: 'var(--text-on-surface)',
                hint: `${fmt.plural(lista.length, 'agenda', 'agendas')} · ${fmt.plural(realizadas, 'realizada', 'realizadas')}`,
                ayuda: 'Cada lead cuenta una vez aunque tenga 1ª llamada, 2ª y seguimiento.' },
        { key: 'show_up', label: 'show up 1ª', valor: fmt.pct(pct(primera.asistieron, primera.base)),
            color: 'var(--success)', hint: de(primera.asistieron, primera.base),
            ayuda: 'Primeras llamadas: se presentaron, sobre las que ya pasaron (presente, canceló, reprogramó o no show).' },
        ...(segunda.base ? [{ key: 'show_up_2', label: 'show up 2ª', valor: fmt.pct(pct(segunda.asistieron, segunda.base)),
            color: 'var(--success)', hint: de(segunda.asistieron, segunda.base),
            ayuda: 'Segundas llamadas: se presentaron, sobre las que ya pasaron (presente, canceló, reprogramó o no show).' }] : []),
        ...(triage.length ? [{ key: 'pasaron', label: 'pasó a closing', valor: fmt.pct(pct(pasaron, triageAsistieron)),
            color: 'var(--info)', hint: `${pasaron} de ${triageAsistieron} que asistieron`,
            ayuda: 'De las llamadas de triage que asistieron, cuántas pasaron a una llamada de closing.' }] : []),
        { key: 'presentacion', label: 'presentación', valor: fmt.pct(pct(presentadas, asistieron.length)),
            color: 'var(--info)', hint: de(presentadas, asistieron.length),
            ayuda: 'Personas a las que se les presentó la oferta, sobre las que se presentaron a alguna llamada.' },
        { key: 'close_rate', label: 'close rate', valor: fmt.pct(pct(conVenta, asistieron.length)),
            color: 'var(--brand-secondary)',
            hint: `${de(conVenta, asistieron.length)}${conSena ? ` · ${fmt.plural(conSena, 'seña', 'señas')}` : ''}`,
            ayuda: 'Personas con venta (pago completo o split pay) sobre las que se presentaron. Una seña no es venta.' },
        { key: 'seguimiento', label: 'seguimiento', valor: fmt.num(enSeguimiento), color: 'var(--warning)',
            ayuda: 'Personas cuya última llamada quedó en seguimiento.' },
        { key: 'no_show', label: 'no show', valor: fmt.num(noShow.length), color: 'var(--error)',
            hint: noShow2 ? `${fmt.num(noShow2)} de 2ª llamada` : null,
            ayuda: 'Agendas a las que el lead no se presentó.' },
        { key: 'pendientes', label: segun(pendientes.length, 'pendiente', 'pendientes'),
            valor: fmt.num(pendientes.length), color: conRetraso ? 'var(--warning)' : 'var(--idle)',
            hint: conRetraso ? `${fmt.num(conRetraso)} con retraso` : 'al día',
            ayuda: 'Agendas que todavía no tienen resultado cargado.' },
    ];
};
