/**
 * Objetivos por equipo (ADR-W550, ADR-W551): lo que cada uno tiene que lograr por día hábil para que el
 * mes cierre como el escenario. Por semana = 5 días hábiles. Son el último paso: los que se escriben
 * (agendas de cada setter por día, de Workshop por semana, ventas por semana, ticket, cuotas por semana)
 * mueven el escenario y el cash; el resto sale de ellos.
 *
 * `ajusteAMeta` da los objetivos redondos que llegan a una meta de cash con las mismas tasas.
 */
import { tocada } from './modelo';

export const SEMANA = 5;

/** Los campos que se escriben en la tabla de objetivos (además de `set_<id>`, uno por setter). */
export const CAMPOS_OBJETIVO = ['ag_set', 'ag_ws', 'ventas_sem', 'ticket', 'cuotas_sem'];
export const esObjetivo = (k) => k.startsWith('set_') || CAMPOS_OBJETIVO.includes(k);

/** Un objetivo redondo, al más cercano: por día, de a medio; por semana, entero. */
const redondo = (v, porSemana) => {
    if (!(v > 0)) return 0;
    return porSemana ? Math.round(v) : Math.round(v * 2) / 2;
};

/** Cuánto hay que escalar el cash que depende de ventas para llegar a `meta`. null sin meta. */
const escalaDe = (meta, cash, variable) => {
    if (!tocada(meta) || !(variable > 0)) return null;
    return Math.max(0, (Number(meta) - (cash - variable)) / variable);
};

/** Los objetivos de un día hábil `d` del escenario. `cuotas`: las cuotas por día hábil. */
const deDia = (d, cuotas, ticket) => ({
    setters: d.setters?.lista || [], mensajesSet: d.mensajesSet, agSet: d.agSet, gastoSet: d.gastoSet,
    leadsWs: d.leadsWs, agWs: d.agWs, gastoWs: d.gastoWs, agOtras: d.agOtras,
    llamadas: d.llamadas, asist: d.asist, ventas: d.ventas, ticket, nuevas: d.nuevas, senasN: d.senasN, cuotas,
});

/** Objetivos de un mes de la Simulación: su día hábil simulado. */
export const objetivosSim = (mes, meta) => {
    const e = mes.esc;
    const d = e.dia;
    const n = Math.max(1, e.diasSim || 1);
    return {
        ...deDia({ ...d, mensajesSet: d.leadsSet }, e.cuotaSim / n, d.tasas.ticket),
        dias: n, fuentes: d.agSet + d.agWs > 0 || d.leadsSet + d.leadsWs > 0,
        cash: e.cash, k: escalaDe(meta, e.cash, (d.nuevas + d.senas) * n),
    };
};

/** Objetivos de lo que queda del mes en curso, según la Proyección y sus «¿Y si…?». */
export const objetivosProy = (proy, dias, ajustes, meta) => {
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
        dias: n, fuentes: f.hay, cash: proy.esc.cash, k: escalaDe(meta, proy.esc.cash, r.nuevas + r.senas),
    };
};

/**
 * Los objetivos redondos para llegar a la meta: las agendas de Setting (por setter, si hay) y de Workshop
 * crecen lo que hace falta para que, con otras fuentes fijas, las ventas den la meta. Las ventas quedan
 * libres (salen de las agendas). `{campo: valor}` en las unidades de la tabla.
 */
export const ajusteAMeta = (o) => {
    if (o.k === null) return {};
    const fuentes = o.agSet + o.agWs;
    if (!(fuentes > 0)) return {};
    const k = Math.max(0, (o.k * (fuentes + o.agOtras) - o.agOtras) / fuentes);
    const cambios = { ventas_sem: null, ag_ws: redondo(o.agWs * SEMANA * k, true) };
    if (o.setters.length) o.setters.filter(x => x.valor > 0).forEach(x => { cambios[x.clave] = redondo(x.valor * k, false); });
    else cambios.ag_set = redondo(o.agSet * k, false);
    return cambios;
};
