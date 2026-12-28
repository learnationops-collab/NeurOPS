// Los leads de ejemplo de Inbox › Confirmaciones y cómo los devuelve la API (las mismas formas que `/closer/deck`,
// `/inbox/confirmaciones/datos`, `/inbox/conversaciones/<id>` y `/ficha/lead`). Todos los ids son negativos.
const MIN = 60000;
const dos = (n) => String(n).padStart(2, '0');
export const ANDY = -901, MARLON = -902;
const CLOSERS = { [ANDY]: 'Andy', [MARLON]: 'Marlon' };
export const LINEA = { clave: 'practica', nombre: 'práctica', telefono: '000' };
const zona = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const hora = (d) => `${dos(d.getHours())}:${dos(d.getMinutes())}`;

/** Dentro de `min` minutos, sin pasarse de hoy (de noche se amontonan antes de las 23:55) y en múltiplos de 5. */
function luego(base, min) {
    const d = new Date(base + min * MIN);
    d.setMinutes(Math.floor(d.getMinutes() / 5) * 5, 0, 0);
    const fin = new Date(base);
    fin.setHours(23, 55, 0, 0);
    return min > 0 && d > fin ? fin : d;
}
export function enDias(base, dias, h) {
    const d = new Date(base);
    d.setDate(d.getDate() + dias);
    d.setHours(h, 0, 0, 0);
    return d.toISOString();
}

function lead(S, { id, nombre, closer, en, chat = [], ...extra }) {
    const inicio = luego(S.base, en);
    return {
        id, nombre, closer, contacto: id - 1000, inicio: inicio.toISOString(), paso: en < 0, etapa: 'por_contactar',
        confirma: null, enviados: 0, fija: '', notas: [], apagados: [], res: null,
        // [de, texto, hace cuántos minutos]; {hora} es la de su llamada.
        chat: chat.map(([de, t, hace], i) => mensaje(id * 100 - i, de, t.replace('{hora}', hora(inicio)), S.base - hace * MIN)),
        ...extra,
    };
}
const mensaje = (id, de, texto, en) => ({ id, de, texto, en: new Date(en).toISOString() });
export function decir(l, de, texto, demora = 0) { l.chat.push(mensaje(l.id * 100 - l.chat.length, de, texto, Date.now() + demora)); }

const DIAS = {
    ayuda: (S) => [
        lead(S, { id: -101, nombre: 'Martín Acosta', closer: ANDY, en: 40, etapa: 'confirmado',
            chat: [['vos', '¿Te queda bien hoy a las {hora}?', 130], ['lead', 'Perfecto, ahí estaré', 120]] }),
        lead(S, { id: -102, nombre: 'Valentina Ríos', closer: ANDY, en: 80,
            responde: 'Hola, sí, me queda bien. ¿La llamada es por Meet? Estudio de noche y me cuesta organizarme.' }),
        lead(S, { id: -103, nombre: 'Camilo Torres', closer: MARLON, en: 200, pide: enDias(S.base, 1, 18), pideTexto: 'mañana a las 18:00',
            chat: [['vos', '¿Te queda bien hoy a las {hora}?', 95], ['lead', 'Me surgió una guardia. ¿Puede ser mañana a las 18:00?', 30]] }),
        lead(S, { id: -104, nombre: 'Lucía Fernández', closer: ANDY, en: -300,
            chat: [['vos', 'Hola Lucía, Andy te está esperando en el Meet', 295], ['vos', '¿Querés que lo pasemos para otro horario?', 270]] }),
    ],
    solo: (S) => [
        lead(S, { id: -201, nombre: 'Diego Ramírez', closer: ANDY, en: 60,
            responde: 'Hola, sí, confirmo. Ya hice dos cursos y no me funcionaron.' }),
        lead(S, { id: -202, nombre: 'Sofía Paredes', closer: MARLON, en: 150, pide: enDias(S.base, 1, 19), pideTexto: 'mañana a las 19:00',
            chat: [['vos', '¿Te queda bien hoy a las {hora}?', 100], ['lead', 'Hoy se me complicó. ¿Mañana a las 19:00 puede ser?', 45]] }),
        lead(S, { id: -203, nombre: 'Paula Méndez', closer: ANDY, en: 230,
            chat: [['vos', '¿Te queda bien hoy a las {hora}?', 90], ['lead', 'Al final no voy a hacerla. Este año no rindo, prefiero cancelar.', 25]] }),
        lead(S, { id: -204, nombre: 'Jorge Lima', closer: MARLON, en: -360,
            chat: [['vos', 'Hola Jorge, Marlon te está esperando en el Meet', 355], ['vos', '¿Pudiste entrar?', 340]] }),
    ],
};
/** Un día de ejemplo. `leads` se vuelve a armar igual para repetir solo los que fallaron. */
export function crear(etapa) {
    const S = { etapa, base: Date.now(), abierta: null };
    S.leads = DIAS[etapa](S);
    return S;
}
export function repetir(S, ids) {
    const nuevos = crear(S.etapa);
    S.base = nuevos.base;
    S.leads = S.leads.map((l) => (ids.includes(l.id) ? nuevos.leads.find((n) => n.id === l.id) : l));
    S.abierta = null;
}

export const plantilla = (l) => `Hola ${l.nombre.split(' ')[0]}, te escribimos de Learnation. Tenés tu llamada con ${CLOSERS[l.closer]} hoy a las ${hora(new Date(l.inicio))}. ¿Te queda bien ese horario?`;

