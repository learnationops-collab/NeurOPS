/**
 * Objetivos por equipo (pedido de Mario, 11/12/2026, ADR-W550): lo que cada uno tiene que lograr por
 * día hábil para que el mes cierre como dice la Proyección o la Simulación. Por semana = 5 días hábiles.
 *
 * Con una meta de cash, los volúmenes (mensajes, agendas, llamadas, ventas, inversión) se escalan para
 * llegar a la meta con las mismas tasas y costos; las cuotas, los otros cobros y lo ya cobrado del mes
 * quedan fijos. El ticket no se escala.
 */
import { tocada } from './modelo';

export const SEMANA = 5;

/** Cuánto hay que escalar los volúmenes para llegar a `meta`. `variable`: el cash que depende de ventas. */
const escalaDe = (meta, cash, variable) => {
    if (!tocada(meta) || !(variable > 0)) return 1;
    return Math.max(0, (Number(meta) - (cash - variable)) / variable);
};

/** Objetivos de un mes de la Simulación: su día hábil simulado, o lo que hace falta para la meta. */
export const objetivosSim = (mes, meta) => {
    const e = mes.esc;
    const d = e.dia;
    const n = Math.max(1, e.diasSim || 1);
    const k = escalaDe(meta, e.cash, (d.nuevas + d.senas) * n);
    return {
        k, dias: n, fuentes: d.agSet + d.agWs > 0 || d.leadsSet + d.leadsWs > 0,
        mensajesSet: d.leadsSet * k, agSet: d.agSet * k, gastoSet: d.gastoSet * k,
        leadsWs: d.leadsWs * k, agWs: d.agWs * k, gastoWs: d.gastoWs * k,
        llamadas: d.llamadas * k, asist: d.asist * k, ventas: d.ventas * k, ticket: d.tasas.ticket,
        nuevas: d.nuevas * k, senasN: d.senasN * k, cuotas: e.cuotaSim / n,
    };
};

/**
 * Objetivos de lo que queda del mes en curso, según la Proyección (con sus «¿Y si…?»): las fuentes, con
 * los mensajes, leads y conversión del «¿Y si…?»; la inversión, con su costo por lead; Closing, con lo
 * que falta del mes por día hábil.
 */
export const objetivosProy = (proy, dias, ajustes, meta) => {
    const r = proy.restoEsc;
    const P = proy.perfil;
    const n = Math.max(1, dias.habRestantes);
    const k = escalaDe(meta, proy.esc.cash, r.nuevas + r.senas);
    const f = r.fuentes;
    const llamadas = (r.agendas / n) * k;
    // Lo de cada fuente es lo del «¿Y si…?» (mensajes × conversión), escalado si hay meta.
    const agSet = f.agSet * k;
    const agWs = f.agWs * k;
    const mensajesSet = f.mensajesSet * k;
    const leadsWs = f.leadsWs * k;
    return {
        k, dias: n, fuentes: f.hay,
        mensajesSet, agSet, gastoSet: mensajesSet * P.cplSet,
        leadsWs, agWs, gastoWs: leadsWs * P.cplWs,
        llamadas, asist: (r.asist / n) * k, ventas: (r.ventas / n) * k,
        ticket: tocada(ajustes.ticket) ? Number(ajustes.ticket) : P.ticket,
        nuevas: (r.nuevas / n) * k, senasN: (r.senasN / n) * k, cuotas: r.cuotas / n,
    };
};
