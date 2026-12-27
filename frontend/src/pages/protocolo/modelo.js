// Cash Protocol e Installments Protocol (ADR-W669): las etapas, qué se puede marcar en cada una y cómo se lee cada dato.
// La etapa la decide el servidor (app/services/protocolo_casos.py); acá solo se dibuja.
import {
    AlertTriangle, Archive, Ban, CalendarCheck, CalendarClock, Flag, Inbox, LogOut, MessageCircle, MessagesSquare, Phone, PowerOff, Repeat, RotateCcw,
    Send, ThumbsDown, ThumbsUp, Trophy, User, Users, UserX, X, Zap,
} from 'lucide-react';

// Cash Protocol termina cuando la persona entra a este grupo de WhatsApp (ADR-W673): el link que se le manda.
export const GRUPO_WHATSAPP = 'https://chat.whatsapp.com/GMVqDPq5hcz0gj5gciyELp';

// `fin`: cómo se llama llegar al final de cada protocolo (la tasa, la gente y el paso del embudo).
export const PROTOCOLOS = {
    cash: { id: 'cash', seccion: 'calls', corto: 'Sales calls', dinero: 'Cash generado', quienes: 'agendas sin cerrar', fin: { tasa: 'Grupo', gente: 'en el grupo', embudo: 'En el grupo' } },
    cuotas: { id: 'cuotas', seccion: 'installments', corto: 'Installments', dinero: 'Cash recuperado', quienes: 'personas con cuotas vencidas', fin: { tasa: 'Aceptó', gente: 'aceptaron', embudo: 'Aceptaron' } },
};

// El orden es el del protocolo. Los colores (protocolo.css) pasaron el validador de dataviz en este orden.
export const ETAPAS = [
    { id: 'bandeja', label: 'Bandeja', Icono: Inbox },
    { id: 'seguimiento', label: 'Seguimiento', Icono: Repeat },
    { id: 'propuesta', label: 'Propuesta', Icono: MessagesSquare },
    { id: 'mensual', label: 'Mensual', Icono: CalendarClock },
    { id: 'acepto', label: 'Aceptó', Icono: ThumbsUp },
    { id: 'grupo', label: 'En el grupo', Icono: Users },
    { id: 'agendada', label: 'Agendada', Icono: CalendarCheck },
    { id: 'ganado', label: 'Pagó', Icono: Trophy },
    { id: 'apagado', label: 'Apagado', Icono: PowerOff },
    { id: 'salio', label: 'Salió', Icono: LogOut },
].map((e) => ({ ...e, color: `var(--pt-${e.id})` }));
export const etapaDe = (id) => ETAPAS.find((e) => e.id === id) || ETAPAS[0];
export const PARA_HOY = { id: 'toca', label: 'Pendientes', Icono: Zap, color: 'var(--brand-secondary)' };
// Cash termina al entrar al grupo de WhatsApp; Installments, cuando acepta pagar (y se lo sigue hasta que pague).
const FINAL = { cash: 'grupo', cuotas: 'acepto' };
/** Las etapas que se pueden elegir a mano en una fila («Pagó», «Agendada» y «Salió» las pone el sistema). */
export const elegiblesDe = (protocolo) => ['bandeja', 'seguimiento', 'propuesta', 'mensual', FINAL[protocolo] || 'grupo', 'apagado'];
// Etapas que un protocolo no usa: solo se muestran si alguien quedó ahí (una call agendada por otro lado, por ejemplo).
const RARAS = { cash: ['acepto', 'agendada', 'salio'], cuotas: ['grupo', 'agendada', 'salio'] };
export const etapasDe = (protocolo, cuenta = {}) => ETAPAS.filter((e) => !RARAS[protocolo]?.includes(e.id) || cuenta[e.id]);
/** El paso (clave de ACCIONES) que deja a un caso en la etapa elegida. */
export function pasoPara(caso, etapa) {
    if (etapa === 'seguimiento') return ['bandeja', 'seguimiento', 'apagado'].includes(caso.etapa) ? 'contacto' : 'seguimiento';
    return { bandeja: 'reabrio', propuesta: 'respondio', mensual: 'rechazo', acepto: 'acepto', grupo: 'grupo', apagado: 'apago' }[etapa] || null;
}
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
const LETRAS = ['A', 'B', 'C', 'D'];
const COLOR_SEG = { A: 'var(--success)', B: 'var(--info)', C: 'var(--warning)', D: 'var(--brand-secondary)' };
/** Segmento del lead como en Agendas: la letra y su color. */
export const segmentoDe = (caso) => (LETRAS.includes(caso.segmento) ? { letra: caso.segmento, c: COLOR_SEG[caso.segmento], n: 'Segmento ' + caso.segmento } : { letra: '–', c: 'var(--idle)', n: 'Sin segmento' });
const AYUDA = {
    toca: 'Lo que hay que mover hoy',
    todas: 'Toda la lista',
    bandeja: 'Sin contactar',
    seguimiento: 'Contactados, sin respuesta',
    propuesta: 'Respondieron: conversación de propuesta',
    mensual: 'Rechazaron: un contacto por mes',
    acepto: 'Aceptaron pagar: se los sigue hasta que paguen',
    grupo: 'Entraron al grupo de WhatsApp',
    agendada: 'Con call agendada',
    ganado: 'Pagaron después del primer contacto',
    apagado: 'Cerrados sin venta',
    salio: 'Ya no están en la lista de origen',
};
export const ayudaDe = (id) => AYUDA[id] || '';

