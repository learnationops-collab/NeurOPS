import api from '../../services/api';
import { confirmDialog } from '../standard/Confirm';

/**
 * Todas las llamadas HTTP de la ficha, en un solo lugar.
 *
 * Las pestañas NUNCA llaman `fetch`/`axios`: reciben `onAccion(nombre, payload)` y
 * el cascarón lo resuelve acá. Así hay un único sitio donde está escrito qué ruta
 * corresponde a cada acción, y agregar una acción no obliga a tocar cuatro pestañas.
 *
 * El blueprint `/api/ficha` lo está escribiendo otro agente: las rutas de abajo son
 * las de §12 de la especificación, ni una inventada. Si el endpoint todavía no
 * existe, cada llamada falla con 404 y el modal lo muestra como error — que es
 * exactamente lo que tiene que pasar.
 */

/**
 * Lectura. Al menos uno de los ids; `client_id` sin agenda la resuelve el servidor, y
 * `person_uuid` (la persona, docs/plan_personas.md) abre la ficha de su cliente. Viajan juntos
 * mientras el backend siga pidiendo `client_id`.
 */
export const obtenerFicha = ({ appointmentId = null, clientId = null, personUuid = null, signal } = {}) => {
    const params = {};
    if (appointmentId != null) params.appointment_id = appointmentId;
    if (clientId != null) params.client_id = clientId;
    if (personUuid) params.person_uuid = personUuid;
    return api.get('/ficha/lead', { params, signal }).then(r => r.data);
};

/** La bitácora del lead por tramos (`GET /ficha/bitacora`): aparte, porque espera a la Academia. */
export const obtenerBitacora = ({ appointmentId = null, clientId = null, signal } = {}) => {
    const params = appointmentId != null ? { appointment_id: appointmentId } : { client_id: clientId };
    return api.get('/ficha/bitacora', { params, signal, timeout: 60000 }).then(r => r.data);
};

/** Lo que anotó el equipo de la Academia sobre el alumno (`GET /ficha/comentarios-academia`), para Fulfillment. */
export const obtenerComentariosAcademia = ({ appointmentId = null, clientId = null, signal } = {}) => {
    const params = appointmentId != null ? { appointment_id: appointmentId } : { client_id: clientId };
    return api.get('/ficha/comentarios-academia', { params, signal, timeout: 60000 }).then(r => r.data);
};

/** Las notas de Gemini de las reuniones de Meet con el lead (`GET /ficha/notas-meet`), para Reuniones. */
export const obtenerNotasMeet = ({ appointmentId = null, clientId = null, signal } = {}) => {
    const params = appointmentId != null ? { appointment_id: appointmentId } : { client_id: clientId };
    return api.get('/ficha/notas-meet', { params, signal, timeout: 60000 }).then(r => r.data);
};

/** Avance, seguimiento del equipo y uso del alumno (`GET /ficha/seguimiento-academia`), para Fulfillment. */
export const obtenerSeguimientoAcademia = ({ appointmentId = null, clientId = null, signal } = {}) => {
    const params = appointmentId != null ? { appointment_id: appointmentId } : { client_id: clientId };
    return api.get('/ficha/seguimiento-academia', { params, signal, timeout: 60000 }).then(r => r.data);
};

/** Si el closer de la agenda está libre a `inicio` (ISO): {estado: 'libre'|'ocupado'|'sin_calendario'|null}. */
export const obtenerHorarioLibre = (appt, inicio, { signal } = {}) =>
    api.get(`/ficha/${appt}/horario-libre`, { params: { inicio }, signal, timeout: 30000 }).then(r => r.data);

/** Los closers de «Pasar», cada uno Libre u Ocupado a la hora de la llamada (su Google Calendar y Work). */
export const obtenerClosersLibres = (appt, { signal } = {}) =>
    api.get(`/ficha/${appt}/closers-libres`, { signal, timeout: 30000 }).then(r => r.data);

/**
 * El proceso de la llamada (pestaña Resultado › Proceso, ADR-W349): lo que el closer va marcando y anotando del
 * guion, guardado en la agenda. Va aparte de `onAccion` a propósito: se autoguarda mientras se escribe, y una acción
 * recarga la ficha entera y deja un aviso por cada guardado.
 */
