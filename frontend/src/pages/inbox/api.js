// Llamadas del área Inbox a /api/inbox (app/automatizaciones/api.py).
import api from '../../services/api';
import { setHumanAgent } from './conversaciones/ventana';

const datos = (r) => r.data;

export const inboxApi = {
    estado: () => api.get('/inbox/estado').then(datos),
    flujos: () => api.get('/inbox/flujos').then((r) => r.data.flujos),
    flujo: (id) => api.get(`/inbox/flujos/${id}`).then(datos),
    crearFlujo: (nombre, grafo) => api.post('/inbox/flujos', grafo ? { nombre, grafo } : { nombre }).then(datos),
    guardarFlujo: (id, cambios) => api.put(`/inbox/flujos/${id}`, cambios).then(datos),
    publicarFlujo: (id) => api.post(`/inbox/flujos/${id}/publicar`).then(datos),
    pausarFlujo: (id) => api.post(`/inbox/flujos/${id}/pausar`).then(datos),
    activarFlujo: (id) => api.post(`/inbox/flujos/${id}/activar`).then(datos),
    borrarFlujo: (id) => api.delete(`/inbox/flujos/${id}`),
    // Editor por macroetapas (app/automatizaciones/api_lienzo.py, ADR-W299): chequeos de «Publicar» e historial.
    revisionFlujo: (id) => api.get(`/inbox/flujos/${id}/revision`).then(datos),
    versionesFlujo: (id) => api.get(`/inbox/flujos/${id}/versiones`).then(datos),
    // Solo los textos de la versión publicada (app/automatizaciones/api_mensajes.py)
    mensajesFlujo: (id) => api.get(`/inbox/flujos/${id}/mensajes`).then(datos),
    guardarMensajes: (id, cambios) => api.put(`/inbox/flujos/${id}/mensajes`, { cambios }).then(datos),
    // Cómo le va a cada variante A/B: { pasos: { nodo_id: { desde, variantes: { a|b|c: { enviados, contestaron } } } } } (ADR-W628)
    variantesFlujo: (id) => api.get(`/inbox/flujos/${id}/variantes`).then(datos),
    // { conversaciones, mediana_respuesta, medianas_setters, broadcasts, human_agent }. `human_agent` fija la ventana de
    // Instagram. `broadcast`: solo los de ese broadcast de taller, contestaran o no (ADR-W369).
    // `fases` (ids con coma): todas las de esas etapas y solo esas, sin el tope (Ops y Ventas, 14/12/2026).
    // `asignado` (con `fases`): solo las de ese setter.
    conversaciones: (buscar, limite, broadcast, fases, mes, asignado) => api.get('/inbox/conversaciones', {
        params: { ...(buscar ? { buscar } : {}), ...(limite ? { limite } : {}), ...(broadcast ? { broadcast } : {}),
            ...(fases ? { fases } : {}), ...(fases && asignado ? { asignado } : {}), ...(buscar && mes ? { mes } : {}) } })
        .then((r) => { setHumanAgent(r.data.human_agent); return r.data; }),
    conversacion: (id) => api.get(`/inbox/conversaciones/${id}`).then(datos),
    // Inbox › Confirmaciones (app/automatizaciones/api_confirmaciones.py, ADR-W623): la conversación y los
    // recordatorios de cada llamada, y apagar o prender un recordatorio de una sola.
    confirmaciones: (ids) => api.get('/inbox/confirmaciones/datos', { params: { agendas: ids.join(',') } }).then(datos),
    recordatorio: (agendaId, tipo, on) => api.post(`/inbox/confirmaciones/${agendaId}/recordatorio`, { tipo, on }).then(datos),
    confirmarConMensaje: (agendaId, mensajeId, on) => api.post(`/inbox/confirmaciones/${agendaId}/confirmada`, { mensaje_id: mensajeId, on }).then(datos),
    // Acciones del setter (app/automatizaciones/api_acciones.py)
    pasos: (id) => api.get(`/inbox/conversaciones/${id}/pasos`).then(datos),
    moverEnFlujo: (id, cuerpo) => api.post(`/inbox/conversaciones/${id}/flujo`, cuerpo).then(datos),
    bot: (id, pausado) => api.post(`/inbox/conversaciones/${id}/bot`, { pausado }).then(datos),
    // Etiquetas (app/automatizaciones/api_etiquetas.py): { grupos: [{ id, name, color, exclusive, tags }], sueltas }
    etiquetas: () => api.get('/inbox/etiquetas').then(datos),
    crearGrupoEtiquetas: (grupo) => api.post('/inbox/etiquetas/grupos', grupo).then(datos),
    ponerEtiqueta: (id, etiqueta) => api.post(`/inbox/conversaciones/${id}/etiquetas`, etiqueta).then((r) => r.data.etiquetas),
    sacarEtiqueta: (id, tagId) => api.delete(`/inbox/conversaciones/${id}/etiquetas/${tagId}`).then((r) => r.data.etiquetas),
    // Lo que el setter trabaja sobre la conversación (app/automatizaciones/api_trabajo.py)
    // «Activo / Inactivo» del setter (ADR-W245).
    actividad: () => api.get('/inbox/actividad').then(datos),
    misStats: () => api.get('/inbox/mis-stats').then(datos),
    cambiarActividad: (activo) => api.put('/inbox/actividad', { activo }).then(datos),
    leido: (id) => api.post(`/inbox/conversaciones/${id}/leido`, null, { conservarCache: true }),
    resuelta: (id, si) => (si ? api.post(`/inbox/conversaciones/${id}/resuelta`)
        : api.delete(`/inbox/conversaciones/${id}/resuelta`)).then(datos),
    asignar: (id, setterId) => api.post(`/inbox/conversaciones/${id}/asignar`, { setter_id: setterId }).then(datos),
    moverEtapa: (id, etapa) => api.put(`/inbox/conversaciones/${id}/etapa`, { etapa }).then(datos),
    // Fases del setting, canal, citas y etiquetado de varias (app/automatizaciones/api_fases.py, ADR-W184)
    moverFase: (id, fase) => api.put(`/inbox/conversaciones/${id}/fase`, { fase }).then(datos),
    marcarCanal: (id, canal) => api.put(`/inbox/conversaciones/${id}/canal`, { canal }).then(datos),
    anotarCita: (id, cita) => api.post(`/inbox/conversaciones/${id}/citas`, cita).then(datos),
    etiquetarVarias: (contactos, etiquetas) => api.post('/inbox/etiquetas/masivo', { contactos, etiquetas }).then(datos),
    // `leido` o `resuelta` (no requiere respuesta) a varias de una vez (ADR-W274).
    cerrarVarias: (contactos, accion) => api.post('/inbox/conversaciones/masivo', { contactos, accion }).then(datos),
    corregirVariable: (id, campo, valor) => api.put(`/inbox/conversaciones/${id}/variables`, { campo, valor }).then(datos),
    crearNota: (id, texto, tema) => api.post(`/inbox/conversaciones/${id}/notas`, { texto, tema }).then(datos),
    crearTarea: (id, tarea) => api.post(`/inbox/conversaciones/${id}/tareas`, tarea).then(datos),
    cambiarTarea: (tareaId, hecha) => api.put(`/inbox/tareas/${tareaId}`, { hecha }).then(datos),
    misTareas: () => api.get('/inbox/tareas').then((r) => r.data.tareas),
    // Biblioteca del equipo (app/automatizaciones/api_biblioteca.py)
    rapidas: () => api.get('/inbox/respuestas-rapidas').then((r) => r.data.respuestas),
    crearRapida: (r) => api.post('/inbox/respuestas-rapidas', r).then(datos),
    borrarRapida: (rid) => api.delete(`/inbox/respuestas-rapidas/${rid}`),
    // Propuestas de cambios de estructura (ADR-W147): el setter propone, admin/operador/dirección aprueban.
    paraProponer: (id) => api.get(`/inbox/flujos/${id}/para-proponer`).then(datos),
    proponer: (id, grafo, nota) => api.post(`/inbox/flujos/${id}/propuestas`, { grafo, nota }).then(datos),
    propuestas: () => api.get('/inbox/propuestas').then(datos),
    propuesta: (pid) => api.get(`/inbox/propuestas/${pid}`).then(datos),
    aprobarPropuesta: (pid, respuesta) => api.post(`/inbox/propuestas/${pid}/aprobar`, { respuesta }).then(datos),
    rechazarPropuesta: (pid, respuesta) => api.post(`/inbox/propuestas/${pid}/rechazar`, { respuesta }).then(datos),
    // La pregunta a Learnito con el contexto del lead (ADR-W150): `pedido` es lo escrito en la caja, si hay.
    preguntaLearnito: (cid, pedido, intencion) => api.get(`/inbox/conversaciones/${cid}/learnito`, { params: { pedido, intencion } }).then(datos),
    // Una foto para el chat (multipart `file`) → { id, url }; se manda con `escribir` y `imagen_id` (ADR-W712).
    subirImagen: (form) => api.post('/inbox/imagenes', form).then(datos),
    // Seguimiento condicional: `{ horas, texto | audio_id, pausar }`; sale si el lead no respondió. En WhatsApp también
    // `{ plantilla: { nombre, idioma, agenda? }, enviar_en }`. `aunque_responda`: sale igual (ADR-W712).
    programarSeguimiento: (cid, cuerpo) => api.post(`/inbox/conversaciones/${cid}/seguimientos`, cuerpo).then(datos),
    cancelarSeguimiento: (sid) => api.delete(`/inbox/seguimientos/${sid}`).then(datos),
    // El programado que pasó las 24 h: lo manda la persona, en el momento (ADR-W283).
    mandarSeguimiento: (sid) => api.post(`/inbox/seguimientos/${sid}/mandar`).then(datos),
    // Seguimiento por Instagram (ADR-W286): se abrió su chat en la app; el eco queda marcado como seguimiento.
    abrirEnInstagram: (id, texto) => api.post(`/inbox/conversaciones/${id}/por-instagram`, { texto }).then(datos),
    // «Conectar Instagram» (ADR-W286): estado del token y la URL del login con Instagram. Solo quien edita.
    conexionInstagram: () => api.get('/inbox/instagram/conexion').then(datos),
    conectarInstagram: () => api.get('/inbox/instagram/conectar').then(datos),
    // Marcar o desmarcar un mensaje del equipo como seguimiento (ADR-W255).
    marcarSeguimiento: (mid, marca) => api.post(`/inbox/mensajes/${mid}/seguimiento`, { marca }).then(datos),
    // Escribirle al lead: `{ texto }` o `{ audio_id }`, y `pausar` (el bot, por defecto sí).
    // WhatsApp pasadas las 24 h (ADR-W295): las plantillas aprobadas y mandar una `{ nombre, idioma, seguimiento? }`.
    plantillasWhatsapp: (contactoId) => api.get('/inbox/whatsapp/plantillas', { params: { contacto: contactoId } }).then((r) => r.data.plantillas),
    mandarPlantilla: (cid, cuerpo) => api.post(`/inbox/conversaciones/${cid}/plantilla`, cuerpo).then(datos),
    escribir: (cid, cuerpo) => api.post(`/inbox/conversaciones/${cid}/escribir`, cuerpo).then(datos),
    audios: () => api.get('/inbox/audios').then((r) => r.data.audios),
    subirAudio: (form) => api.post('/inbox/audios', form).then(datos),
    archivoAudio: (aid) => api.get(`/inbox/audios/${aid}/archivo`, { responseType: 'blob' }).then(datos),
    borrarAudio: (aid) => api.delete(`/inbox/audios/${aid}`),
    // { desde, hasta, campanas: [{ ..., metricas }] } (app/automatizaciones/api_campanas.py)
    campanas: (desde, hasta) => api.get('/inbox/campanas', { params: { desde, hasta } }).then(datos),
    crearCampana: (campana) => api.post('/inbox/campanas', campana).then(datos),
    guardarCampana: (id, campana) => api.put(`/inbox/campanas/${id}`, campana).then(datos),
    borrarCampana: (id) => api.delete(`/inbox/campanas/${id}`),
    // Los días sin setters (app/automatizaciones/api_inactividad.py): { activa, desde, disponible, sin_mensajes }
    inactividad: () => api.get('/inbox/inactividad').then(datos),
    cambiarInactividad: (activa) => api.put('/inbox/inactividad', { activa }).then(datos),
    campanasMeta: () => api.get('/inbox/campanas/meta').then((r) => r.data.campanas),
    // La Guía del setting (app/automatizaciones/api_guia.py, ADR-W197). Una por embudo (ADR-W204): sin embudo, Conversión.
    guia: (embudo) => api.get('/inbox/guia', { params: embudo ? { embudo } : undefined }).then(datos),
    publicarGuia: (contenido, base, nota, embudo) => api.put('/inbox/guia', { contenido, base, nota }, { params: embudo ? { embudo } : undefined }).then(datos),
    historialGuia: (embudo) => api.get('/inbox/guia/historial', { params: embudo ? { embudo } : undefined }).then((r) => r.data.versiones),
    restaurarGuia: (vid) => api.post(`/inbox/guia/versiones/${vid}/restaurar`).then(datos),
    propuestasGuia: () => api.get('/inbox/guia/propuestas').then((r) => r.data.propuestas),
    proponerGuia: (texto, etapa) => api.post('/inbox/guia/propuestas', { texto, etapa }).then(datos),
    responderPropuestaGuia: (pid, estado, respuesta) => api.put(`/inbox/guia/propuestas/${pid}`, { estado, respuesta }).then(datos),
    // Embudos (app/automatizaciones/api_embudos.py, ADR-W204)
    embudos: () => api.get('/inbox/embudos').then(datos),
    crearEmbudo: (embudo) => api.post('/inbox/embudos', embudo).then(datos),
    guardarEmbudo: (slug, cambios) => api.put(`/inbox/embudos/${slug}`, cambios).then(datos),
    simularEmbudo: (slug, acciones, borrador) => api.post(`/inbox/embudos/${slug}/simular`, { acciones, borrador }).then(datos),
    catalogo: () => api.get('/inbox/catalogo').then((r) => r.data.mensajes),
    setters: () => api.get('/inbox/setters').then((r) => r.data.setters),
    asignables: () => api.get('/inbox/asignables').then((r) => r.data.setters),
};
