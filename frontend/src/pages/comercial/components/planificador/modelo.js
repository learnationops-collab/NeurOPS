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
 * Los ajustes («¿Y si…?») multiplican lo que falta: más agendas, mejor show up, close rate o ticket.
 *
 * ## Simulación (los meses que vienen)
 *
 * Un día hábil del escenario, de las palancas al resultado:
 *
 *   Setting:  inversión ÷ costo por lead → leads → calificados → agendas
 *   Workshop: inversión ÷ costo por lead → leads → agendas
 *   Otras:    agendas
 *        ↓ las agendas de Closing siguen a la suma de las tres (tope: lo que atienden los closers)
 *   show up → presentación → cierre → ventas (+ señas que se convierten) → ticket → new cash
 *   + señas + cuotas del mes + el resto → cash → comisiones y lo que queda
 *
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
        convSet: div(s.ag_set, usaCalif ? s.calificados : s.leads_set),
        cplWs: div(s.gasto_ws, s.leads_ws),
        convWs: div(s.ag_ws, s.leads_ws),
        costoAgenda: div(s.gasto_set + s.gasto_ws, s.ag_set + s.ag_ws),
        closers,
        agendasPorCloser: div(ritmo.agendas, closers),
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

/** Los ajustes de «¿Y si…?» sobre lo que falta: cada uno multiplica desde su paso hacia abajo. */
const conAjustes = (resto, perfil, ajustes) => {
    const ra = razon(ap(ajustes.agendas, resto.agendas), resto.agendas);
    const rs = razon(tasa(ajustes.show_up, perfil.showUp), perfil.showUp);
    const rc = razon(tasa(ajustes.close_rate, perfil.closeRate), perfil.closeRate);
    const rt = razon(ap(ajustes.ticket, perfil.ticket), perfil.ticket);
    const asist = resto.asist * ra * rs;
    return {
        ...resto, agendas: resto.agendas * ra, asist, pres: resto.pres * ra * rs,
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

/** Un día hábil del escenario. `holgura`: capacidad libre de los closers (0.2 = un 20% más). */
export const diaSim = (P, pal = {}, holgura = 0.2) => {
    const r = P.ritmo;
    const gastoSet = ap(pal.gasto_set, r.gasto_set);
    const cplSet = ap(pal.cpl_set, P.cplSet);
    const leadsFluyen = cplSet > 0 ? gastoSet / cplSet : r.leads_set * razon(gastoSet, r.gasto_set);
    const leadsSet = ap(pal.leads_set, leadsFluyen);
    const califRate = tasa(pal.calif, P.califRate);
    const calificados = leadsSet * califRate;
    const convSet = ap(tocada(pal.conv_set) ? Number(pal.conv_set) / 100 : null, P.convSet);
    const agSet = r.leads_set > 0 ? (P.usaCalif ? calificados : leadsSet) * convSet : r.ag_set;

    const gastoWs = ap(pal.gasto_ws, r.gasto_ws);
    const cplWs = ap(pal.cpl_ws, P.cplWs);
    const leadsWs = ap(pal.leads_ws, cplWs > 0 ? gastoWs / cplWs : r.leads_ws * razon(gastoWs, r.gasto_ws));
    const convWs = ap(tocada(pal.conv_ws) ? Number(pal.conv_ws) / 100 : null, P.convWs);
    const agWs = r.leads_ws > 0 ? leadsWs * convWs : r.ag_ws;
    const agOtras = ap(pal.ag_otras, r.ag_otras);

    const altaBase = r.ag_set + r.ag_ws + r.ag_otras;
    const alta = agSet + agWs + agOtras;
    const pedidas = ap(pal.agendas, r.agendas * razon(alta, altaBase));
    const closers = ap(pal.closers, P.closers);
    const tope = P.closers > 0 ? closers * ap(pal.prod_closers, P.agendasPorCloser) * (1 + holgura) : Infinity;
    const agendas = Math.min(pedidas, tope);

    const showUp = tasa(pal.show_up, P.showUp);
    const asist = agendas * P.asistPorAgenda * razon(showUp, P.showUp);
    const presRate = tasa(pal.presentacion, P.presRate);
    const pres = asist * presRate;
    const cierre = tasa(pal.cierre, P.cierre);
    const senaRate = tasa(pal.senas, P.senaRate);
    const senasN = asist * senaRate;
    const convSenas = tasa(pal.conv_senas, P.convSenas);
    // Las señas que se convierten de más (o de menos) que lo habitual para esa asistencia suman ventas.
    const senasBase = r.agendas * P.asistPorAgenda * P.senaRate;
    const ventas = Math.max(0, pres * cierre + senasN * convSenas - asist * P.senaRate * P.convSenas);
    const ticket = ap(pal.ticket, P.ticket);
    const nuevas = ventas * P.cashPorVenta * razon(ticket, P.ticket);
    const senas = senasBase > 0 ? r.cash_senas * (senasN / senasBase) : senasN * P.montoSena;
    return {
        gastoSet, gastoWs, gasto: gastoSet + gastoWs, leadsSet, calificados, leadsWs, leads: leadsSet + leadsWs,
        agSet, agWs, agOtras, alta, agendas, asist, pres, ventas, senasN, nuevas, senas, otros: r.otros,
        sinAtender: Math.max(0, pedidas - agendas),
        tasas: { showUp, presRate, cierre, senaRate, convSenas, califRate, ticket, cplSet, cplWs },
    };
};

const SUMABLES = ['gastoSet', 'gastoWs', 'gasto', 'leadsSet', 'calificados', 'leadsWs', 'leads', 'agSet', 'agWs',
    'agOtras', 'alta', 'agendas', 'asist', 'pres', 'ventas', 'senasN', 'nuevas', 'senas', 'otros', 'sinAtender'];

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
        cplCalif: m.calificados > 0 && m.gastoSet > 0 ? m.gastoSet / m.calificados : null,
        costoAgenda: m.agSet + m.agWs > 0 && m.gasto > 0 ? m.gasto / (m.agSet + m.agWs) : null,
    };
};

