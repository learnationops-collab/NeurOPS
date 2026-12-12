/**
 * Modelo del Planificador (11/12/2026, ADR-W547): matemática pura, sin React ni red.
 *
 * No hay fórmulas de negocio nuevas. Las tasas son las de Analizar (por persona, ADR-W421): show up =
 * se presentaron ÷ llamadas que ya pasaron; presentación = presentaciones ÷ se presentaron; cierre =
 * ventas ÷ presentaciones; close rate = ventas ÷ se presentaron (con señas: ventas + señas). El dinero
 * va en neto y partido en ventas nuevas, cuotas, señas y el resto (renovaciones, upsells).
 *
 * ## Proyección (el mes en curso)
 *
 * Lo que ya pasó hasta ayer es real. Lo que falta sale de un PERFIL (el ritmo por día hábil y las tasas
 * de una ventana: el mes, 30 o 90 días) o, en «Tendencia», del pronóstico entrenado del backend. Las
 * cuotas que faltan son el promedio de lo que se cobró en el resto del mes en los últimos tres meses.
 * Los ajustes («¿Y si…?») multiplican lo que falta: más mensajes o leads, mejor % que agenda en cada
 * fuente, show up, close rate o ticket (ADR-W550).
 *
 * ## Simulación (los meses que vienen)
 *
 * Un día hábil del escenario, de las palancas al resultado (pedido de Mario, 11/12/2026):
 *
 *   Inversión del mes, repartida entre Setting y Workshop
 *   Setting:  inversión ÷ costo por lead → leads → % que agenda → agendas por día
 *   Workshop: inversión ÷ costo por lead → leads → % que agenda → agendas por semana
 *   Otras fuentes: agendas por día
 *        ↓ la suma son las llamadas del día (sin tope por closers: las que haya se atienden)
 *   show up → presentación → cierre → ventas (+ señas que se convierten) → ticket → new cash
 *   + señas + cuotas del mes + el resto → cash → comisiones y lo que queda
 *
 * Las agendas de una fuente se pueden fijar directo: entonces el % que agenda pasa a ser el que da.
  * Una palanca sin valor está mantenida en la base; con valor, lo reemplaza.
 */
import { div, historiaDe, promedioDe, ventanaDe } from './series';

export const tocada = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
const ap = (v, base) => (tocada(v) ? Math.max(0, Number(v)) : base);
const tasa = (v, base) => Math.min(1, ap(tocada(v) ? Number(v) / 100 : null, base));
const razon = (nuevo, base) => (base > 0 ? nuevo / base : 1);

/** Cuántas señas resueltas (convertidas o caídas) terminaron en venta. null sin ninguna resuelta. */
export const conversionDeSenas = (senas) => {
    if (!senas) return null;
    const resueltas = senas.total - senas.espera;
    return resueltas > 0 ? (senas.completo + senas.parcial) / resueltas : null;
};

/** El perfil de una ventana: ritmo por día hábil y tasas. null si no tiene días hábiles. */
export const perfilDe = (v, datos) => {
    if (!v || v.habiles < 1) return null;
    const { s, p } = v;
    const ritmo = Object.fromEntries(Object.entries(s).map(([k, x]) => [k, x / v.habiles]));
    const otros = Math.max(0, s.cash - s.cash_nuevas - s.cash_cuotas - s.cash_senas);
    const closers = v.closers || datos.closers || 0;
    const usaCalif = s.calificados > 0;
    const altaS = s.ag_set + s.ag_ws + s.ag_otras;
    return {
        clave: v.clave, habiles: v.habiles, ritmo: { ...ritmo, otros: otros / v.habiles }, s, p,
        showUp: div(s.asistieron, s.base),
        // Personas que se presentan por cada agenda de Closing: junta el show up y las reagendas.
        asistPorAgenda: div(p.asistieron, s.agendas),
        presRate: div(p.presentaciones, p.asistieron),
        cierre: div(p.ventas, p.presentaciones),
        closeRate: div(p.ventas, p.asistieron),
        senaRate: div(p.senas, p.asistieron),
        closeSenas: div(p.ventas + p.senas, p.asistieron),
        ticket: v.ticket ?? div(s.cash_nuevas, p.ventas),
        cashPorVenta: p.ventas > 0 ? s.cash_nuevas / p.ventas : (v.ticket || 0),
        cashSenaPorAsist: div(s.cash_senas, p.asistieron),
        montoSena: s.n_senas > 0 ? s.cash_senas / s.n_senas : (datos.senas?.ticket || 0),
        convSenas: conversionDeSenas(datos.senas) ?? 0,
        cplSet: div(s.gasto_set, s.leads_set),
        califRate: div(s.calificados, s.leads_set),
        cplCalif: div(s.gasto_set, s.calificados),
        usaCalif,
        convSet: div(s.ag_set, s.leads_set),
        cplWs: div(s.gasto_ws, s.leads_ws),
        convWs: div(s.ag_ws, s.leads_ws),
        costoAgenda: div(s.gasto_set + s.gasto_ws, s.ag_set + s.ag_ws),
        closers,
        // Las llamadas de la Simulación son la suma de las agendas por fuente (fecha de alta). Se
        // presentan por cada una tantas personas como en la ventana; sin Marketing, por agenda de Closing.
        sinFuentes: altaS === 0,
        asistPorAlta: altaS > 0 ? div(p.asistieron, altaS) : div(p.asistieron, s.agendas),
        comisiones: datos.comisiones,
    };
};