export const guardarProceso = (appt, estado) =>
    api.put(`/ficha/${appt}/proceso`, { estado }, { timeout: 30000 }).then(r => r.data);

/** Learnito lee lo anotado y devuelve notas (dolor, alegría, problema, intento, objeción, dato) con su repregunta. */
export const leerConLearnito = (appt, datos, { signal } = {}) =>
    api.post(`/ficha/${appt}/proceso/lectura`, datos, { signal, timeout: 60000 }).then(r => r.data);

/**
 * Mapa acción → petición. La clave es el nombre que usan las pestañas; el valor
 * recibe `(appt, payload)`.
 *
 * Las tres acciones de confirmación comparten ruta porque comparten la lógica del
 * `POST /closer/deck/<id>` que hay detrás: son parches parciales del mismo bloque.
 */
const RUTAS = {
    // Confirmación — PATCH parcial del bloque `confirmacion`.
    etapa_confirmacion: (appt, p) => api.patch(`/ficha/${appt}/confirmacion`, p),
    como_viene: (appt, p) => api.patch(`/ficha/${appt}/confirmacion`, p),
    dolores: (appt, p) => api.patch(`/ficha/${appt}/confirmacion`, p),
    nota_llamada: (appt, p) => api.patch(`/ficha/${appt}/confirmacion`, p),
    recordatorio_previo: (appt, p) => api.patch(`/ficha/${appt}/confirmacion`, p),
    cerrar_confirmacion: (appt, p) => api.patch(`/ficha/${appt}/confirmacion`, { cerrada: true, ...p }),

    // Resultado de la llamada y venta.
    reportar_resultado: (appt, p) => api.post(`/ficha/${appt}/resultado`, p),
    registrar_venta: (appt, p) => api.post(`/ficha/${appt}/venta`, p),
    // La llamada de triage: asistencia, calificación, pase al closer y low ticket.
    reportar_triage: (appt, p) => api.post(`/ficha/${appt}/triage`, p),
    // El link de Fathom (grabación y transcripción) de la agenda, aparte del reporte; vacío lo quita.
    guardar_fathom: (appt, p) => api.patch(`/ficha/${appt}/fathom`, p),

    // Agenda.
    reprogramar: (appt, p) => api.post(`/ficha/${appt}/reprogramar`, p),
    // Cancelar no es descartar: la cita no se hace pero el lead sigue en el embudo.
    cancelar: (appt, p) => api.post(`/ficha/${appt}/cancelar`, p),
    // No apareció: no contestó ni se presentó. Motivo obligatorio y, si se quiere, fecha para volver a escribirle.
    no_show: (appt, p) => api.post(`/ficha/${appt}/no-show`, p),
    // El closer ve al confirmar que no califica: cancela la llamada y la marca «Descalificada».
    descalificar: (appt, p) => api.post(`/ficha/${appt}/descalificar`, p),
    // La llamada sin resultado que el closer no tomó (era de otro): queda archivada y con un
    // seguimiento de recuperación para volver a agendar al lead (`{fecha, nota}`).
    pasar_a_recuperacion: (appt, p) => api.post(`/ficha/${appt}/recuperacion`, p),
    eliminar: (appt) => api.delete(`/ficha/${appt}`),
    // La misma puerta que `eliminar`, apuntada a una agenda del historial y no al lead entero:
    // la ficha sigue abierta en la agenda que le quede al cliente (ver FichaLeadModal).
    eliminar_agenda: (appt) => api.delete(`/ficha/${appt}`),
    // El lead entero (cliente, todas sus agendas y lo que cuelga de él): los de prueba. Con pagos o ventas solo si se
    // pide `con_plata` y el rol puede (dirección y director de marketing).
    eliminar_lead: (appt, p) => api.delete(`/ficha/${appt}/lead`, p?.con_plata ? { params: { con_plata: 1 } } : undefined),
    // Lo mismo para un lead sin ninguna agenda (solo está en el libro): se pide por su cliente, no por una agenda.
    eliminar_lead_cliente: (clienteId, p) => api.delete(`/ficha/cliente/${clienteId}/lead`, p?.con_plata ? { params: { con_plata: 1 } } : undefined),
    reasignar_closer: (appt, p) => api.patch(`/ficha/${appt}/closer`, p),
    // A la del triage elegida (`{ triage_id }`) o, sin elegir, la libre a esa hora; el evento pasa a su calendario.
    pasar_a_triage: (appt, p) => api.post(`/ficha/${appt}/pasar-a-triage`, p || {}),
    // Los datos del cliente (nombre, teléfono, correo, instagram) y el examen de la agenda,
    // corregidos en el lugar desde la cabecera. Viaja solo lo que cambió.
    editar_datos: (appt, p) => api.patch(`/ficha/${appt}/datos`, p),
    // El segmento A/B/C/D, cambiado a mano en la cabecera (de toda la persona). `{ segmento: 'B' | null }`.
    cambiar_segmento: (appt, p) => api.patch(`/ficha/${appt}/segmento`, p),
    // Las dos del historial. `estado_agenda` corrige el pre/post call de CUALQUIER agenda del
    // cliente, no solo la que la ficha tiene abierta: el id viaja en la URL (ver `onAccion`).
    estado_agenda: (appt, p) => api.patch(`/ficha/${appt}/estado`, p),
    crear_agenda: (appt, p) => api.post(`/ficha/${appt}/agenda`, p),
    // La objeción de una llamada que no cerró (`{texto}`), agregada o reemplazada desde el
    // historial en CUALQUIER agenda del cliente: el id viaja en la URL.
    guardar_objecion: (appt, p) => api.post(`/ficha/${appt}/objecion`, { texto: p.texto }),
    // La fecha (instante UTC), la fuente y/o el closer de CUALQUIER agenda del cliente; solo
    // viaja lo que cambió.
    editar_agenda: (appt, p) => api.patch(`/ficha/${appt}/agenda`, p),
    // El seguimiento de CUALQUIER agenda del cliente: un seguimiento vive en su agenda, así que el
    // id que viaja es el de esa agenda. Agendar (`PUT`) lo crea o reemplaza el que tenga; corregir
    // (`PATCH`) cambia su estado (`realizado`), su día, su tipo y/o su nota. No son el `POST` de
    // `registrar_seguimiento`, el seguimiento de cobro de Acciones.
    agendar_seguimiento: (appt, p) => api.put(`/ficha/${appt}/seguimiento`, p),
    corregir_seguimiento: (appt, p) => api.patch(`/ficha/${appt}/seguimiento`, p),
    borrar_seguimiento: (appt) => api.delete(`/ficha/${appt}/seguimiento`),
    // El plan entero del cliente; lo cobrado en Pagos no se toca.
    borrar_plan: (appt) => api.delete(`/ficha/${appt}/plan-cuotas`),
    crear_evento: (appt, p) => api.post(`/ficha/${appt}/evento`, { detalle: p.detalle }),
    // El id del evento va en la URL: `editar_evento` y `borrar_evento` lo sacan del payload.
    editar_evento: (appt, p) => api.patch(`/ficha/${appt}/evento/${p.evento_id}`, { detalle: p.detalle }),
    borrar_evento: (appt, p) => api.delete(`/ficha/${appt}/evento/${p.evento_id}`),

    // Post-venta / cobro. Un pago se registra con `registrar_venta` desde Resultado (ADR-W013).
    guardar_plan: (appt, p) => api.put(`/ficha/${appt}/plan-cuotas`, p),
    guardar_total: (appt, p) => api.patch(`/ficha/${appt}/total`, p),
    guardar_programa: (appt, p) => api.patch(`/ficha/${appt}/programa`, p),
    // La corrección a mano de un pago desde el historial: NO es `registrar_venta`, que declara una
    // venta (o un pago) y dispara todo lo que eso implica. Estas corrigen el registro y nada más. El id
    // del pago va en la URL y no viaja en el cuerpo.
    agregar_pago: (appt, p) => api.post(`/ficha/${appt}/pago`, p),
    corregir_pago: (appt, { pago_id: pagoId, ...cambios }) => api.patch(`/ficha/${appt}/pago/${pagoId}`, cambios),
    borrar_pago: (appt, p) => api.delete(`/ficha/${appt}/pago/${p.pago_id}`),
    reenviar_aviso_pago: (appt, p) => api.post(`/ficha/${appt}/pago/${p.pago_id}/aviso`, {}),
    // El comprobante de un pago (ADR-W106): Learnito lo lee y el pago queda verificado o no.
    subir_comprobante: (appt, { pago_id: pagoId, archivo }) => {
        const datos = new FormData();
        datos.append('archivo', archivo);
        return api.post(`/ficha/${appt}/pago/${pagoId}/comprobante`, datos, { timeout: 90000 });
    },
    quitar_comprobante: (appt, p) => api.delete(`/ficha/${appt}/pago/${p.pago_id}/comprobante/${p.comprobante_id}`),
    registrar_seguimiento: (appt, p) => api.post(`/ficha/${appt}/seguimiento`, p),
    dar_de_baja: (appt, p) => api.post(`/ficha/${appt}/baja`, p),
    // Deshace la baja: el cliente vuelve a deber y a las listas de cobro. No lleva cuerpo.
    revertir_baja: (appt) => api.post(`/ficha/${appt}/revertir-baja`, {}),
    // El acceso a la Academia, desde Fulfillment: corregir el mail con que entra (el acceso sale de
    // su venta), y quitar (vence hoy; pide `confirmo: true`). Ver `ficha_academia.py`.
    mail_academia: (appt, p) => api.post(`/ficha/${appt}/academia/mail`, p),
    quitar_acceso_academia: (appt, p) => api.post(`/ficha/${appt}/academia/quitar`, p),
    // Prórroga sin pago: `tipo` (sena, cortesia) y `motivo`; la fecha la calcula Work.
    prorrogar_acceso_academia: (appt, p) => api.post(`/ficha/${appt}/academia/prorroga`, p),
    reenviar_academia: (appt, p) => api.post(`/ficha/${appt}/academia/reenviar`, p),
    // Las ventas (`Sale`) del bloque Ventas de Fulfillment: el id de la venta va en la URL. Cancelar
    // pide `{motivo}`; ninguna de las dos toca los pagos ni la suscripción.
    cancelar_venta: (appt, p) => api.post(`/ficha/ventas/${p.sale_id}/cancelar`, { motivo: p.motivo }),
    reactivar_venta: (appt, p) => api.post(`/ficha/ventas/${p.sale_id}/reactivar`, {}),

    // Notas del equipo, en uno de los dos hilos de Confirmación (`tema`: 'confirmacion' | 'llamada').
    enviar_nota: (appt, p) => api.post(`/ficha/${appt}/nota`, p),
};

