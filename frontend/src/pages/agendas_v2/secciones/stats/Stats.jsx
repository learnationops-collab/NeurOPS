// Stats: agendas, calificación, rankings, embudo y horarios más elegidos, con los leads reales
// (stats/leads.js): los que agendaron y los que dejaron sus datos y se cayeron antes. El embudo arranca
// en «Datos de contacto»: las visitas al link sin datos no se registran. En modo local, datos de ejemplo.
// En vista de closer se ve solo lo propio: sin "No califican" ni los rankings del equipo.
// Período (periodo.js): Hoy, 7/30/90 días o los días del calendario; un solo día se mira por hora.
// Filtros: funnel (un tipo, «Workshop», o uno en particular), evento y closer. En vivo: con Stats a la
// vista el almacén pregunta cada 5 s, y una agenda nueva trae los números al momento.

import { useEffect, useMemo } from 'react';
import { Avatar, HUMO_MARCA, Icono, Sx } from '../../ui/base';
import { ui } from '../../ui/estadoUi';
import { Button, EmptyState, Grid, HeaderActions, IconButton, Kpi } from '../../../../components/standard';
import { almacen, useDatos, usePermisos, useUi } from '../../data/hooks';
import { buscar, closers, colorVar, ord, setters } from '../../core/datos';
import { fmt } from '../../core/util';
import { irA } from '../../ui/navegacion';
import { useCampana } from '../../ui/avisoAgendas';
import { useLeads } from './leads';
import { Embudo, Gauges, Grafico, Linea, MapaHorarios, Ranking, VacioGrafico } from './graficos';
import FiltroPeriodo from './FiltroPeriodo';
import { enFunnel, opcionesFunnel, porCloser, porProcedencia, rangoDe, serieDe } from './periodo';

const EST_DEF = { dias: 30, desde: '', hasta: '', funnel: '', evento: '', closer: '' };

// Color de cada prioridad según su posición (1 = la más alta).
function colorNivel(n) { return ['var(--brand-secondary)', 'var(--warning)', 'var(--info)', 'var(--success)', 'var(--idle)'][Math.max(0, Math.min(4, n - 1))]; }

function contar(ls, fn) {
    const m = {};
    ls.forEach(l => { const k = fn(l); if (k == null) return; m[k] = (m[k] || 0) + 1; });
    return Object.keys(m).map(k => [k, m[k]]).sort((x, y) => y[1] - x[1]);
}
function kp(ls) {
    const ag = ls.filter(l => l.agenda), sc = ag.filter(l => l.score != null);
    return {
        agendas: ag.length, calif: ag.filter(l => l.score != null && l.score >= 7).length, desc: ls.filter(l => l.desc).length,
        prom: sc.length ? sc.reduce((s, l) => s + l.score, 0) / sc.length : null, leads: ls.length,
    };
}

function Delta({ x, y, inv, dec = 0, comparado }) {
    if (x == null || y == null) return <small>sin dato previo</small>;
    const df = x - y, pc = y ? df / y * 100 : 0, bueno = inv ? df <= 0 : df >= 0;
    return (
        <>
            <span className="delta" style={{ '--c': df === 0 ? 'var(--idle)' : bueno ? 'var(--success)' : 'var(--error)' }}>
                <Icono n={df >= 0 ? 'sube' : 'baja'} />{(df >= 0 ? '+' : '') + fmt(df, dec)}{y ? ' (' + (pc >= 0 ? '+' : '') + fmt(pc, 1) + '%)' : ''}
            </span>
            <small>{comparado}</small>
        </>
    );
}

const irAFunnels = () => ui.set({ funnel: {} });