/**
 * Los meses simulados: `[{...mes, base, esc}]`. El mes en curso suma lo que ya pasó y simula solo lo
 * que falta; los siguientes, el mes entero. Las cuotas de cada mes son el promedio de los últimos
 * tres (o el valor de su palanca).
 */
export const simular = (datos, P, meses, palancas, holgura) => {
    const dBase = diaSim(P, {}, holgura);
    const dEsc = diaSim(P, palancas, holgura);
    const hecho = ventanaDe(datos, 'mes');
    const cuotas = promedioDe(historiaDe(datos, 'cash_cuotas'));
    const yaMes = hecho ? {
        gastoSet: hecho.s.gasto_set, gastoWs: hecho.s.gasto_ws, gasto: hecho.s.gasto_set + hecho.s.gasto_ws,
        leadsSet: hecho.s.leads_set, calificados: hecho.s.calificados, leadsWs: hecho.s.leads_ws,
        leads: hecho.s.leads_set + hecho.s.leads_ws, agSet: hecho.s.ag_set, agWs: hecho.s.ag_ws,
        agOtras: hecho.s.ag_otras, alta: hecho.s.ag_set + hecho.s.ag_ws + hecho.s.ag_otras,
        agendas: hecho.s.agendas, asist: hecho.p.asistieron, pres: hecho.p.presentaciones, ventas: hecho.p.ventas,
        senasN: hecho.p.senas, nuevas: hecho.s.cash_nuevas, senas: hecho.s.cash_senas,
        otros: Math.max(0, hecho.s.cash - hecho.s.cash_nuevas - hecho.s.cash_cuotas - hecho.s.cash_senas),
        cuotas: hecho.s.cash_cuotas,
    } : null;
    const mes = (m, dia, pal) => {
        const ya = m.actual && yaMes ? yaMes : {};
        const suma = Object.fromEntries(SUMABLES.map(k => [k, (ya[k] || 0) + dia[k] * (m.actual ? m.restantes : m.habiles)]));
        const cuotaBase = m.actual ? cuotas.resto : cuotas.total;
        // La palanca de cuotas es el monto de un mes entero: al mes en curso le toca su parte.
        const cuota = tocada(pal.cuotas) ? Number(pal.cuotas) * razon(cuotaBase, cuotas.total) : cuotaBase;
        return cerrarMes({ ...suma, cuotas: (ya.cuotas || 0) + cuota }, P);
    };
    return { meses: meses.map(m => ({ ...m, base: mes(m, dBase, {}), esc: mes(m, dEsc, palancas) })),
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