/** La ventana que usa cada base. El mes cae a los últimos 14 días si lleva menos de 3 hábiles. */
export const perfilDeBase = (datos, clave) => {
    if (clave === 'mes') {
        const mes = ventanaDe(datos, 'mes');
        if (mes && mes.habiles >= 3) return { perfil: perfilDe(mes, datos), respaldo: false };
        return { perfil: perfilDe(ventanaDe(datos, '14'), datos), respaldo: true };
    }
    return { perfil: perfilDe(ventanaDe(datos, clave), datos), respaldo: false };
};

const PARTES = ['nuevas', 'cuotas', 'senas', 'otros'];
const total = (x) => PARTES.reduce((a, k) => a + (x[k] || 0), 0);

/** Lo que ya pasó en el mes: cash por parte y el embudo, con las personas de Analizar. */
export const hechoDelMes = (datos) => {
    const mes = ventanaDe(datos, 'mes');
    if (!mes) {
        return { nuevas: 0, cuotas: 0, senas: 0, otros: 0, cash: 0, leads: 0, agendas: 0, asist: 0, pres: 0,
            ventas: 0, senasN: 0, gasto: 0 };
    }
    const { s, p } = mes;
    const otros = Math.max(0, s.cash - s.cash_nuevas - s.cash_cuotas - s.cash_senas);
    return {
        nuevas: s.cash_nuevas, cuotas: s.cash_cuotas, senas: s.cash_senas, otros, cash: s.cash,
        leads: s.leads_set + s.leads_ws, agendas: s.agendas, asist: p.asistieron, pres: p.presentaciones,
        ventas: p.ventas, senasN: p.senas, gasto: s.gasto_set + s.gasto_ws,
    };
};

/** Lo que falta del mes sin ajustes, con su error por parte (para el rango). */
const restoBase = (datos, modo, perfil, dias, cuotas) => {
    const hr = dias.habRestantes;
    const f = datos.pronostico || {};
    const conTendencia = modo === 'tendencia';
    const de = (clave, ritmo) => {
        const pr = f[clave];
        if (conTendencia && pr) return [pr.resto, pr.error / 100];
        return [ritmo, pr?.ritmo ? pr.ritmo.error / 100 : 0.3];
    };
    const [agRitmo, eAg] = de('agendas', perfil.ritmo.agendas * hr);
    // Las llamadas que ya están en el calendario son el piso de las agendas que faltan.
    const agendas = Math.max(agRitmo, datos.en_calendario?.agendas || 0);
    const factorPersona = div(perfil.p.asistieron, perfil.s.asistieron) || 1;
    const asistRitmo = agendas * perfil.asistPorAgenda;
    const asist = conTendencia && f.asistieron ? f.asistieron.resto * factorPersona : asistRitmo;
    const [ventas, eVentas] = de('ventas', asist * perfil.closeRate);
    const [senasN] = de('senas', asist * perfil.senaRate);
    const [nuevas, eNuevas] = de('cash_nuevas', asist * perfil.closeRate * perfil.cashPorVenta);
    const [senas, eSenas] = de('cash_senas', asist * perfil.cashSenaPorAsist);
    return {
        agendas, asist, pres: Math.max(ventas, asist * perfil.presRate), ventas, senasN,
        leads: (perfil.ritmo.leads_set + perfil.ritmo.leads_ws) * hr,
        gasto: (perfil.ritmo.gasto_set + perfil.ritmo.gasto_ws) * hr,
        nuevas, senas, cuotas: cuotas.resto, otros: perfil.ritmo.otros * hr,
        error: { agendas: eAg, ventas: eVentas, nuevas: eNuevas, senas: eSenas, cuotas: cuotas.error, otros: 0.4 },
    };
};