/**
 * Mapa consulta → petición: lo mismo que `RUTAS` pero para LEER.
 *
 * Existe aparte porque una lectura no puede pasar por `onAccion`: el cascarón recarga la ficha
 * entera y deja un aviso después de cada acción, que es lo correcto para una escritura y absurdo
 * para traer datos. Las pestañas siguen sin llamar `axios`: reciben `onConsultar`.
 */
const CONSULTAS = {
    // Cómo le va al alumno en la Academia. No viaja en `GET /ficha/lead` porque es una llamada a
    // otro sistema: si fallara, se caería la ficha entera en vez de una pestaña.
    fulfillment: (appt) => api.get(`/ficha/${appt}/fulfillment`),
    // Lo que se borraría al eliminar el lead (agendas, pagos, ventas, cuotas) para la confirmación.
    resumen_borrado: (appt) => api.get(`/ficha/${appt}/lead/borrado`),
    resumen_borrado_cliente: (clienteId) => api.get(`/ficha/cliente/${clienteId}/lead/borrado`),
    // Las ventas de la persona con su total, lo cobrado, el saldo y sus pagos (`ventas_service`).
    ventas: (appt) => api.get(`/ficha/${appt}/ventas`),
    // Cómo viene pagando el cliente el programa que se le está vendiendo (`{params: {programa}}`):
    // lo que ya pagó, lo que debe y qué tipos de pago siguen la secuencia. Depende del programa
    // que se elige en medio de la venta, por eso no viaja en la ficha.
    estado_venta: (appt, config) => api.get(`/ficha/${appt}/estado-venta`, config),
    // Lo que la nota de Gemini dice de la Momentum, para precargar su reporte (vacío si no hay nota).
    momentum_nota: (appt) => api.get(`/ficha/${appt}/momentum/nota`),
};

