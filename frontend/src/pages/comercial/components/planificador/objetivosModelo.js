/**
 * Objetivos por equipo (ADR-W550, ADR-W551): lo que cada uno tiene que lograr por día hábil para que el
 * mes cierre como el escenario. Por semana = 5 días hábiles. Son el último paso: los que se escriben
 * (agendas de cada setter por día, de Workshop por semana, ventas por semana, ticket, cuotas por semana)
 * mueven el escenario y el cash; el resto sale de ellos.
 */
import { tocada } from './modelo';

export const SEMANA = 5;

/** Los campos que se escriben en la tabla de objetivos (además de `set_<id>`, uno por setter). */
export const CAMPOS_OBJETIVO = ['ag_set', 'ag_ws', 'ventas_sem', 'ticket', 'cuotas_sem'];
export const esObjetivo = (k) => k.startsWith('set_') || CAMPOS_OBJETIVO.includes(k);

/** Los objetivos de un día hábil `d` del escenario. `cuotas`: las cuotas por día hábil. */
const deDia = (d, cuotas, ticket) => ({
    setters: d.setters?.lista || [], mensajesSet: d.mensajesSet, agSet: d.agSet, gastoSet: d.gastoSet,
    leadsWs: d.leadsWs, agWs: d.agWs, gastoWs: d.gastoWs, agOtras: d.agOtras,
    llamadas: d.llamadas, asist: d.asist, ventas: d.ventas, ticket, nuevas: d.nuevas, senasN: d.senasN, cuotas,
});

/** Objetivos de un mes de la Simulación: su día hábil simulado. */
export const objetivosSim = (mes) => {
    const e = mes.esc;
    const d = e.dia;
    const n = Math.max(1, e.diasSim || 1);
    return {
        ...deDia({ ...d, mensajesSet: d.leadsSet }, e.cuotaSim / n, d.tasas.ticket),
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
        setters: f.setters, mensajesSet: f.mensajesSet, agSet: f.agSet, gastoSet: f.mensajesSet * P.cplSet,
        leadsWs: f.leadsWs, agWs: f.agWs, gastoWs: f.leadsWs * P.cplWs, agOtras: f.agOtras,
        llamadas: r.agendas / n, asist: r.asist / n, ventas: r.ventas / n, nuevas: r.nuevas / n, senasN: r.senasN / n,
    };
    return {
        ...deDia(dia, r.cuotas / n, tocada(ajustes.ticket) ? Number(ajustes.ticket) : P.ticket),
        dias: n, fuentes: f.hay,
    };
};
