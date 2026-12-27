// Stats: cuántas agendas entraron, de qué segmento son y si van a closing o triage, cuándo, con quién, de dónde
// vienen, qué nota tienen, dónde se caen en el formulario y qué horarios eligen. Con los leads reales
// (stats/leads.js); en modo local, datos de ejemplo. En la vista de un closer se ve solo lo propio.
// Se actualiza sola: con Stats a la vista el almacén pregunta cada 5 s.

import { useMemo, useState } from 'react';
import { HUMO_MARCA, Icono, Sx } from '../../ui/base';
import { Button, EmptyState, HeaderActions } from '../../../../components/standard';
import { useDatos, usePermisos } from '../../data/hooks';
import { buscar, ord } from '../../core/datos';
import { fmt } from '../../core/util';
import { irA } from '../../ui/navegacion';
import { useAhora } from '../team/semana';
import { useLeads } from './leads';
import { useContar } from './medir';
import Barra from './Barra';
import Comparar from './Comparar';
import FlujoSegmentos from './FlujoSegmentos';
import GraficoAgendas from './GraficoAgendas';
import { Calificacion, Embudo, Grafico, Horarios, PorPersona, Procedencia } from './graficos';
import { embudoDe, enProcedencia } from './clasificar';
import { useEnVivo, useFiltros } from './filtros';
import { casilleros, comparacionDe, fechaCorta, medianoche, rangoDe, serieDe } from './periodo';
import './stats.css';

function Total({ cm, n, antes, comp, dato }) {
    const v = useContar(n), df = n - antes, pc = antes ? df / antes * 100 : null;
    return (
        <Grafico t={cm ? 'Tus agendas' : 'Agendas creadas'} clase="tot">
            <b className="tot-n num" aria-label={n + ' agendas'}>{v}</b>
            {comp && (
                <p className="tot-df">
                    <span className="delta" style={{ '--c': df === 0 ? 'var(--idle)' : df > 0 ? 'var(--success)' : 'var(--error)' }}>
                        <Icono n={df >= 0 ? 'sube' : 'baja'} />{(df > 0 ? '+' : '') + df}{pc != null && ' (' + (pc > 0 ? '+' : '') + fmt(pc, 0) + '%)'}
                    </span>
                    <small>{comp.texto}</small>
                </p>
            )}
            <dl className="tot-l">{dato.map(([k, x]) => <div key={k}><dt>{k}</dt><dd className="num">{x}</dd></div>)}</dl>
        </Grafico>
    );
}