export default function Stats() {
    const { d } = useDatos();
    const estado = useUi();
    // En solo lectura (el setter) los gráficos vacíos no invitan a crear links: eso es configurar.
    const { modoCloser: cm, lectura } = usePermisos();
    const st = { ...EST_DEF, ...(estado.est || {}) };
    const setEst = (parcial) => ui.set(e => ({ est: { ...EST_DEF, ...(e.est || {}), ...parcial } }));

    const { leads, ejemplo, error } = useLeads();
    const hayEventos = ord(d, 'eventos').length > 0;
    const campana = useCampana();

    // En vivo: mientras Stats está a la vista, el almacén pregunta cada 5 s.
    useEffect(() => {
        const a = almacen.adaptador;
        if (a.ritmo) a.ritmo({ rapido: true });
        return () => { if (a.ritmo) a.ritmo({ rapido: false }); };
    }, []);

    const calc = useMemo(() => {
        if (!leads || !hayEventos) return null;
        // Los leads se miden contra el momento actual.
        // eslint-disable-next-line react-hooks/purity
        const ahora = Date.now(), r = rangoDe(st, ahora);
        const filtro = (l) => enFunnel(d, st.funnel, l.ev) && (!st.evento || l.ev === st.evento) && (cm ? l.closer === cm.id : !st.closer || l.closer === st.closer);
        const elegidos = leads.filter(filtro);
        const act = elegidos.filter(l => l.t >= r.desde && l.t < r.hasta);
        const ant = elegidos.filter(l => l.t >= r.antDesde && l.t < r.desde);
        const serie = serieDe(elegidos.filter(l => l.agenda), r);
        return { r, act, ant, a: kp(act), b: kp(ant), ...serie, ag: act.filter(l => l.agenda) };
    }, [leads, hayEventos, d, st.dias, st.desde, st.hasta, st.funnel, st.evento, st.closer, cm]);

    if (hayEventos && !calc) {
        return (
            <EmptyState icon={<span className="icono-m"><Icono n="chart" s={19} /></span>}
                title={error ? 'No se pudieron traer las estadísticas' : 'Cargando estadísticas…'}>
                {error && 'Revisá la conexión y volvé a entrar a Stats.'}
            </EmptyState>
        );
    }
    if (!calc) {
        return (
            <EmptyState aura={HUMO_MARCA} icon={<span className="icono-m"><Icono n="chart" s={19} /></span>} title="Sin eventos todavía"
                action={<Button data-nav="" onClick={() => irA('eventos')}>Ir a Eventos</Button>}>
                Creá un evento para ver estadísticas.
            </EmptyState>
        );
    }

    const { r, act, a, b, serie, serieAnt, etiquetas, ultimo, ag } = calc;
    const dl = (x, y, inv, dec) => <Delta x={x} y={y} inv={inv} dec={dec} comparado={r.comparado} />;
    const kpis = [
        [cm ? 'Tus agendas' : 'Agendas creadas', a.agendas, dl(a.agendas, b.agendas), ['var(--brand-secondary)', 'var(--brand-primary)']],
        ['Calificadas (≥ 7)', a.calif, dl(a.calif, b.calif), ['var(--success)', 'var(--brand-primary)']],
        cm ? null : ['No califican', a.desc, dl(a.desc, b.desc, true), ['var(--error)', 'var(--brand-navy)']],
        [cm ? 'Calificación de tus leads' : 'Calificación promedio', a.prom == null ? '–' : fmt(a.prom, 1), dl(a.prom, b.prom, false, 1), ['var(--info)', 'var(--brand-primary)']],
    ].filter(Boolean);

    const sumA = serie.reduce((x, y) => x + y, 0), mejor = Math.max(0, ...serie);
    const resumen = r.porHora
        ? sumA + ' agendas · mejor hora ' + (mejor ? etiquetas[serie.indexOf(mejor)] + ' (' + mejor + ')' : '–')
        : 'Promedio ' + fmt(sumA / serie.length, 1) + ' por día · mejor día ' + (mejor ? etiquetas[serie.indexOf(mejor)] + ' (' + mejor + ')' : '–');

    const porEv = contar(ag, l => l.ev).map(x => {
        const e = buscar(d, 'eventos', x[0]), f = e && buscar(d, 'funnels', e.funnel);
        return { k: e ? e.nombre : 'Evento borrado', v: x[1], c: f ? colorVar(f.color) : 'var(--idle)', sub: f ? f.nombre : '' };
    });

    const graficoEvento = (
        <Grafico t="Por evento" sub="De dónde salen las agendas" aura={['var(--fc-ambar)', 'var(--brand-primary)', 'var(--brand-secondary)', 'var(--brand-navy)']}>
            <Ranking items={porEv} />
        </Grafico>
    );

    let equipo = null;
    if (!cm) {
        const persona = (x) => {
            const p = buscar(d, 'personas', x[0]);
            return { k: p ? p.nombre : 'Sin asignar', v: x[1], c: p ? colorVar(p.color) : 'var(--idle)', av: p ? <Avatar p={p} clase="avatar--xs" /> : null, sub: p && p.nivel ? 'Top ' + p.nivel : '' };
        };
        const cl = porCloser(d, ag);
        const porOr = porProcedencia(d, ag);
        const porSt = contar(ag, l => l.setter || null);
        const sts = setters(d);
        const porG = {}, tot = [0, 0];
        ag.forEach(l => {
            if (l.score == null) return;
            const g = buscar(d, 'grupos', l.grupo), k = g ? g.id : '-';
            porG[k] = porG[k] || [0, 0]; porG[k][0] += l.score; porG[k][1]++; tot[0] += l.score; tot[1]++;
        });
        const gs = ord(d, 'grupos');
        const gauges = Object.keys(porG).map(k => {
            const g = buscar(d, 'grupos', k), gi = gs.indexOf(g);
            return { k: g ? g.nombre : 'Sin estrategia', v: porG[k][0] / porG[k][1], n: porG[k][1], c: g ? colorNivel(gi + 1) : 'var(--idle)', i: gi < 0 ? 99 : gi };
        }).sort((x, y) => x.i - y.i);

        // Embudo del evento elegido (o el que más leads tiene).
        const evId = st.evento || (contar(act, l => l.ev)[0] || [])[0], e = buscar(d, 'eventos', evId);
        let embudo = null;
        if (e) {
            const fo = buscar(d, 'formularios', e.formulario), qs = fo ? fo.preguntas : [], ls = act.filter(l => l.ev === e.id);
            // Con datos reales se cuenta desde que el lead deja sus datos (las visitas sin datos no quedan).
            const pasos = (ejemplo ? [['Entraron al link', 0, 'link']] : []).concat([['Datos de contacto', 1, 'user']])
                .concat(qs.map((q, j) => [q.titulo || 'Pregunta ' + (j + 1), 2 + j, 'pregunta']))
                .concat([['Calendario', 2 + qs.length, 'calendar'], ['Agendaron', 3 + qs.length, 'check']]);
            const vals = pasos.map(p => ls.filter(l => l.llego >= p[1]).length);
            embudo = (
                <Grafico t={'Embudo · ' + e.nombre} sub={ejemplo ? 'Cuántos leads siguen en cada paso' : 'De los que dejaron sus datos, cuántos siguen en cada paso'} ancho aura={['var(--brand-secondary)', 'var(--brand-primary)', 'var(--error)', 'var(--brand-navy)']}>
                    <Embudo pasos={pasos} vals={vals} />
                </Grafico>
            );
        }

        equipo = (
            <>
                <Grafico t="Setting" sub="Agendas de cada closer" aura={['var(--fc-azul)', 'var(--brand-primary)', 'var(--fc-rosa)', 'var(--brand-navy)']}>
                    <Ranking items={cl.setting.map(persona)} />
                </Grafico>
                {(cl.hayTriage || cl.triage.length > 0) && (
                    <Grafico t="Triage" sub="Agendas de cada persona de triage" aura={['var(--fc-turquesa)', 'var(--brand-primary)', 'var(--fc-violeta)', 'var(--brand-navy)']}>
                        <Ranking items={cl.triage.map(persona)} />
                    </Grafico>
                )}
                <Grafico t="Por procedencia" sub="Funnel y link por el que entraron" aura={['var(--fc-turquesa)', 'var(--brand-primary)', 'var(--brand-secondary)', 'var(--brand-navy)']}>
                    {porOr.length < 2 && !porOr.some(x => x.k.includes(' · '))
                        ? <VacioGrafico icono="link" txt="Todas entraron por el link general." accion={lectura ? null : 'Creá links por procedencia'} onAccion={irAFunnels} />
                        : <Ranking items={porOr} />}
                </Grafico>
                {graficoEvento}
                <Grafico t="Por setter" sub="Quién trajo cada agenda" aura={['var(--fc-violeta)', 'var(--brand-primary)', 'var(--brand-secondary)', 'var(--brand-navy)']}>
                    {!porSt.length
                        ? <VacioGrafico icono="user" txt="Ninguna agenda vino de un setter." accion={lectura ? null : 'Darle un link a cada setter'} onAccion={irAFunnels} />
                        : <Ranking items={porSt.map(x => {
                            const p = sts.find(s => s.nombre === x[0]);
                            return { k: x[0], v: x[1], c: p ? colorVar(p.color) : 'var(--fc-violeta)', av: p ? <Avatar p={p} clase="avatar--xs" /> : null };
                        })} />}
                </Grafico>
                <Grafico t="Calificación por estrategia" sub="Promedio de 0 a 10 de los leads que agendaron" ancho aura={['var(--success)', 'var(--brand-primary)', 'var(--fc-turquesa)', 'var(--brand-navy)']}>
                    <Gauges items={gauges} prom={tot[1] ? tot[0] / tot[1] : null} />
                </Grafico>
                {embudo}
            </>
        );
    }

    return (
        <>
            <HeaderActions>
                <div className="barra">
                    {/* En vivo: el punto late mientras la pantalla se actualiza sola; la campana prende los avisos. */}
                    <span className="est-campana">
                        <IconButton icon={<Icono n={campana.prendido ? 'campana-on' : 'campana'} s={16} />} pressed={campana.prendido} data-nav=""
                            label={campana.prendido ? 'Apagar avisos de agendas nuevas' : 'Avisarme cuando alguien agenda'}
                            data-tip={campana.prendido ? 'En vivo · avisos prendidos|Te avisamos cada vez que alguien agenda. Tocá para apagarlos.' : 'En vivo|Se actualiza sola. Tocá para que te avise cada vez que alguien agenda.'}
                            onClick={campana.alternar} />
                        <i className="est-vivo" aria-hidden="true" />
                    </span>
                    <FiltroPeriodo st={st} onChange={setEst} />
                    {!cm && (
                        <Sx label="Funnel" nav valor={st.funnel} opciones={opcionesFunnel(d)}
                            onChange={v => setEst({ funnel: v, evento: st.evento && !enFunnel(d, v, st.evento) ? '' : st.evento })} />
                    )}
                    <Sx label="Evento" nav valor={st.evento} onChange={v => setEst({ evento: v })}
                        opciones={[{ v: '', n: 'Todos los eventos' }, ...ord(d, 'eventos').filter(e => enFunnel(d, st.funnel, e.id)).map(e => ({ v: e.id, n: e.nombre }))]} />
                    {!cm && (
                        <Sx label="Closer" nav valor={st.closer} onChange={v => setEst({ closer: v })}
                            opciones={[{ v: '', n: 'Todos los closers' }, ...closers(d).map(p => ({ v: p.id, n: p.nombre }))]} />
                    )}
                    {ejemplo && <div className="barra-der"><span className="aviso-ej"><Icono n="alerta" />Datos de ejemplo</span></div>}
                </div>
            </HeaderActions>
            <Grid variant="kpis">
                {kpis.map(k => (
                    <Kpi key={k[0]} label={k[0]} value={k[1]} aura={[k[3][0], k[3][1], k[3][0], 'var(--brand-navy)']}>{k[2]}</Kpi>
                ))}
            </Grid>
            <Grid variant="charts">
                <Grafico t={r.porHora ? 'Agendas por hora' : 'Agendas por día'} sub={resumen} ancho aura={HUMO_MARCA}
                    extra={<span className="leyenda"><span style={{ '--c': 'var(--brand-secondary)' }}><i />{r.porHora ? 'Este día' : 'Este período'}</span><span className="ley-pun"><i />{r.porHora ? 'Día anterior' : 'Período anterior'}</span></span>}>
                    <Linea s={serie} s2={serieAnt} etiquetas={etiquetas} ultimo={ultimo} antes={r.porHora ? 'día anterior' : 'antes'} barras={r.porHora} />
                </Grafico>
                {cm && graficoEvento}
                {equipo}
                <Grafico t="Horarios más elegidos" sub="Cuándo prefieren agendar los leads" ancho aura={HUMO_MARCA}
                    extra={<span className="hc-esc"><span>menos</span><i /><span>más</span></span>}>
                    <MapaHorarios agendas={ag} />
                </Grafico>
            </Grid>
        </>
    );
}
