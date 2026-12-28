// Sales Maximization (ADR-W669 y W693): las etapas, qué se puede marcar en cada una y cómo se lee cada dato. Las listas del
// dock y sus tabs están en listas.js.
// La etapa la decide el servidor (protocolo_casos.py y, en Seguimientos, sales_max_seguimientos.py); acá solo se dibuja.
import {
    AlertTriangle, Archive, BadgeCheck, Ban, CalendarCheck, CalendarClock, CircleDashed, FastForward, Flag, Frown, Hourglass, Inbox, LogOut, MessagesSquare, Minus, Phone, PowerOff, Repeat,
    Route, Send, Split, ThumbsUp, TrendingUp, Trophy, User, Users, UserX, X, Zap,
} from 'lucide-react';
import { SEGMENTOS, SIN_SEGMENTO } from '../agendas_v2/secciones/stats/clasificar';

// Cash Protocol termina cuando la persona entra a este grupo de WhatsApp (ADR-W673): el link que se le manda.
export const GRUPO_WHATSAPP = 'https://chat.whatsapp.com/GMVqDPq5hcz0gj5gciyELp';

// Lo que se mide en Stats. `fin`: cómo se llama llegar al final de cada proceso (la tasa, la gente y el paso del embudo).
// `ir`: la sección y el tab donde se trabaja. Seguimientos no tiene embudo: cada contacto se reporta en la ficha.
export const PROTOCOLOS = {
    cuotas: { id: 'cuotas', ir: ['cobros', 'cuotas'], corto: 'Cuotas y señas', dinero: 'Cash recuperado', fin: { tasa: 'Aceptó', gente: 'aceptaron', embudo: 'Aceptaron' } },
    adelantos: { id: 'adelantos', ir: ['cobros', 'adelantos'], corto: 'Adelantos y upsells', dinero: 'Cash generado', fin: { tasa: 'Aceptó', gente: 'aceptaron', embudo: 'Aceptaron' } },
    cash: { id: 'cash', ir: ['sales'], corto: 'Calls', dinero: 'Cash generado', fin: { tasa: 'Grupo', gente: 'en el grupo', embudo: 'En el grupo' } },
    seguimientos: { id: 'seguimientos', ir: ['seguimientos'], corto: 'Seguimientos' },
};

// El orden es el del protocolo (ADR-W677): el camino y, después, las dos salidas: Seguimiento (no contestó) y Apagado (no
// funcionó). Los colores (protocolo.css) pasaron el validador de dataviz en este orden.
export const ETAPAS = [
    { id: 'bandeja', label: 'Bandeja', Icono: Inbox },
    { id: 'contactado', label: 'Contactado', Icono: Send },
    { id: 'propuesta', label: 'Propuesta', Icono: MessagesSquare },
    { id: 'acepto', label: 'Aceptó', Icono: ThumbsUp },
    { id: 'grupo', label: 'En el grupo', Icono: Users },
    { id: 'agendada', label: 'Agendada', Icono: CalendarCheck },
    { id: 'ganado', label: 'Pagó', Icono: Trophy },
    { id: 'seguimiento', label: 'Seguimiento', Icono: Repeat },
    { id: 'espera', label: 'Espera fecha', Icono: Hourglass },
    { id: 'apagado', label: 'Apagado', Icono: PowerOff },
    { id: 'salio', label: 'Salió', Icono: LogOut },
].map((e) => ({ ...e, color: `var(--pt-${e.id})` }));
export const etapaDe = (id) => ETAPAS.find((e) => e.id === id) || ETAPAS[0];
export const PARA_HOY = { id: 'toca', label: 'Pendientes', Icono: Zap, color: 'var(--brand-secondary)' };
// Las calls terminan al entrar al grupo de WhatsApp; lo que se cobra, cuando acepta pagar (y se lo sigue hasta que pague).
const FINAL = { cash: 'grupo', cuotas: 'acepto', adelantos: 'acepto' };
/** Las etapas que se eligen a mano («Pagó», «Agendada» y «Salió» las pone el sistema). */
export const elegiblesDe = (protocolo) => (protocolo === 'seguimientos' ? [] : ['bandeja', 'contactado', 'propuesta', FINAL[protocolo] || 'grupo', 'seguimiento', 'apagado']);
// Etapas que un protocolo no usa: solo se muestran si alguien quedó ahí (una call agendada por otro lado, por ejemplo).
const RARAS = { cash: ['acepto', 'agendada', 'salio', 'espera'], cuotas: ['grupo', 'agendada', 'salio', 'espera'], adelantos: ['grupo', 'agendada', 'salio', 'espera'],
    seguimientos: ['contactado', 'propuesta', 'acepto', 'grupo', 'agendada', 'ganado', 'apagado', 'salio'] };