/**
 * Las agendas por día hábil de cada fuente con los «¿Y si…?» de la Proyección: Setting = mensajes ×
 * % que agenda; Workshop = leads × % que agenda (los leads se marcan por semana). Sin tocar nada dan
 * las de la base. `hay`: la ventana tiene agendas por fuente (Marketing cargado).
 */
export const fuentesProy = (perfil, ajustes = {}) => {
    const rt = perfil.ritmo;
    const mensajesSet = ap(ajustes.mensajes_set, rt.leads_set);
    const convSet = tasa(ajustes.conv_set, perfil.convSet || 0);
    const leadsWs = tocada(ajustes.leads_ws) ? Math.max(0, Number(ajustes.leads_ws)) / 5 : rt.leads_ws;
    const convWs = tasa(ajustes.conv_ws, perfil.convWs || 0);
    const agSet = rt.leads_set > 0 ? mensajesSet * convSet : rt.ag_set;
    const agWs = rt.leads_ws > 0 ? leadsWs * convWs : rt.ag_ws;
    const altaBase = rt.ag_set + rt.ag_ws + rt.ag_otras;
    return {
        mensajesSet, convSet, agSet, leadsWs, convWs, agWs, agOtras: rt.ag_otras,
        alta: agSet + agWs + rt.ag_otras, altaBase, hay: altaBase > 0,
    };
};

/**
 * Los ajustes de «¿Y si…?» sobre lo que falta: cada uno multiplica desde su paso hacia abajo. Las
 * agendas cambian en la misma proporción que las agendas por fuente (mensajes y % que agenda); sin
 * Marketing, con la palanca de agendas que faltan.
 */
const conAjustes = (resto, perfil, ajustes) => {
    const fuentes = fuentesProy(perfil, ajustes);
    const ra = fuentes.hay ? razon(fuentes.alta, fuentes.altaBase) : razon(ap(ajustes.agendas, resto.agendas), resto.agendas);
    const rs = razon(tasa(ajustes.show_up, perfil.showUp), perfil.showUp);
    const rc = razon(tasa(ajustes.close_rate, perfil.closeRate), perfil.closeRate);
    const rt = razon(ap(ajustes.ticket, perfil.ticket), perfil.ticket);
    const asist = resto.asist * ra * rs;
    return {
        ...resto, fuentes, agendas: resto.agendas * ra, asist, pres: resto.pres * ra * rs,
        ventas: resto.ventas * ra * rs * rc, senasN: resto.senasN * ra * rs,
        nuevas: resto.nuevas * ra * rs * rc * rt, senas: resto.senas * ra * rs,
        cuotas: ap(ajustes.cuotas, resto.cuotas),
    };
};

const sumarLados = (hecho, resto) => ({
    nuevas: hecho.nuevas + resto.nuevas, cuotas: hecho.cuotas + resto.cuotas, senas: hecho.senas + resto.senas,
    otros: hecho.otros + resto.otros, cash: hecho.cash + total(resto),
    leads: hecho.leads + resto.leads, agendas: hecho.agendas + resto.agendas, asist: hecho.asist + resto.asist,
    pres: hecho.pres + resto.pres, ventas: hecho.ventas + resto.ventas, senasN: hecho.senasN + resto.senasN,
    gasto: hecho.gasto + resto.gasto,
});

/**
 * El cierre del mes en curso. `modo`: 'mes', '30', '90' (ritmo de esa ventana) o 'tendencia'.
 * Devuelve lo hecho, lo que falta y el total, sin ajustes (`base`) y con ellos (`esc`), y el rango.
 */
export const proyectarMes = (datos, dias, modo, ajustes = {}) => {
    const { perfil, respaldo } = perfilDeBase(datos, modo === 'tendencia' ? '30' : modo);
    if (!perfil) return null;
    const historia = historiaDe(datos, 'cash_cuotas');
    const cuotas = promedioDe(historia);
    const hecho = hechoDelMes(datos);
    const resto = restoBase(datos, modo, perfil, dias, cuotas);
    const restoEsc = conAjustes(resto, perfil, ajustes);
    const base = sumarLados(hecho, resto);
    const esc = sumarLados(hecho, restoEsc);
    // El rango del total: los errores de cada parte no se suman enteros (unos compensan a otros).
    const sigma = Math.sqrt(PARTES.reduce((a, k) => a + (restoEsc[k] * resto.error[k]) ** 2, 0));
    const anterior = ventanaDe(datos, 'anterior');
    return {
        perfil, respaldo, hecho, resto, restoEsc, base, esc, cuotas, historia,
        rango: { bajo: Math.max(hecho.cash, esc.cash - sigma), alto: esc.cash + sigma },
        anterior: anterior ? { cash: anterior.s.cash, ventas: anterior.p.ventas, perfil: perfilDe(anterior, datos) } : null,
        movido: Object.values(ajustes).some(tocada),
    };
};

