import api from '../../../../services/api';
import { fmt } from '../Shared';

/** Los reportes diarios de closers y setters para la dirección (ADR-W692): el pedido y cómo se lee cada uno. */
const RUTA = { closer: 'closer-reports', setter: 'setter-reports' };
const rutaDe = (r) => `/public/${RUTA[r.rol]}/${r.id}`;

const pedirRol = async (rol, { desde, hasta }) => {
    const pagina = (page) => api.get(`/public/${RUTA[rol]}`, { params: { page, per_page: 100, start_date: desde, end_date: hasta } })
        .then((r) => r.data);
    const primera = await pagina(1);
    const resto = await Promise.all(Array.from({ length: Math.max(0, (primera.pages || 1) - 1) }, (_, i) => pagina(i + 2)));
    return [primera, ...resto].flatMap((p) => p.reports)
        .map((r) => ({ ...r, rol, clave: `${rol}-${r.id}`, persona: r.closer_name || r.setter_name, persona_id: r.closer_id || r.setter_id }));
};

export const pedirReportes = async (rango) => {
    const [closers, setters] = await Promise.all([pedirRol('closer', rango), pedirRol('setter', rango)]);
    return [...closers, ...setters];
};
export const eliminarReporte = (r) => api.delete(rutaDe(r));
export const reenviarReporte = (r) => api.post(`${rutaDe(r)}/resend-discord`);
export const corregirReporte = (r, datos) => api.put(rutaDe(r), datos);
export const rutaDeTarjeta = (r) => `/api${rutaDe(r)}/preview`;

/** [{ fecha, reportes }] del más nuevo al más viejo; dentro del día, por nombre. */
export const porDia = (reportes) => {
    const dias = new Map();
    reportes.forEach((r) => { if (!dias.has(r.date)) dias.set(r.date, []); dias.get(r.date).push(r); });
    return [...dias].sort(([a], [b]) => (a < b ? 1 : -1))
        .map(([fecha, lista]) => ({ fecha, reportes: lista.sort((a, b) => (a.persona || '').localeCompare(b.persona || '')) }));
};

const suma = (r, claves) => claves.reduce((t, k) => t + (r[k] || 0), 0);
const llamadas = (r, que) => suma(r, [`first_call_${que}`, `second_call_${que}`]);
const COBROS = ['pif', 'split', 'deposit', 'installment', 'renewal', 'upsell'];

const leerCloser = (r) => ({
    resumen: [
        [llamadas(r, 'scheduled'), 'llamada', 'llamadas'], [llamadas(r, 'attended'), 'se presentó', 'se presentaron'],
        [suma(r, ['pif_count', 'split_count']), 'venta', 'ventas'],
        [fmt.money(suma(r, COBROS.map((c) => `${c}_cash_collected`))), 'cobrado', 'cobrado'],
    ],
    detalle: [
        ['Cupos', r.slots], ['Confirmaciones', r.confirmations_done], ['Ofertas', r.offers_made],
        ['No show', llamadas(r, 'no_show')], ['Reagendadas', llamadas(r, 'rescheduled')], ['Canceladas', llamadas(r, 'canceled')],
        ['Señas', r.deposit_count], ['Cuotas', r.installment_count], ['Renovaciones', r.renewal_count], ['Upsells', r.upsell_count],
        ['Seguimientos enviados', r.follow_ups_sent], ['Seguimientos respondidos', r.follow_ups_replied],
        ['Seguimientos cerrados', r.follow_ups_closed], ['Recuperaciones', r.recoveries_contacted], ['Referidos', r.referrals_sourced],
    ],
    textos: [['Lo que salió bien', r.reflection_victory], ['Lo que se puede mejorar', r.reflection_opportunity]],
});

const leerSetter = (r) => {
    const v2 = r.v2;
    const resumen = [
        [r.entrantes, 'entrante', 'entrantes'], [v2 ? v2.totales.cualificados : r.leads, 'calificado', 'calificados'],
        [v2 ? v2.totales.agendas : r.fun_agenda, 'agenda', 'agendas'],
    ];
    const comunes = [
        ['No leads', r.not_lead], ['In-abribles', r.inabribles], ['Aperturas enviadas', r.op_sub], ['Aperturas respondidas', r.op_res],
        ['Dolor', r.fun_pain], ['Oferta', r.fun_offer], ['Link', r.fun_link],
        ['Follow-ups enviados', suma(r, ['qualification_fu', 'pain_fu', 'offer_fu', 'link_fu', 'agenda_fu'])],
        ['Follow-ups respondidos', suma(r, ['qualification_fur', 'pain_fur', 'offer_fur', 'link_fur', 'agenda_fur'])],
    ];
    return {
        resumen,
        detalle: v2 ? [['Entrantes por anuncios', v2.canales.anuncios.entrantes], ['Entrantes inbound', v2.canales.inbound.entrantes],
            ['Bienvenidas', v2.bienvenidas.hechas], ...comunes] : comunes,
        textos: v2 ? [['Flujo de trabajo', v2.reflexion.flujo_trabajo], ['Lo mejor del día', v2.reflexion.win_del_dia]] : [],
    };
};