export const etapasDe = (protocolo, cuenta = {}) => ETAPAS.filter((e) => !RARAS[protocolo]?.includes(e.id) || cuenta[e.id]);
/** Las etapas a las que puede pasar un grupo de personas. «Seguimiento» se puede repetir: cada vez es otro intento. */
export const destinosDe = (casos, protocolo) => elegiblesDe(protocolo).filter((id) => id === 'seguimiento' || casos.some((c) => c.etapa !== id));
// Qué pasó en la última call, con los nombres, íconos y colores de la columna Estado de Agendas.
const RESULTADOS = {
    pendiente: { label: 'Sin reportar', Icono: AlertTriangle, c: 'var(--warning)' },
    no_show: { label: 'No show', Icono: UserX, c: 'var(--error)' },
    cancelo: { label: 'Canceló', Icono: X, c: 'var(--idle)' },
    reagendo: { label: 'Reprogramó', Icono: CalendarClock, c: 'var(--warning)' },
    seguimiento: { label: 'Seguimiento', Icono: Repeat, c: 'var(--fc-violeta)' },
    segunda_llamada: { label: '2ª llamada', Icono: Phone, c: 'var(--fc-violeta)' },
    asistio: { label: 'Asistió', Icono: User, c: 'var(--fc-violeta)' },
    sena: { label: 'Seña', Icono: Flag, c: 'var(--success)' },
    venta: { label: 'Venta', Icono: Trophy, c: 'var(--success)' },
    lead_perdido: { label: 'Lead perdido', Icono: Ban, c: 'var(--idle)' },
    descalificada: { label: 'Descalificada', Icono: Ban, c: 'var(--idle)' },
    archivada_sin_reporte: { label: 'Sin reportar', Icono: Archive, c: 'var(--idle)' },
};
/** {label, Icono, c} de la última call; null si no hay. */
export const resultadoDe = (caso) => (caso.resultado?.label ? RESULTADOS[caso.resultado.key] || { label: caso.resultado.label, Icono: Phone, c: 'var(--idle)' } : null);
// De qué tipo fue la objeción (ADR-W690): el closer lo elige al reportar «No cerró» y acá se marca o se corrige.
export const TIPOS_OBJECION = [
    { id: 'logistica', label: 'Logística', Icono: Route, c: 'var(--pt-contactado)' },
    { id: 'miedo', label: 'Miedo', Icono: Frown, c: 'var(--pt-agendada)' },
];
// Las que clasificó la IA leyendo lo que escribió el closer van aparte, hasta que alguien las confirme (ADR-W691).
export const OBJECIONES = [...TIPOS_OBJECION, ...TIPOS_OBJECION.map((o) => ({ ...o, id: o.id + '_ia', label: o.label + ' · IA', de: o.id, corto: o.label }))];
const SIN_CLASIFICAR = { label: 'Sin clasificar', Icono: CircleDashed, c: 'var(--text-muted)' };  // está escrita, falta el tipo
const SIN_OBJECION = { label: 'Sin objeción', Icono: Minus, c: 'var(--text-muted)' };
/** {id?, label, Icono, c, de?, corto?}: sin `id`, todavía no tiene tipo; con `de` (el tipo a mano), la puso la IA. */
export const objecionDe = (caso) => OBJECIONES.find((o) => o.id === caso.objecion_tipo) || (caso.objecion ? SIN_CLASIFICAR : SIN_OBJECION);
const ordenObjecion = (c) => [...OBJECIONES, SIN_CLASIFICAR, SIN_OBJECION].indexOf(objecionDe(c));
/** Segmento del lead, con las letras y colores de Agendas. Alfa junta las estrategias Alfa y Decide solo. */
export const segmentoDe = (caso) => { const x = SEGMENTOS.find((y) => y.k === caso.segmento) || SIN_SEGMENTO; return { ...x, n: x.k === 'sin' ? 'Sin segmento' : x.k === 'Alfa' ? 'Alfa|Puede invertir y decide solo' : 'Segmento ' + x.k }; };
const ordenSegmento = (c) => (SEGMENTOS.findIndex((x) => x.k === c.segmento) + 1) || 9;
// Cómo pagó (ADR-W693).
export const TIPOS_PAGO = {
    completo: { label: 'Pay in full', Icono: BadgeCheck, c: 'var(--success)' },
    split: { label: 'Split', Icono: Split, c: 'var(--fc-violeta)' },
    sena: { label: 'Seña', Icono: Flag, c: 'var(--warning)' },
    ninguno: { label: 'Sin pagos', Icono: CircleDashed, c: 'var(--text-muted)' },
};
export const pagoDe = (caso) => TIPOS_PAGO[caso.plan?.tipo] || TIPOS_PAGO.ninguno;
export const PAGOS = { 'seña': 'Seña', parcial: 'Primer pago', completo: 'Pay in full', cuota: 'Cuota', renovacion: 'Renovación', upsell: 'Upsell' };
/** Para qué se le escribe a quien está al día: adelantar lo que le queda o pasar al programa que sigue. */
export const paraDe = (caso) => (caso.para === 'upsell'
    ? { label: caso.hacia ? `Upsell a ${caso.hacia}` : 'Upsell', Icono: TrendingUp, c: 'var(--success)', tip: caso.hacia_nombre && `Upsell|Puede pasar a ${caso.hacia_nombre}` }
    : { label: 'Adelanto', Icono: FastForward, c: 'var(--fc-azul)', tip: 'Adelanto|Está al día: puede pagar antes lo que le queda' });