// `accion` es lo que recibe el servidor; «seguir» también es un contacto.
export const ACCIONES = {
    contacto: { accion: 'contacto', label: 'Contacté', tip: 'Ya le escribí o lo llamé', hecho: 'Contactado', Icono: Send },
    seguimiento: { accion: 'seguimiento', label: 'Seguimiento', tip: 'Pasa a seguimiento', hecho: 'Pasó a seguimiento', Icono: Repeat },
    seguir: { accion: 'contacto', label: 'Seguí', tip: 'Hice otro seguimiento', hecho: 'Seguimiento marcado', Icono: Repeat },
    respondio: { accion: 'respondio', label: 'Respondió', tip: 'Respondió: pasa a propuesta', hecho: 'Pasó a propuesta', Icono: MessageCircle },
    acepto: { accion: 'acepto', label: 'Aceptó', tip: 'Aceptó pagar', hecho: 'Aceptó', Icono: ThumbsUp },
    grupo: { accion: 'acepto', label: 'Entró al grupo', tip: 'Ya entró al grupo de WhatsApp', hecho: 'En el grupo', Icono: Users },
    rechazo: { accion: 'rechazo', label: 'Rechazó', tip: 'Rechazó: pasa a seguimiento mensual', hecho: 'Pasó a mensual', Icono: ThumbsDown },
    apago: { accion: 'apago', label: 'Apagar', tip: 'Apagar: sale de la bandeja', hecho: 'Apagado', Icono: PowerOff },
    reabrio: { accion: 'reabrio', label: 'Reabrir', tip: 'Vuelve a la bandeja', hecho: 'De vuelta en la bandeja', Icono: RotateCcw },
};

/** Lo que se puede marcar en un caso, lo principal primero. En Cash la propuesta termina al entrar al grupo. */
export function accionesDe(caso, protocolo) {
    const si = FINAL[protocolo] || 'grupo';
    switch (caso.etapa) {
    case 'bandeja': return ['contacto', 'apago'];
    case 'seguimiento': return caso.apagar ? ['apago', 'respondio', 'seguir'] : caso.toca ? ['seguir', 'respondio', 'apago'] : ['respondio', 'seguir', 'apago'];
    case 'propuesta': return caso.apagar ? ['apago', si, 'rechazo', 'seguir'] : [si, 'rechazo', 'seguir', 'apago'];
    case 'acepto': return ['seguir', 'rechazo', 'apago'];
    case 'mensual': return ['contacto', 'respondio', 'apago'];
    case 'grupo':
    case 'apagado': return ['reabrio'];
    default: return [];
    }
}
/** Las acciones que valen para todas las elegidas. */
export function accionesEnComun(casos, protocolo) {
    if (!casos.length) return [];
    const [primero, ...resto] = casos.map((c) => accionesDe(c, protocolo));
    if (!resto.length) return primero;
    const comunes = primero.filter((a) => resto.every((r) => r.includes(a) || (a === 'contacto' && r.includes('seguir')) || (a === 'seguir' && r.includes('contacto'))));
    return [...new Set(comunes.map((a) => (a === 'seguir' ? 'contacto' : a)))];
}

// ---------- lectura de los datos ----------
const DIA = 864e5;
export const plano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const dinero = (n) => '$' + Math.round(n || 0).toLocaleString('es-AR');
export const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '–');
export const hoyIso = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
/** Días desde hoy hasta una fecha (negativo: ya pasó). */
export const diasHasta = (iso) => (iso ? Math.round((new Date(iso.slice(0, 10) + 'T00:00:00') - new Date(hoyIso() + 'T00:00:00')) / DIA) : null);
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
    return [intento, toca].filter(Boolean).join(' · ') || null;
}
export const atrasado = (caso) => caso.toca && diasHasta(caso.proxima) < 0;