export default function Stats() {
    const { d } = useDatos();
    const { modoCloser: cm } = usePermisos();
    const { st, setEst } = useFiltros();
    const { leads, ejemplo, error } = useLeads();
    const [formElegido, setForm] = useState('');
    const ahora = useAhora();
    useEnVivo();
    const hayEventos = ord(d, 'eventos').length > 0;

    const calc = useMemo(() => {
        if (!leads || !hayEventos) return null;
        const reloj = Math.max(ahora, ...leads.slice(-1).map(l => l.t)), r = rangoDe(st, reloj), comp = comparacionDe(st, r, reloj);
        const mios = leads.filter(l => (cm ? l.closer === cm.id : !st.closer || l.closer === st.closer));
        const elegidos = mios.filter(l => enProcedencia(st.proc, l));
        const act = elegidos.filter(l => l.t >= r.desde && l.t <= r.hasta), ag = act.filter(l => l.agenda);
        // El que se cayó antes de agendar no tiene closer: con una persona elegida, el embudo sigue siendo de todos.
        const caidas = leads.filter(l => l.t >= r.desde && l.t <= r.hasta && enProcedencia(st.proc, l));
        const caidasAntes = comp ? leads.filter(l => l.t >= comp.desde && l.t < comp.hasta && enProcedencia(st.proc, l)) : null;
        const agendas = elegidos.filter(l => l.agenda), hoy0 = medianoche(reloj);
        return {
            r, comp, ag, caidas, caidasAntes, opciones: mios.filter(l => l.agenda), previasGraf: comp ? agendas.filter(l => l.t >= comp.desde && l.t < comp.fin) : [],
            previas: comp ? agendas.filter(l => l.t >= comp.desde && l.t < comp.hasta) : null, hoy: agendas.filter(l => l.t >= hoy0).length,
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [leads, hayEventos, d, ahora, st.periodo, st.desde, st.hasta, st.comp, st.compDesde, st.proc, st.closer, cm]);

    if (!calc) {
        if (!hayEventos) {
            return (
                <EmptyState aura={HUMO_MARCA} icon={<span className="icono-m"><Icono n="chart" s={19} /></span>} title="Sin eventos todavía"
                    action={<Button data-nav="" onClick={() => irA('eventos')}>Ir a Eventos</Button>}>Creá un evento para ver estadísticas.</EmptyState>
            );
        }
        return (
            <EmptyState icon={<span className="icono-m"><Icono n="chart" s={19} /></span>} title={error ? 'No se pudieron traer las estadísticas' : 'Cargando estadísticas…'}>
                {error && 'Revisá la conexión y volvé a entrar a Stats.'}
            </EmptyState>
        );
    }

    const { r, comp, ag, previas, previasGraf, caidas, caidasAntes, opciones, hoy } = calc;
    const dias = casilleros(r, r.porHora ? 'hora' : 'dia'), porDia = serieDe(ag, dias), pico = Math.max(...porDia), mejor = dias[porDia.indexOf(pico)];
    const dato = r.porHora
        ? [['Mejor hora', pico ? mejor.eje + ' · ' + pico : '–'], ['Canceladas', ag.filter(l => l.estado === 'cancelada').length]]
        : [['Hoy', hoy], ['Por día', fmt(ag.length / Math.max(1, dias.length), 1)], ['Mejor día', pico ? fechaCorta(mejor.ini) + ' · ' + pico : '–']];

    // Embudo: un formulario a la vez (el que más leads tiene), con todos los links que lo usan.
    const formDe = l => { const e = buscar(d, 'eventos', l.ev); return e ? e.formulario : ''; };
    const cuenta = {};
    caidas.forEach(l => { const k = formDe(l); if (k) cuenta[k] = (cuenta[k] || 0) + 1; });
    const forms = Object.keys(cuenta).filter(k => buscar(d, 'formularios', k)).sort((a, b) => cuenta[b] - cuenta[a]);
    const form = forms.includes(formElegido) ? formElegido : forms[0];
    const embudoDeForm = ls => embudoDe(buscar(d, 'formularios', form), ls.filter(l => formDe(l) === form), ejemplo);

    return (
        <>
            {ejemplo && <HeaderActions><span className="aviso-ej"><Icono n="alerta" />Datos de ejemplo</span></HeaderActions>}
            <Barra d={d} st={st} setEst={setEst} agendas={opciones} cm={cm}><Comparar st={st} setEst={setEst} r={r} ahora={ahora} /></Barra>
            <div className="est-grid">
                <Total cm={cm} n={ag.length} antes={previas ? previas.length : 0} comp={comp} dato={dato} />
                <Grafico t={cm ? 'Segmentos' : 'Segmentos y sesión'} clase="g-flujo" aura={['var(--fc-violeta)', 'var(--brand-primary)', 'var(--fc-turquesa)', 'var(--brand-navy)']}>
                    <FlujoSegmentos agendas={ag} previas={previas} sinSesion={!!cm} />
                </Grafico>
                <GraficoAgendas d={d} st={st} setEst={setEst} r={r} comp={comp} agendas={ag} previas={previasGraf} cm={cm} />
                {!cm && (
                    <Grafico t="Agendas por persona" clase="g-media" aura={['var(--fc-azul)', 'var(--brand-primary)', 'var(--fc-rosa)', 'var(--brand-navy)']}>
                        <PorPersona d={d} agendas={ag} previas={previas} />
                    </Grafico>
                )}
                <Grafico t="Procedencia" clase={cm ? 'g-media g-media--sola' : 'g-media'} aura={['var(--fc-turquesa)', 'var(--brand-primary)', 'var(--brand-secondary)', 'var(--brand-navy)']}>
                    <Procedencia agendas={ag} previas={previas} />
                </Grafico>
                {!cm && (
                    <>
                        <Grafico t="Calificación por segmento" clase="g-media" aura={['var(--success)', 'var(--brand-primary)', 'var(--fc-turquesa)', 'var(--brand-navy)']}>
                            <Calificacion agendas={ag} previas={previas} />
                        </Grafico>
                        <Grafico t="Embudo" clase="g-media" extra={forms.length > 1 && (
                            <span className="g-der"><Sx sm nav label="Formulario" valor={form} onChange={setForm} opciones={forms.map(k => ({ v: k, n: buscar(d, 'formularios', k).nombre, icono: 'form' }))} /></span>
                        )}>
                            <Embudo key={form} pasos={embudoDeForm(caidas)} antes={caidasAntes && embudoDeForm(caidasAntes)} />
                        </Grafico>
                    </>
                )}
                <Grafico t="Horarios más elegidos" ancho><Horarios agendas={ag} previas={previas} /></Grafico>
            </div>
        </>
    );
}