/** Días hábiles de un mes promedio: la inversión se marca por mes y el modelo anda por día hábil. */
export const HAB_MES = 21.75;

/** Un día hábil del escenario. Ver el docstring del módulo. */
export const diaSim = (P, pal = {}, hab = HAB_MES) => {
    const r = P.ritmo;
    const gastoBase = r.gasto_set + r.gasto_ws;
    const inversion = ap(pal.inversion, gastoBase * HAB_MES);
    const split = tocada(pal.split_set) ? Math.min(1, Math.max(0, Number(pal.split_set) / 100))
        : (gastoBase > 0 ? r.gasto_set / gastoBase : 1);
    // La inversión es del mes entero: se reparte entre los días hábiles de ese mes.
    const gastoSet = (inversion / hab) * split;
    const gastoWs = (inversion / hab) * (1 - split);

    const cplSet = ap(pal.cpl_set, P.cplSet);
    const leadsSet = cplSet > 0 ? gastoSet / cplSet : r.leads_set * razon(gastoSet, r.gasto_set);
    const agSetFlujo = r.leads_set > 0 ? leadsSet * tasa(pal.conv_set, P.convSet) : r.ag_set * razon(gastoSet, r.gasto_set);
    const agSet = tocada(pal.ag_set) ? Math.max(0, Number(pal.ag_set)) : agSetFlujo;

    const cplWs = ap(pal.cpl_ws, P.cplWs);
    const leadsWs = cplWs > 0 ? gastoWs / cplWs : r.leads_ws * razon(gastoWs, r.gasto_ws);
    const agWsFlujo = r.leads_ws > 0 ? leadsWs * tasa(pal.conv_ws, P.convWs) : r.ag_ws * razon(gastoWs, r.gasto_ws);
    // Las de Workshop se marcan por semana (el taller es semanal).
    const agWs = tocada(pal.ag_ws) ? Math.max(0, Number(pal.ag_ws)) / 5 : agWsFlujo;
    const agOtras = ap(pal.ag_otras, P.sinFuentes ? r.agendas : r.ag_otras);
    const llamadas = agSet + agWs + agOtras;

    const showUp = tasa(pal.show_up, P.showUp);
    const asist = llamadas * P.asistPorAlta * razon(showUp, P.showUp);
    const pres = asist * tasa(pal.presentacion, P.presRate);
    const cierre = tasa(pal.cierre, P.cierre);
    const senaRate = tasa(pal.senas, P.senaRate);
    const senasN = asist * senaRate;
    const convSenas = tasa(pal.conv_senas, P.convSenas);
    // Las señas que se convierten de más (o de menos) que lo habitual para esa asistencia suman ventas.
    const ventas = Math.max(0, pres * cierre + senasN * convSenas - asist * P.senaRate * P.convSenas);
    const ticket = ap(pal.ticket, P.ticket);
    const nuevas = ventas * P.cashPorVenta * razon(ticket, P.ticket);
    // El cash de señas sigue a cuántas señas se dejan, contra las de la base (personas por día hábil).
    const senasNBase = (P.p.asistieron / P.habiles) * P.senaRate;
    const senas = senasNBase > 0 && r.cash_senas > 0 ? r.cash_senas * (senasN / senasNBase) : senasN * P.montoSena;
    return {
        inversion, split, gastoSet, gastoWs, gasto: gastoSet + gastoWs, leadsSet, leadsWs, leads: leadsSet + leadsWs,
        agSet, agWs, agOtras, alta: llamadas, agendas: llamadas, llamadas, asist, pres, ventas, senasN, nuevas, senas,
        otros: r.otros, tasas: { showUp, cierre, senaRate, convSenas, ticket, cplSet, cplWs },
    };
};

const SUMABLES = ['gastoSet', 'gastoWs', 'gasto', 'leadsSet', 'leadsWs', 'leads', 'agSet', 'agWs',
    'agOtras', 'alta', 'agendas', 'asist', 'pres', 'ventas', 'senasN', 'nuevas', 'senas', 'otros'];