/** «2ª de 4», «2ª y 3ª de 4»; null si no tiene fechas cargadas. */
export function cuotaQueDebe(caso) {
    const n = caso.debe || [], de = caso.plan?.de;
    if (!n.length) return null;
    const cuales = n.length > 2 ? `${n[0]}ª a ${n[n.length - 1]}ª` : n.map((x) => x + 'ª').join(' y ');
    return de && de > 1 ? `${cuales} de ${de}` : 'Pago único';
}
const AYUDA = {
    toca: 'Lo que hay que mover hoy',
    todas: 'Toda la lista',
    bandeja: 'Sin contactar',
    contactado: 'Ya se les escribió',
    propuesta: 'Respondieron: conversación de propuesta',
    seguimiento: 'No contestaron: se los vuelve a buscar',
    espera: 'Dijeron «te aviso»: no vencen',
    acepto: 'Aceptaron pagar: se los sigue hasta que paguen',
    grupo: 'Entraron al grupo de WhatsApp',
    agendada: 'Con call agendada',
    ganado: 'Pagaron después del primer contacto',
    apagado: 'No funcionó',
    salio: 'Ya no están en la lista de origen',
};
export const ayudaDe = (id) => AYUDA[id] || '';

// Pasar a una etapa: `accion` es lo que recibe el servidor; `hecho`, lo que dice el aviso.
export const PASOS = {
    bandeja: { accion: 'reabrio', hecho: 'De vuelta en la bandeja' },
    contactado: { accion: 'contactado', hecho: 'Contactado' },
    propuesta: { accion: 'respondio', hecho: 'En propuesta' },
    acepto: { accion: 'acepto', hecho: 'Aceptó' },
    grupo: { accion: 'acepto', hecho: 'En el grupo' },
    seguimiento: { accion: 'seguimiento', hecho: 'En seguimiento' },
    apagado: { accion: 'apago', hecho: 'Apagado' },
};
// Cómo se lee cada evento en el historial: [texto, etapa que le da ícono y color]. «contacto» y «rechazo» son de la primera versión.
export const EVENTOS = {
    contactado: ['Contactado', 'contactado'], contacto: ['Contacto', 'contactado'], respondio: ['Propuesta', 'propuesta'], acepto: ['Aceptó', 'acepto'],
    seguimiento: ['Seguimiento', 'seguimiento'], rechazo: ['Rechazó', 'seguimiento'], agendo: ['Call agendada', 'agendada'], apago: ['Apagado', 'apagado'], reabrio: ['Vuelta a la bandeja', 'bandeja'],
};

