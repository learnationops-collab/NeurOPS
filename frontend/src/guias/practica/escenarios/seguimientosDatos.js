// Los leads de ejemplo de Inbox › Conversaciones y cómo los devuelve la API (las mismas formas que
// `/inbox/conversaciones` y `/inbox/conversaciones/<id>`). Todos los ids son negativos y las horas, relativas a ahora.
const HORA = 3600000;
const hace = (S, h) => new Date(S.base - h * HORA).toISOString();

// `chat`: [de, texto, hace cuántas horas]. `toca`: Work ya avisa que toca seguimiento. `libre`: cuántas horas después de
// su último mensaje pidió que le escriban.
function lead(S, { id, nombre, usuario, examen, fase, chat, toca = false, libre = null }) {
    return {
        id, nombre, usuario, examen, fase, toca, libre, enviados: 0, porInstagram: false, programado: null,
        chat: chat.map(([de, texto, h], i) => ({ id: id * 100 - i, de, texto, en: hace(S, h), marca: null })),
    };
}

const DIAS = {
    ayuda: (S) => [
        lead(S, { id: -301, nombre: 'Bruno Salas', usuario: 'practica.bruno', examen: 'ENARM', fase: 'conexion', chat: [
            ['vos', '¿Para qué examen te estás preparando?', 1], ['lead', 'Para el ENARM, rindo este año', 0.2]] }),
        lead(S, { id: -302, nombre: 'Renata Ibarra', usuario: 'practica.renata', examen: 'ENARM', fase: 'conexion', toca: true, chat: [
            ['vos', '¿Cómo venís con la preparación?', 8], ['lead', 'Trabajo todo el día y llego muerta a estudiar', 7],
            ['vos', 'Te entiendo. ¿Cuántas horas podés estudiar por día?', 6]] }),
        lead(S, { id: -303, nombre: 'Ignacio Vega', usuario: 'practica.ignacio', examen: 'MIR', fase: 'conexion', toca: true, chat: [
            ['vos', '¿Es la primera vez que lo rendís?', 28], ['lead', 'No, el año pasado quedé afuera por poco', 27],
            ['vos', '¿Qué sentís que te faltó esa vez?', 19]] }),
        lead(S, { id: -304, nombre: 'Mariela Quiroga', usuario: 'practica.mariela', examen: 'ENARM', fase: 'dolor', toca: true, libre: 22, chat: [
            ['vos', '¿Qué es lo que más te cuesta hoy?', 21],
            ['lead', 'Entro a una guardia larga, me desocupo mañana más o menos a esta hora', 20], ['vos', 'Dale, tranquila', 19.5]] }),
    ],
    solo: (S) => [
        lead(S, { id: -401, nombre: 'Tomás Herrera', usuario: 'practica.tomas', examen: 'ENARM', fase: 'conexion', toca: true, chat: [
            ['vos', '¿Hace cuánto venís estudiando?', 10], ['lead', 'Hace seis meses, pero me olvido de todo', 9],
            ['vos', '¿Cómo repasás lo que ya viste?', 8]] }),
        lead(S, { id: -402, nombre: 'Carla Núñez', usuario: 'practica.carla', examen: 'MIR', fase: 'conexion', toca: true, chat: [
            ['vos', '¿Cuándo rendís?', 31], ['lead', 'En enero, y siento que no llego', 30], ['vos', '¿Qué te hace sentir que no llegás?', 22]] }),
        lead(S, { id: -403, nombre: 'Julián Prado', usuario: 'practica.julian', examen: 'ENARM', fase: 'dolor', toca: true, libre: 12, chat: [
            ['vos', '¿Qué probaste hasta ahora para organizarte?', 6],
            ['lead', 'Estoy de guardia y no miro el celular. Escribime cuando salga, en unas 12 horas', 5], ['vos', 'Dale, éxitos con la guardia', 4.8]] }),
        lead(S, { id: -404, nombre: 'Florencia Duarte', usuario: 'practica.florencia', examen: 'ENARM', fase: 'conexion', chat: [
            ['lead', 'Vi el video, me sirvió un montón', 26], ['vos', '¡Qué bueno! ¿Para qué examen te preparás?', 25],
            ['lead', 'Para el ENARM. ¿Ustedes ayudan a armar el plan de estudio?', 0.3]] }),
    ],
};
/** Un día de ejemplo. `yo`: el id de quien practica, para que los leads sean suyos. */
export function crear(etapa, yo) {
    const S = { etapa, yo, base: Date.now(), abierta: null, conFiltro: false };
    S.leads = DIAS[etapa](S);
    return S;
}
/** Vuelve a armar igual solo los que fallaron. */
export function repetir(S, ids) {
    const nuevos = crear(S.etapa, S.yo);
    S.base = nuevos.base;
    S.leads = S.leads.map((l) => (ids.includes(l.id) ? nuevos.leads.find((n) => n.id === l.id) : l));
    S.abierta = null;
}