// ---- Las respuestas de la API ----
export const filaDeck = (l) => ({ id: l.id, lead_name: l.nombre, closer_name: CLOSERS[l.closer], start_time: l.inicio, confirmation_stage: l.etapa,
    result: l.etapa === 'confirmado' ? 'Confirmado' : null });

function recordatorio(l, tipo) {
    const a = new Date(new Date(l.inicio) - (tipo === 'r24' ? 24 : 1) * 60 * MIN).toISOString();
    if (l.apagados.includes(tipo)) return { tipo, a, estado: 'apagado', detalle: 'Lo apagaste vos' };
    return new Date(a) < Date.now() ? { tipo, a, estado: 'enviado', en: a } : { tipo, a, estado: 'programado' };
}
export function datos(leads) {
    return {
        recordatorios_activos: true,
        agendas: Object.fromEntries(leads.map((l) => {
            const ult = l.chat[l.chat.length - 1];
            return [l.id, { primero: null, contacto_id: ult ? l.contacto : null, ventana_hasta: null,
                ultimo: ult ? { texto: ult.texto, del_lead: ult.de === 'lead', en: ult.en } : null,
                recordatorios: [recordatorio(l, 'r24'), recordatorio(l, 'r1')] }];
        })),
    };
}
export function conversacion(l) {
    const suyos = l.chat.filter((m) => m.de === 'lead');
    return {
        seguimientos: [], avance: {}, tareas: [], canal: null, fases: [], citas: [], asignado: null, entrada: null, cliente: null,
        etiquetas: [], ejecucion: null, recorrido: [],
        notas: l.notas.filter((n) => n.enChat).map((n) => ({ id: n.id, tipo: 'note', tema: n.tema, autor: 'Vos', texto: n.texto, en: n.en })),
        contacto: { id: l.contacto, igsid: `wa:practica${l.contacto}`, username: null, nombre: l.nombre, variables: {},
            ultimo_entrante_en: suyos.length ? suyos[suyos.length - 1].en : null, bot_pausado_hasta: null, resuelta_en: null, lead_vio_en: null },
        mensajes: l.chat.map((m) => ({
            id: m.id, direccion: m.de === 'lead' ? 'entrante' : 'saliente', origen: m.de === 'lead' ? 'lead' : 'otro', texto: m.texto,
            adjuntos: [], botones: [], en: m.en, nodo_id: null, autor: m.de === 'lead' ? null : 'Vos', autor_id: null, elegido: null,
            comentario: null, efecto: null, broadcast: false, responde_a: null, medio: null, seguimiento: null, seguimiento_fase: null,
            marca: null, confirma: l.confirma === m.id ? l.id : null,
        })),
    };
}

const VOCABULARIO = {
    etapas_confirmacion: [{ clave: 'por_contactar', label: 'Sin confirmar' }, { clave: 'contactado', label: 'En confirmación' },
        { clave: 'confirmado', label: 'Confirmado' }],
    motivos_cancelacion: [
        { titulo: 'Se le cruzó algo', tono: 'warning', opciones: [{ clave: 'sin_tiempo_imprevisto', label: 'Sin tiempo o imprevisto' }, { clave: 'problema_de_salud', label: 'Problema de salud' }] },
        { titulo: 'Interés', tono: 'info', opciones: [{ clave: 'ya_no_le_interesa', label: 'Ya no le interesa' }, { clave: 'lo_va_a_pensar', label: 'Lo va a pensar' }] },
        { titulo: 'Económicos', tono: 'error', opciones: [{ clave: 'problema_economico', label: 'Problema económico' }] },
        { titulo: 'Sin motivo', tono: 'idle', opciones: [{ clave: 'no_dio_motivo', label: 'No dio motivo' }] },
    ],
};
const PERMISOS = { confirmar: true, reportar: true, comentar: true, cobrar: false, reasignar: false, eliminar: false, eliminar_lead: false,
    editar_datos: false, triar: false, pasar_triage: false, academia: false };

export const ficha = (l) => ({
    identidad: { client_id: null, appointment_id: l.id, nombre: l.nombre, email: null, telefono: null, instagram: null, examen: null,
        programa: null, llamada: { iso: l.inicio }, closer: { id: l.closer, nombre: CLOSERS[l.closer] }, setter: null },
    estado: { clave: l.paso ? 'vencida_sin_reportar' : 'precall', etiqueta: 'Lead de ejemplo', tono: 'info', pestanas: ['conf'],
        pestana_por_defecto: 'conf', confirmable: true },
    confirmacion: { etapa: l.etapa, cerrada: l.etapa === 'confirmado', nota: l.fija },
    resultado: null, cobro: null, historial: null, formulario: null,
    comunicacion: { equipo: [], notas: l.notas.map((n) => ({ id: n.id, autor: 'Vos', rol: 'Triage', fecha: n.en, texto: n.texto, tema: n.tema, tipo: 'nota', notificados: [] })) },
    permisos: PERMISOS, vocabulario: VOCABULARIO,
});

/** Los horarios para reprogramar: mañana y los dos días siguientes, a la tarde. */
export function horarios(S, l, rol = 'closer') {
    const libres = [1, 2, 3].flatMap((d) => [17, 18, 19, 20].map((h) => enDias(S.base, d, h)));
    return {
        personas: [ANDY, MARLON].map((id) => ({ id, nombre: CLOSERS[id], rol: 'closer', tz: zona() })), actual_id: l.closer, rol,
        horarios_por_persona: rol === 'closer' ? { [ANDY]: libres, [MARLON]: libres } : {}, zona_lead: { tz: zona(), pais: null }, zonas: [],
    };
}