// ---------- lectura de los datos ----------
const DIA = 864e5;
export const plano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const dinero = (n) => '$' + Math.round(n || 0).toLocaleString('es-AR');
export const pct = (a, b) => (!b ? '–' : a && a / b < 0.005 ? '<1%' : Math.round((a / b) * 100) + '%');
export const hoyIso = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
/** Días desde hoy hasta una fecha (negativo: ya pasó). */
export const diasHasta = (iso) => (iso ? Math.round((new Date(iso.slice(0, 10) + 'T00:00:00') - new Date(hoyIso() + 'T00:00:00')) / DIA) : null);
/** Una fecha sin hora («2026-11-30») leída como día local. */
export const diaCorto = (dia) => (dia ? fechaCorta(dia.slice(0, 10) + 'T12:00:00') : '–');
export const fechaCorta = (iso) => (iso ? new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace('.', '') : '–');
export const fechaHora = (iso) => (iso ? new Date(iso).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '') : '–');
/** «hoy», «mañana», «en 5 d», «hace 3 d». */
export function cuandoToca(iso) {
    const d = diasHasta(iso);
    if (d == null) return null;
    if (d === 0) return 'hoy';
    if (d === 1) return 'mañana';
    return d > 0 ? `en\u00a0${d}\u00a0d` : `hace\u00a0${-d}\u00a0d`;
}
export const soloDigitos = (tel) => String(tel || '').replace(/\D/g, '');
export const linkWhatsApp = (tel) => (soloDigitos(tel).length >= 8 ? `https://wa.me/${soloDigitos(tel)}` : null);
export const linkInstagram = (ig) => { const u = String(ig || '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/.*$/, ''); return u ? `https://instagram.com/${u}` : null; };

/** Lo que se lee debajo de la etapa: en qué intento va y cuándo toca. */
export function detalleDeEtapa(caso, tope) {
    if (caso.etapa === 'agendada') return caso.agenda?.fecha ? fechaHora(caso.agenda.fecha) : null;
    if (caso.etapa === 'ganado') return dinero(caso.cash);
    if (caso.etapa === 'bandeja') return caso.vuelta ? 'volvió de una call' : null;
    const toca = cuandoToca(caso.proxima);
    const intento = caso.etapa === 'seguimiento' && caso.intentos ? `${Math.min(caso.intentos, tope)}/${tope}` : null;
    return [intento, caso.apagar && caso.toca ? 'apagalo' : toca].filter(Boolean).join(' · ') || null;
}
export const atrasado = (caso) => caso.toca && diasHasta(caso.proxima) < 0;

// ---------- columnas, orden, grupos y filtros ----------
const SIN = 'Sin dato';
const valor = {
    nombre: (c) => plano(c.nombre),
    telefono: (c) => soloDigitos(c.telefono),
    inversion: (c) => c.inversion_nivel ?? -1,
    formacion: (c) => plano(c.formacion) || 'zzz',
    segmento: ordenSegmento,
    objecion: ordenObjecion,
    asignado: (c) => plano(c.asignado) || 'zzz',
    etapa: (c) => ETAPAS.findIndex((e) => e.id === c.etapa),
    proxima: (c) => (c.toca ? '0' : '1') + (c.proxima || '9999') + String(9e15 - (c.fecha ? new Date(c.fecha).getTime() : 0)),
    fecha: (c) => c.fecha || '',
    closer: (c) => plano(c.closer) || 'zzz',
    vencido: (c) => c.vencido || 0,
    plan: (c) => c.plan?.total || 0,
    entro: (c) => c.plan?.entro || 0,
    falta: (c) => c.plan?.falta || 0,
    debe: (c) => c.debe?.[0] || 99,
    vence: (c) => c.vence || '9999' + (c.plan?.pagos?.at(-1)?.[2] || ''),
    para: (c) => (c.para === 'upsell' ? '1' : '0') + (c.hacia || ''),
    atraso: (c) => c.dias_atraso || 0,
    programa: (c) => plano(c.programa) || 'zzz',
};
/** Por defecto baja primero: plata, atraso y fechas. */
export const bajaPrimero = (k) => ['inversion', 'vencido', 'plan', 'entro', 'falta', 'atraso', 'fecha'].includes(k);
export function ordenar(casos, { k, asc }) {
    const de = valor[k] || valor.proxima, s = asc ? 1 : -1;
    return [...casos].sort((a, b) => { const x = de(a), y = de(b); return (x < y ? -1 : x > y ? 1 : 0) * s || plano(a.nombre).localeCompare(plano(b.nombre)); });
}

const tramoAtraso = (d) => (d == null ? 'Sin vencer' : d <= 15 ? 'Hasta 15 días' : d <= 30 ? '16 a 30 días' : d <= 60 ? '31 a 60 días' : 'Más de 60 días');
const ANTIGUO = [[180, '3 a 6 meses'], [365, '6 a 12 meses'], [730, '1 a 2 años'], [Infinity, 'Más de 2 años']];
function tramoAntiguo(iso) { const d = -(diasHasta(iso) ?? 0), i = ANTIGUO.findIndex(([tope]) => d <= tope); return [ANTIGUO[i][1], i]; }
const DIMENSIONES = {
    etapa: { label: 'Etapa', de: (c) => etapaDe(c.etapa).label, orden: (c) => ETAPAS.findIndex((e) => e.id === c.etapa) },
    inversion: { label: 'Inversión', de: (c) => c.inversion || SIN, orden: (c) => -(c.inversion_nivel ?? -1) },
    formacion: { label: 'Formación', de: (c) => c.formacion || SIN },
    asignado: { label: 'Asignado', de: (c) => c.asignado || 'Sin asignar' },
    closer: { label: 'Closer', de: (c) => c.closer || 'Sin asignar' },
    pais: { label: 'País', de: (c) => c.pais_nombre || SIN },
    resultado: { label: 'Qué pasó', de: (c) => resultadoDe(c)?.label || SIN },
    objecion: { label: 'Objeción', de: (c) => objecionDe(c).label, orden: ordenObjecion },
    segmento: { label: 'Segmento', de: (c) => (c.segmento === 'Alfa' ? 'Alfa' : c.segmento ? 'Segmento ' + c.segmento : SIN), orden: ordenSegmento },
    fuente: { label: 'Fuente', de: (c) => c.fuente || SIN },
    programa: { label: 'Programa', de: (c) => c.programa || SIN },
    atraso: { label: 'Atraso', de: (c) => tramoAtraso(c.dias_atraso), orden: (c) => c.dias_atraso ?? -1 },
    pago: { label: 'Tipo de pago', de: (c) => pagoDe(c).label, orden: (c) => Object.values(TIPOS_PAGO).indexOf(pagoDe(c)) },
    cuota: { label: 'Cuota que debe', de: (c) => (c.debe?.length ? c.debe[0] + 'ª' : 'Sin fechas'), orden: (c) => c.debe?.[0] || 99 },
    para: { label: 'Para', de: (c) => paraDe(c).label, orden: (c) => (c.para === 'upsell' ? 1 : 0) },
    antiguedad: { label: 'Última call', de: (c) => tramoAntiguo(c.fecha)[0], orden: (c) => tramoAntiguo(c.fecha)[1] },
};
/** Las dimensiones de una lista (listas.js). Con `casos`, sin las que dicen lo mismo de todos: ahí no filtran nada. */
export function dimensionesDe(lista, casos = null) {
    // En Seguimientos «Asignado» es el closer de la llamada: no se reparte.
    const dims = lista.dims.map((k) => ({ k, ...DIMENSIONES[k], ...(lista.protocolo === 'seguimientos' && k === 'asignado' ? { label: 'Closer' } : {}) }));
    return casos ? dims.filter((d) => d.k === 'etapa' || casos.some((c) => d.de(c) !== d.de(casos[0]))) : dims;
}

/** Filas partidas en grupos [{ nombre, filas, suma }]; sin `k`, un solo grupo sin nombre. */
export function agrupar(filas, k) {
    const dim = DIMENSIONES[k];
    if (!dim) return [{ nombre: null, filas }];
    const mapa = new Map();
    filas.forEach((c) => {
        const n = dim.de(c);
        if (!mapa.has(n)) mapa.set(n, { nombre: n, filas: [], o: dim.orden ? dim.orden(c) : null });
        mapa.get(n).filas.push(c);
    });
    return [...mapa.values()].sort((a, b) => (a.nombre === SIN) - (b.nombre === SIN) || (a.o != null ? a.o - b.o : b.filas.length - a.filas.length || a.nombre.localeCompare(b.nombre)));
}

// Quien ya está en el protocolo se ve siempre: un seguimiento no se pierde por el filtro de período.
export const ACTIVAS = ['contactado', 'seguimiento', 'propuesta', 'acepto'];
/** ¿La última call cae en el período? `tramo`: {desde, fin} en milisegundos (`fin` exclusivo; null = sin límite).
 *  `estricto`: también para quien ya está en el camino (Seguimientos: ahí todos lo están). */
export function enTramo(caso, tramo, estricto = false) {
    if (!tramo || (tramo.desde == null && tramo.fin == null) || !caso.fecha || (!estricto && ACTIVAS.includes(caso.etapa))) return true;
    const t = new Date(caso.fecha).getTime();
    return (tramo.desde == null || t >= tramo.desde) && (tramo.fin == null || t < tramo.fin);
}
// Filtrar por esto muestra a todos los que hay, toquen hoy o no: a quien ya se contactó no lo esconde «Pendientes».
const LIBRES = ['etapa', 'objecion'];
/** ¿Pasa por «Pendientes», la búsqueda y los filtros? Cada filtro es una lista: alcanza con ser una de las elegidas.
 *  `salvo`: un filtro que no se mira (para contar sus propias opciones). */
export function pasa(caso, { cuales, q, filtros }, salvo = null) {
    if (cuales === 'toca' && !LIBRES.includes(salvo) && !caso.toca) return false;
    if (q) {
        const t = plano(q), n = soloDigitos(q);
        if (!plano(caso.nombre).includes(t) && !plano(caso.ig).includes(t) && !plano(caso.email).includes(t) && !(n.length > 2 && soloDigitos(caso.telefono).includes(n))) return false;
    }
    return Object.entries(filtros || {}).every(([k, v]) => k === salvo || !v?.length || !DIMENSIONES[k] || v.includes(DIMENSIONES[k].de(caso)));
}
/** El cambio de un filtro. Los de `LIBRES` apagan «Pendientes» mientras tengan algo elegido. */
export function conFiltro(vista, k, lista) {
    const filtros = { ...vista.filtros, [k]: lista };
    return LIBRES.includes(k) ? { filtros, cuales: LIBRES.some((x) => filtros[x]?.length) ? 'todas' : 'toca' } : { filtros };
}
/** ¿Hay algo puesto además de «Pendientes»? */
export const hayFiltros = (vista) => !!vista.q || Object.values(vista.filtros || {}).some((v) => v?.length);
/** Las opciones de un filtro con cuántos hay de cada una; las elegidas siguen aunque queden en cero. */
export function opcionesDe(casos, vista, k) {
    const hay = agrupar(casos.filter((c) => pasa(c, vista, k)), k).map((g) => ({ value: g.nombre, count: g.filas.length, caso: g.filas[0] }));
    return [...hay, ...(vista.filtros?.[k] || []).filter((v) => !hay.some((o) => o.value === v)).map((v) => ({ value: v, count: 0, caso: casos.find((c) => DIMENSIONES[k].de(c) === v) }))];
}

/** «Dari González» → «Dari». */
export const nombreCorto = (nombre) => String(nombre || '').split(' ')[0];
const COLOR_PERSONA = ['#8B6CF0', '#17A2B8', '#FF6AD5', '#317DE9', '#3B9555', '#C06F0A'];
/** El equipo que puede tener gente asignada: [{ id, nombre, corto, c }], vos primero. El color es de cada persona. */
export function equipoDe(datos) {
    if (!datos) return [];
    const porId = [...(datos.equipo || [])].sort((a, b) => a - b);
    return porId.map((id, i) => ({ id, nombre: datos.personas[id] || 'Sin nombre', corto: nombreCorto(datos.personas[id]), c: COLOR_PERSONA[i % COLOR_PERSONA.length], yo: id === datos.yo }))
        .sort((a, b) => b.yo - a.yo || a.nombre.localeCompare(b.nombre));
}