/** `{ resumen: [[n, uno, varios]], detalle: [[rótulo, n]], textos: [[rótulo, texto]] }`. */
export const leerReporte = (r) => (r.rol === 'closer' ? leerCloser(r) : leerSetter(r));

// Corregir un reporte de setter. Uno por canal (v2) se corrige por canal: sus totales los recalcula el backend, y el PUT
// rechaza los totales sueltos. `[sección, rótulo, [[campo, rótulo]]]`; en un reporte viejo la sección solo agrupa.
const DE_CANAL = [['entrantes', 'Entrantes'], ['no_lead', 'No lead'], ['inabribles', 'In-abribles'], ['ap_entrantes', 'Ap. entrantes'], ['ap_dolor', 'Ap. dolor'], ['agendas', 'Agendas']];
const DE_ETAPA = [['entrantes', 'Entrantes'], ['dolor', 'Dolor'], ['oferta', 'Oferta'], ['link', 'Link']];
const DE_FU = (s) => [[`qualification_${s}`, 'Cualificación'], [`pain_${s}`, 'Dolor'], [`offer_${s}`, 'Oferta'], [`link_${s}`, 'Link'], [`agenda_${s}`, 'Agenda']];
const CAMPOS_V2 = [
    ['anuncios', 'Anuncios', DE_CANAL], ['inbound', 'Inbound', DE_CANAL],
    ['bienvenidas', 'Bienvenidas', [['hechas', 'Hechas'], ['respondidas', 'Respondidas'], ['aperturas', 'Aperturas']]],
    ['embudo', 'Embudo', [['dolor', 'Dolor'], ['oferta', 'Oferta'], ['link', 'Link']]],
    ['followups', 'Follow-ups', DE_ETAPA], ['followups_respondidos', 'Respondieron', DE_ETAPA],
];
const CAMPOS_V1 = [
    ['inbox', 'Entradas', [['entrantes', 'Entrantes'], ['not_lead', 'No lead'], ['inabribles', 'In-abribles'], ['leads', 'Leads'], ['op_sub', 'Ap. enviadas'], ['op_res', 'Ap. respondidas']]],
    ['embudo', 'Embudo', [['fun_qual', 'Cualificación'], ['fun_pain', 'Dolor'], ['fun_offer', 'Oferta'], ['fun_link', 'Link'], ['fun_agenda', 'Agenda']]],
    ['fu', 'Follow-ups', DE_FU('fu')], ['fur', 'Respondieron', DE_FU('fur')],
    ['aperturas', 'Aperturas', [['qualification_opening_submitted', 'Cualif. enviadas'], ['qualification_opening_responded', 'Cualif. respondidas'],
        ['pain_opening_submitted', 'Dolor enviadas'], ['pain_opening_responded', 'Dolor respondidas']]],
];
const esV2 = (r) => r.version === 2 && Boolean(r.v2);
export const camposDe = (r) => (esV2(r) ? CAMPOS_V2 : CAMPOS_V1);

/** Los valores de hoy, por sección y campo. */
export const valoresDe = (r) => Object.fromEntries(camposDe(r).map(([seccion, , campos]) => {
    const origen = !esV2(r) ? r : (r.v2.canales[seccion] || r.v2[seccion]);
    return [seccion, Object.fromEntries(campos.map(([c]) => [c, origen?.[c] ?? 0]))];
}));
/** Lo que manda el PUT: por sección en un v2, plano en uno viejo. Solo viaja lo que cambió. */
export const cambiosDe = (r, valores) => {
    const antes = valoresDe(r);
    const cambios = Object.entries(valores).map(([s, campos]) => [s, Object.fromEntries(Object.entries(campos).filter(([c, v]) => Number(v) !== antes[s][c]).map(([c, v]) => [c, Number(v)]))])
        .filter(([, campos]) => Object.keys(campos).length);
    if (!cambios.length) return null;
    return esV2(r) ? { version: 2, ...Object.fromEntries(cambios) } : Object.assign({}, ...cambios.map(([, campos]) => campos));
};