// ---------- columnas, orden, grupos y filtros ----------
const SIN = 'Sin dato';
const valor = {
    nombre: (c) => plano(c.nombre),
    telefono: (c) => soloDigitos(c.telefono),
    inversion: (c) => c.inversion_nivel ?? -1,
    formacion: (c) => plano(c.formacion) || 'zzz',
    segmento: (c) => (LETRAS.indexOf(c.segmento) + 1) || 9,
    asignado: (c) => plano(c.asignado) || 'zzz',
    etapa: (c) => ETAPAS.findIndex((e) => e.id === c.etapa),
    proxima: (c) => (c.toca ? '0' : '1') + (c.proxima || '9999') + String(9e15 - (c.fecha ? new Date(c.fecha).getTime() : 0)),
    fecha: (c) => c.fecha || '',
    closer: (c) => plano(c.closer) || 'zzz',
    vencido: (c) => c.vencido || 0,
    atraso: (c) => c.dias_atraso || 0,
    programa: (c) => plano(c.programa) || 'zzz',
};
export const COLUMNAS = {
    cash: [['nombre', 'Lead'], ['segmento', 'Seg'], ['telefono', 'Número'], ['inversion', 'Inversión'], ['fecha', 'Última call'], ['asignado', 'Asignado'], ['etapa', 'Etapa']],
    cuotas: [['nombre', 'Lead'], ['segmento', 'Seg'], ['telefono', 'Número'], ['vencido', 'Vencido'], ['asignado', 'Asignado'], ['etapa', 'Etapa']],
};
/** Por defecto baja primero: plata, atraso y fechas. */
export const bajaPrimero = (k) => ['inversion', 'vencido', 'atraso', 'fecha'].includes(k);
export function ordenar(casos, { k, asc }) {
    const de = valor[k] || valor.proxima, s = asc ? 1 : -1;
    return [...casos].sort((a, b) => { const x = de(a), y = de(b); return (x < y ? -1 : x > y ? 1 : 0) * s || plano(a.nombre).localeCompare(plano(b.nombre)); });
}

const tramoAtraso = (d) => (d <= 15 ? 'Hasta 15 días' : d <= 30 ? '16 a 30 días' : d <= 60 ? '31 a 60 días' : 'Más de 60 días');
const DIMENSIONES = {
    etapa: { label: 'Etapa', de: (c) => etapaDe(c.etapa).label, orden: (c) => ETAPAS.findIndex((e) => e.id === c.etapa) },
    inversion: { label: 'Inversión', de: (c) => c.inversion || SIN, orden: (c) => -(c.inversion_nivel ?? -1) },
    formacion: { label: 'Formación', de: (c) => c.formacion || SIN },
    asignado: { label: 'Asignado', de: (c) => c.asignado || 'Sin asignar' },
    closer: { label: 'Closer', de: (c) => c.closer || 'Sin asignar' },
    pais: { label: 'País', de: (c) => c.pais_nombre || SIN },
    resultado: { label: 'Qué pasó', de: (c) => resultadoDe(c)?.label || SIN },
    segmento: { label: 'Segmento', de: (c) => (c.segmento ? 'Segmento ' + c.segmento : SIN) },
    programa: { label: 'Programa', de: (c) => c.programa || SIN },
    atraso: { label: 'Atraso', de: (c) => tramoAtraso(c.dias_atraso || 0), orden: (c) => c.dias_atraso || 0 },
};
const POR_PROTOCOLO = {
    cash: ['etapa', 'segmento', 'resultado', 'inversion', 'formacion', 'pais', 'asignado', 'closer'],
    cuotas: ['etapa', 'segmento', 'atraso', 'programa', 'formacion', 'pais', 'asignado', 'closer'],
};
export const dimensionesDe = (protocolo) => POR_PROTOCOLO[protocolo].map((k) => ({ k, ...DIMENSIONES[k] }));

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
const ACTIVAS = ['seguimiento', 'propuesta', 'mensual', 'acepto'];
/** ¿La última call cae en el período? `tramo`: {desde, fin} en milisegundos (`fin` exclusivo; null = sin límite). */
export function enTramo(caso, tramo) {
    if (!tramo || (tramo.desde == null && tramo.fin == null) || !caso.fecha || ACTIVAS.includes(caso.etapa)) return true;
    const t = new Date(caso.fecha).getTime();
    return (tramo.desde == null || t >= tramo.desde) && (tramo.fin == null || t < tramo.fin);
}
/** ¿Pasa por «pendientes o todas», la etapa elegida, la búsqueda y los filtros? */
export function pasa(caso, { cuales, etapa, q, filtros }) {
    if (cuales === 'toca' && !caso.toca) return false;
    if (etapa && caso.etapa !== etapa) return false;
    if (q) {
        const t = plano(q), n = soloDigitos(q);
        if (!plano(caso.nombre).includes(t) && !plano(caso.ig).includes(t) && !plano(caso.email).includes(t) && !(n.length > 2 && soloDigitos(caso.telefono).includes(n))) return false;
    }
    return Object.entries(filtros || {}).every(([k, v]) => v == null || DIMENSIONES[k]?.de(caso) === v);
}
/** Las opciones de un filtro con cuántos hay de cada una. */
export function opcionesDe(casos, k) {
    return agrupar(casos, k).map((g) => ({ value: g.nombre, label: g.nombre, count: g.filas.length }));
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