export function decir(l, texto, marca) {
    l.chat.push({ id: l.id * 100 - l.chat.length, de: 'vos', texto, en: new Date().toISOString(), marca });
}
const ultimoDe = (l, de) => [...l.chat].reverse().find((m) => m.de === de) || null;
export const entranteEn = (l) => Date.parse(ultimoDe(l, 'lead').en);
/** ¿Esa hora cae dentro de las 24 h de su último mensaje? Después, Instagram no deja que salga solo. */
export const saleSolo = (l, ms) => ms - entranteEn(l) < 24 * HORA;
export const antesDeLoPedido = (l, ms) => l.libre != null && ms - entranteEn(l) < l.libre * HORA;
export const esperaRespuesta = (l) => l.chat[l.chat.length - 1].de === 'lead';

// ---- Las respuestas de la API ----
const AVISO = 'Toca seguimiento 1';
const tocaAhora = (l) => l.toca && !l.enviados;
const contacto = (l) => ({
    id: l.id, igsid: `practica${l.id}`, username: l.usuario, nombre: l.nombre, ultimo_entrante_en: ultimoDe(l, 'lead').en,
    resuelta_en: null, lead_vio_en: null,
});
function avance(l) {
    const envio = ultimoDe(l, 'vos');
    return {
        etapas: { auto: 'completada', manual: 'progreso', agenda: 'pendiente' }, agenda_en: null, etapa: 'conversando', inicio: l.chat[0].en,
        ultimo_envio: envio ? { de: 'equipo', en: envio.en } : null, sin_leer: esperaRespuesta(l) ? 1 : 0, tarea: null, fase: l.fase,
    };
}
// Los marcados desde la última respuesta del lead, numerados como en el chat.
function numerados(l) {
    let n = 0;
    return l.chat.map((m) => { if (m.de === 'lead') n = 0; else if (m.marca) { n += 1; return n; } return null; });
}
export function fila(S, l) {
    const u = l.chat[l.chat.length - 1];
    const n = numerados(l).filter(Boolean).length;
    return {
        ...contacto(l), nombre_real: null, mensajes: l.chat.length, ultimo_en: u.en, ultimo_texto: u.texto, ultimo_adjunto: null,
        ultimo_de: u.de === 'lead' ? 'lead' : 'otro', ultimo_autor: u.de === 'lead' ? null : { id: S.yo, username: 'Vos' },
        seguimiento: l.programado?.enviar_en || null, toca: tocaAhora(l) ? `${AVISO}: lo pide la cadencia de su fase` : null,
        seguimientos_hechos: n ? { [l.fase]: { n, en: u.en, resp: false } } : {}, racha: u.de === 'lead' ? null : { n, desde: u.en, ultimo: u.en },
        bot_pausado: false, broadcast: null, broadcast_contesto: null, broadcast_estado: null, examen: l.examen, funnel: null, califica: null,
        flujo: null, paso: null, ejecucion: null, asignado: { id: S.yo, username: 'Vos', campana: null }, canal: null, etiquetas: [],
        cerrada: false, coincide: null, ...avance(l),
    };
}
export function conversacion(S, l) {
    const numeros = numerados(l);
    const aviso = { id: l.id * 1000, texto: AVISO, audio: null, estado: 'aviso', detalle: null, enviar_en: l.chat[l.chat.length - 1].en,
        autor: null, cadencia: 'practica', vigente: true };
    return {
        seguimientos: [...(l.programado ? [l.programado] : []), ...(tocaAhora(l) ? [aviso] : [])],
        avance: avance(l), notas: [], tareas: [], canal: null, fases: [], citas: [], asignado: { id: S.yo, username: 'Vos', campana: null },
        entrada: null, cliente: null, etiquetas: [], ejecucion: null, recorrido: [],
        contacto: { ...contacto(l), variables: { examen: l.examen }, bot_pausado_hasta: null },
        mensajes: l.chat.map((m, i) => ({
            id: m.id, direccion: m.de === 'lead' ? 'entrante' : 'saliente', origen: m.de === 'lead' ? 'lead' : 'otro', texto: m.texto,
            adjuntos: [], botones: [], en: m.en, nodo_id: null, autor: m.de === 'lead' ? null : 'Vos', autor_id: m.de === 'lead' ? null : S.yo,
            elegido: null, comentario: null, efecto: null, broadcast: false, responde_a: null, medio: null, seguimiento: numeros[i],
            seguimiento_fase: numeros[i] ? l.fase : null, marca: m.marca, confirma: null, auto: false,
        })),
    };
}