const cerrarMes = (m, P) => {
    const cash = m.nuevas + m.senas + m.otros + m.cuotas;
    const comCloser = cash * P.comisiones.closers;
    const comSetter = cash * div(m.agSet, m.alta) * P.comisiones.setters;
    return {
        ...m, cash, comCloser, comSetter, comisiones: comCloser + comSetter,
        queda: cash - m.gasto - comCloser - comSetter,
        closeRate: div(m.ventas, m.asist), closeSenas: div(m.ventas + m.senasN, m.asist),
        ticket: div(m.nuevas, m.ventas), roas: m.gasto > 0 ? m.nuevas / m.gasto : null,
        cac: m.ventas > 0 && m.gasto > 0 ? m.gasto / m.ventas : null,
        costoAgenda: m.agSet + m.agWs > 0 && m.gasto > 0 ? m.gasto / (m.agSet + m.agWs) : null,
    };
};

/**
 * Los meses simulados: `[{...mes, base, esc}]`. El mes en curso suma lo que ya pasó y simula solo lo
 * que falta; los siguientes, el mes entero. Las cuotas de cada mes son el promedio de los últimos
 * tres (o el valor de su palanca).
 */
export const simular = (datos, P, meses, palancas) => {
    const dBase = diaSim(P, {});
    const dEsc = diaSim(P, palancas);
    const hecho = ventanaDe(datos, 'mes');
    const cuotas = promedioDe(historiaDe(datos, 'cash_cuotas'));
    const yaMes = hecho ? {
        gastoSet: hecho.s.gasto_set, gastoWs: hecho.s.gasto_ws, gasto: hecho.s.gasto_set + hecho.s.gasto_ws,
        leadsSet: hecho.s.leads_set, leadsWs: hecho.s.leads_ws,
        leads: hecho.s.leads_set + hecho.s.leads_ws, agSet: hecho.s.ag_set, agWs: hecho.s.ag_ws,
        agOtras: P.sinFuentes ? hecho.s.agendas : hecho.s.ag_otras,
        alta: P.sinFuentes ? hecho.s.agendas : hecho.s.ag_set + hecho.s.ag_ws + hecho.s.ag_otras,
        agendas: P.sinFuentes ? hecho.s.agendas : hecho.s.ag_set + hecho.s.ag_ws + hecho.s.ag_otras,
        asist: hecho.p.asistieron, pres: hecho.p.presentaciones, ventas: hecho.p.ventas,
        senasN: hecho.p.senas, nuevas: hecho.s.cash_nuevas, senas: hecho.s.cash_senas,
        otros: Math.max(0, hecho.s.cash - hecho.s.cash_nuevas - hecho.s.cash_cuotas - hecho.s.cash_senas),
        cuotas: hecho.s.cash_cuotas,
    } : null;
    const mes = (m, pal) => {
        const dia = diaSim(P, pal, m.habiles || HAB_MES);
        const ya = m.actual && yaMes ? yaMes : {};
        const suma = Object.fromEntries(SUMABLES.map(k => [k, (ya[k] || 0) + dia[k] * (m.actual ? m.restantes : m.habiles)]));
        const cuotaBase = m.actual ? cuotas.resto : cuotas.total;
        // La palanca de cuotas es el monto de un mes entero: al mes en curso le toca su parte.
        const cuota = tocada(pal.cuotas) ? Number(pal.cuotas) * razon(cuotaBase, cuotas.total) : cuotaBase;
        // `dia`, `diasSim` y `cuotaSim`: la parte simulada del mes, para los objetivos por día y semana.
        return { ...cerrarMes({ ...suma, cuotas: (ya.cuotas || 0) + cuota }, P),
            dia, diasSim: m.actual ? m.restantes : m.habiles, cuotaSim: cuota };
    };
    return { meses: meses.map(m => ({ ...m, base: mes(m, {}), esc: mes(m, palancas) })),
        dia: { base: dBase, esc: dEsc }, cuotas };
};

/** Qué hace falta para llegar a `meta` de cash en un mes del escenario, con sus tasas. */
export const paraLlegar = (m, meta) => {
    if (!tocada(meta) || !(m.nuevas > 0)) return null;
    const fijo = m.cuotas + m.otros;
    const k = Math.max(0, (Number(meta) - fijo) / (m.nuevas + m.senas));
    return { k, ventas: m.ventas * k, asist: m.asist * k, agendas: m.agendas * k, leads: m.leads * k,
        gasto: m.gasto * k, falta: Number(meta) - m.cash };
};

export const variacion = (base, esc) => ({
    abs: esc - base, pct: Math.abs(base) > 1e-9 ? ((esc - base) / Math.abs(base)) * 100 : null,
});