export const ACCIONES = Object.keys(RUTAS);

/**
 * El pago ya estaba cargado (409 con `repetido`, ADR-W710): pregunta y reintenta con la respuesta.
 * Cancelar no guarda nada y lo dice.
 */
const preguntarRepetido = async (err, reintentar) => {
    const datos = err?.response?.data;
    if (!datos?.repetido) throw err;
    const respuesta = await confirmDialog({
        title: datos.message, detail: 'Si es el mismo, se actualiza el reporte sin cargarlo otra vez.',
        confirmLabel: 'Es el mismo', altLabel: 'Es otro pago',
    });
    if (respuesta === true) return reintentar({ mismo_pago: datos.repetido.pago_id });
    if (respuesta === 'alt') return reintentar({ otro_pago: true });
    datos.message = 'No se guardó nada: falta decir si es el mismo pago.';
    throw err;
};

/**
 * Ejecuta una acción. Lanza si el nombre no está en el mapa: un typo en una pestaña
 * tiene que explotar en desarrollo, no quedar en un `no-op` silencioso que parece
 * un backend caído.
 */
export const ejecutarAccion = (nombre, appointmentId, payload = {}) => {
    const fn = RUTAS[nombre];
    if (!fn) throw new Error(`Acción de ficha desconocida: ${nombre}`);
    if (appointmentId == null) throw new Error(`La acción "${nombre}" necesita una agenda o un cliente`);
    return Promise.resolve(fn(appointmentId, payload))
        .catch(err => preguntarRepetido(err, (respuesta) => fn(appointmentId, { ...payload, ...respuesta })))
        .then(r => r?.data ?? null);
};

