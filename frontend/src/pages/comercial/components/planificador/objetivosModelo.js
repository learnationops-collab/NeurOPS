/**
 * Objetivos por equipo (ADR-W550, ADR-W551, ADR-W563): lo que cada uno tiene que lograr por día hábil para
 * que el mes cierre como el escenario. Por semana = 5 días hábiles. Son el último paso: los que se escriben
 * (agendas de Setting por día, de Workshop por semana, ventas por semana, ticket, cuotas por semana) mueven
 * el escenario y el cash. Las agendas de Setting y las llamadas de Closing se reparten en % por persona.
 */
import { repartoPct, tocada } from './modelo';

export const SEMANA = 5;

/** Los campos que se escriben en objetivos (además del % de cada setter y closer: `rep_set_<id>`, `rep_clo_<id>`). */
export const CAMPOS_OBJETIVO = ['ag_set', 'ag_ws', 'ventas_sem', 'ticket', 'cuotas_sem'];
export const esObjetivo = (k) => k.startsWith('rep_') || CAMPOS_OBJETIVO.includes(k);

/** Los closers con su % de las llamadas (ADR-W563). */
const closersDe = (P, pal) => repartoPct(P.closersRep || [], 1, pal, 'rep_clo_').lista;

/** Los objetivos de un día hábil `d` del escenario. `cuotas`: las cuotas por día hábil. */
const deDia = (d, cuotas, ticket) => ({
    setters: d.setters?.lista || [], closers: d.closers || [], mensajesSet: d.mensajesSet, calificados: d.calificados || 0,
    agSet: d.agSet, gastoSet: d.gastoSet,
    leadsWs: d.leadsWs, agWs: d.agWs, gastoWs: d.gastoWs, agOtras: d.agOtras,
    llamadas: d.llamadas, asist: d.asist, ventas: d.ventas, ticket, nuevas: d.nuevas, senasN: d.senasN, cuotas,
});

/** Objetivos de un mes de la Simulación: su día hábil simulado. */
export const objetivosSim = (mes, P, pal) => {
    const e = mes.esc;
    const d = e.dia;
    const n = Math.max(1, e.diasSim || 1);
    const calificados = P.usaCalif ? d.leadsSet * P.califRate : 0;
    return {
        ...deDia({ ...d, mensajesSet: d.leadsSet, calificados, closers: closersDe(P, pal) }, e.cuotaSim / n, d.tasas.ticket),
        dias: n, fuentes: d.agSet + d.agWs > 0 || d.leadsSet + d.leadsWs > 0,
    };
};

/** Objetivos de lo que queda del mes en curso, según la Proyección y sus «¿Y si…?». */
export const objetivosProy = (proy, dias, ajustes) => {
    const r = proy.restoEsc;
    const P = proy.perfil;
    const f = r.fuentes;
    const n = Math.max(1, dias.habRestantes);
    const dia = {
        setters: f.setters, closers: closersDe(P, ajustes), mensajesSet: f.mensajesSet, calificados: f.calificados,
        agSet: f.agSet, gastoSet: f.mensajesSet * P.cplSet,
        leadsWs: f.leadsWs, agWs: f.agWs, gastoWs: f.leadsWs * P.cplWs, agOtras: f.agOtras,
        llamadas: r.agendas / n, asist: r.asist / n, ventas: r.ventas / n, nuevas: r.nuevas / n, senasN: r.senasN / n,
    };
    return {
        ...deDia(dia, r.cuotas / n, tocada(ajustes.ticket) ? Number(ajustes.ticket) : P.ticket),
        dias: n, fuentes: f.hay,
    };
};