/** Ejecuta una consulta. Mismo trato que `ejecutarAccion` con un nombre desconocido. */
export const ejecutarConsulta = (nombre, appointmentId, config = {}) => {
    const fn = CONSULTAS[nombre];
    if (!fn) throw new Error(`Consulta de ficha desconocida: ${nombre}`);
    if (appointmentId == null) throw new Error(`La consulta "${nombre}" necesita una agenda o un cliente`);
    return Promise.resolve(fn(appointmentId, config)).then(r => r?.data ?? null);
};

/** Mensaje de error legible: el `detail` del backend gana sobre el texto de axios. */
export const mensajeDeError = (err) => err?.response?.data?.message
    || err?.response?.data?.error
    || err?.message
    || 'No se pudo completar la acción';

/**
 * La agenda en la que declarar una venta de este cliente: la suya más reciente o, si no tiene
 * ninguna, una que se crea para la venta. Es la entrada de «Declarar venta» del dock, que antes
 * era una página aparte (`/closer/sales/new`). Devuelve `{appointment_id, creada}`.
 */
export const agendaParaVender = (clientId) => api
    .post(`/ficha/cliente/${clientId}/agenda-de-venta`).then(r => r.data);

/**
 * Lo mismo para alguien que el buscador no encontró: lo crea (o, si ya estaba con ese email,
 * Instagram o teléfono, usa el suyo) y da su agenda de venta.
 * Devuelve `{appointment_id, client_id, nombre, nuevo}`.
 */
export const clienteNuevoParaVender = (datos) => api
    .post('/ficha/cliente-nuevo/agenda-de-venta', datos).then(r => r.data);

export default {
    obtenerFicha, obtenerBitacora, ejecutarAccion, ejecutarConsulta, agendaParaVender, clienteNuevoParaVender,
    ACCIONES, mensajeDeError,
};

/**
 * Antes de registrar una venta: si el correo o el Instagram ya son de otra ficha con otro nombre
 * (`GET /ficha/venta/chequeo`). Devuelve `{conflictos: [{campo, valor, nombre, client_id, reciente}]}`.
 */
export const chequearDatosVenta = ({ clientId, nombre, email, instagram, signal }) => api
    .get('/ficha/venta/chequeo', { params: { client_id: clientId, nombre, email, instagram }, signal }).then(r => r.data);

/** El archivo de un comprobante, para abrirlo en otra pestaña (la sesión viaja en la cookie). */
export const urlComprobante = (appt, pagoId, id) => `/api/ficha/${appt}/pago/${pagoId}/comprobante/${id}`;
