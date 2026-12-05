// Datos inventados del mockup: el equipo es el real (nombres), los alumnos y leads no existen.
const PERSONAS = {
  mario: { nombre: 'Mario', rol: 'Admin', color: '#7C5CFF', areas: ['general', 'ventas', 'fulfillment', 'desarrollo'] },
  santi: { nombre: 'Santiago', rol: 'Operador', color: '#2F80ED', areas: ['general', 'ventas', 'fulfillment', 'desarrollo'] },
  dari: { nombre: 'Dari', rol: 'CES', color: '#2FBF8F', areas: ['general', 'fulfillment'] },
  andres: { nombre: 'Andrés', rol: 'Consultor', color: '#E0803A', areas: ['general', 'fulfillment'] },
  belu: { nombre: 'Belu', rol: 'Rendimiento', color: '#B05CC8', areas: ['general', 'fulfillment'] },
  marlon: { nombre: 'Marlon', rol: 'Closer', color: '#D9466F', areas: ['general', 'ventas', 'fulfillment'] },
  elias: { nombre: 'Elias', rol: 'Setter', color: '#C9A227', areas: ['general', 'ventas'] },
  paula: { nombre: 'Paula', rol: 'Setter', color: '#3FB6C8', areas: ['general', 'ventas'] },
  kerwin: { nombre: 'Kerwin', rol: 'Marketing', color: '#8A8F98', areas: ['general', 'ventas', 'desarrollo'] },
};

// Qué pide cada mención: lo elige quien escribe.
const INTENCIONES = {
  info: { label: 'Para que sepas', corto: 'Para que sepas', icono: 'ojo', cierre: 'Visto' },
  pregunta: { label: 'Pregunta', corto: 'Pregunta', icono: 'pregunta', cierre: 'Respondida' },
  pedido: { label: 'Pedido', corto: 'Pedido', icono: 'tarea', cierre: 'Hecho' },
};

// Los canales, limpios: de 20 a 12. tipo = cómo se ve el canal.
const AREAS = [
  { key: 'general', label: 'General', canales: [
    { key: 'equipo', nombre: 'Equipo', icono: 'gente', tipo: 'charla', nuevos: 2 },
    { key: 'novedades', nombre: 'Novedades', icono: 'campana', tipo: 'novedades', nuevos: 1 },
  ] },
  { key: 'ventas', label: 'Ventas', canales: [
    { key: 'ventas', nombre: 'Ventas', icono: 'mensaje', tipo: 'charla', nuevos: 5 },
    { key: 'agendas-venta', nombre: 'Agendas', icono: 'calendario', tipo: 'agendas', nuevos: 3, nota: 'Las nuevas de los setters' },
    { key: 'wins', nombre: 'Wins', icono: 'llama', tipo: 'wins', nuevos: 1 },
    { key: 'reportes-venta', nombre: 'Reportes de hoy', icono: 'reporte', tipo: 'reportes', nuevos: 0 },
  ] },
  { key: 'fulfillment', label: 'Fulfillment', canales: [
    { key: 'fulfillment', nombre: 'Fulfillment', icono: 'mensaje', tipo: 'charla', nuevos: 3, nota: 'Junta #general y #estudiantes' },
    { key: 'onboarding', nombre: 'Onboarding', icono: 'mas', tipo: 'onboarding', nuevos: 1 },
    { key: 'exitos', nombre: 'Casos de éxito', icono: 'trofeo', tipo: 'exitos', nuevos: 1, nota: 'Victorias y testimonios' },
    { key: 'reportes-equipo', nombre: 'Reportes de hoy', icono: 'reporte', tipo: 'reportes', nuevos: 0 },
  ] },
  { key: 'desarrollo', label: 'Desarrollo', canales: [
    { key: 'desarrollo', nombre: 'Desarrollo', icono: 'codigo', tipo: 'charla', nuevos: 0, nota: 'Junta los cuatro de Discord' },
  ] },
];

// Casos: la conversación de un alumno (Fulfillment) o de un lead (Ventas/Marketing) vive en su ficha.
const CASOS = {
  a1: { tipo: 'alumno', nombre: 'Lucía Ferreyra', sub: 'Residency Roadmap · cuota 3 de 4', area: 'fulfillment', dueno: 'dari',
    estado: 'Baja en curso', tono: 'rojo', abierto: true,
    datos: [['Programa', 'Residency Roadmap'], ['Vence', '18/01'], ['Cobrado', '3 de 4 cuotas'], ['Closer', 'Marlon']],
    eventos: [
      { tipo: 'baja', texto: 'Baja pedida por el closer: no puede pagar la cuota 4', de: 'marlon', hora: 'ayer 18:20' },
    ],
    pasos: [{ t: 'Retirar accesos', hecho: true }, { t: 'Sacar de los grupos', hecho: false }, { t: 'Cancelar sesiones con Andrés', hecho: false }],
    hilo: [
      { id: 101, de: 'dari', hora: 'ayer 18:41', texto: 'Ok, ya le saqué los accesos. Mañana la saco de los grupos.' },
    ],
    tareas: [{ titulo: 'Baja de Lucía Ferreyra: grupos y sesiones', quien: 'dari', estado: 'En curso' }] },
  a2: { tipo: 'alumno', nombre: 'Tomás Aguirre', sub: 'Ace Learners → Residency Roadmap', area: 'fulfillment', dueno: 'andres',
    estado: 'Cambio de programa', tono: 'verde', abierto: true,
    datos: [['Programa', 'Ace Learners'], ['Pasa a', 'Residency Roadmap'], ['Pagó', 'seña 30%'], ['Closer', 'Marlon']],
    eventos: [{ tipo: 'renovacion', texto: 'Pasa de AL a RR (venta nueva de Marlon)', de: 'marlon', hora: 'hoy 10:05' }],
    pasos: [{ t: 'Asignar Residency Roadmap', hecho: true }, { t: 'Agendar la Onboarding Session', hecho: false }],
    hilo: [],
    tareas: [] },
  a3: { tipo: 'alumno', nombre: 'Gonzalo Paredes', sub: 'Residency Roadmap · venció hace 6 semanas', area: 'fulfillment', dueno: 'dari',
    estado: 'Extensión sin explicar', tono: 'ambar', abierto: true,
    datos: [['Programa', 'Residency Roadmap'], ['Venció', '24/10'], ['Acceso hasta', '05/12'], ['Closer', 'Marlon']],
    historial: [
      { cuando: '24/10', que: '+1 semana', por: 'Reactivación (protocolo)', quien: 'santi' },
      { cuando: '31/10', que: '+4 semanas', por: 'Adelantó 2 cuotas', quien: 'marlon' },
      { cuando: '28/11', que: '+1 semana', por: 'Semana de activación (a todos)', quien: 'santi' },
    ],
    eventos: [], pasos: [], hilo: [], tareas: [] },
  a4: { tipo: 'alumno', nombre: 'Melina Quiroga', sub: 'Ace Learners · reclamo', area: 'fulfillment', dueno: 'dari', prioridad: 'Ya reclamó una vez',
    estado: 'Reclamo', tono: 'rojo', abierto: true,
    datos: [['Programa', 'Ace Learners'], ['Desde', '02/10'], ['Grupo', 'sin responder 3 días'], ['Closer', 'Marlon']],
    capturas: 2,
    eventos: [], pasos: [{ t: 'Responderle en su grupo (Belu)', hecho: true }, { t: 'Mensaje de Dari con lo que va a recibir', hecho: false }],
    hilo: [{ id: 103, de: 'belu', hora: 'hoy 16:32', texto: 'Ya le respondí en el grupo: preguntaba por los prompts y avisó que subió ejecuciones.' }],
    tareas: [] },
  l1: { tipo: 'lead', nombre: 'Camila Rojas', sub: 'Agenda 15:00 con Marlon · setter Paula', area: 'ventas', dueno: 'paula',
    estado: 'No contesta', tono: 'ambar', abierto: true,
    datos: [['Agenda', 'hoy 15:00'], ['Closer', 'Marlon'], ['Setter', 'Paula'], ['Segmento', 'B']],
    eventos: [{ tipo: 'dato', texto: 'Dato mal: el número no tiene WhatsApp', de: 'marlon', hora: 'hoy 12:10' }],
    pasos: [],
    hilo: [
      { id: 102, de: 'marlon', hora: 'hoy 12:10', texto: 'El número no tiene WhatsApp, ¿tenés otro?', menciones: [{ a: 'paula', tipo: 'pregunta', estado: 'abierto' }] },
    ],
    tareas: [] },
  l2: { tipo: 'lead', nombre: 'Martín Gómez', sub: 'Agenda 17:30 con Marlon · setter Elias', area: 'ventas', dueno: 'elias',
    estado: 'Confirmada', tono: 'verde', abierto: true,
    datos: [['Agenda', 'hoy 17:30'], ['Closer', 'Marlon'], ['Setter', 'Elias'], ['Segmento', 'A']],
    eventos: [], pasos: [], hilo: [], tareas: [] },
};

// Canales de charla: cada mención lleva su intención y su estado. Un mensaje con caso es el mismo en el canal y en el caso.
const MENSAJES = {
  ventas: [
    { id: 1, de: 'mario', hora: '09:12', texto: 'Desde hoy los links de pago están fijados arriba. No los pidan más por acá.', menciones: [{ a: 'todos', tipo: 'info', vistos: ['marlon', 'elias'], faltan: ['paula', 'kerwin'] }] },
    { id: 2, de: 'elias', hora: '10:40', texto: '¿Quién toma a #Camila Rojas si Marlon no llega a las 15?', caso: 'l1', menciones: [{ a: 'marlon', tipo: 'pregunta', estado: 'abierto' }] },
    { id: 3, de: 'marlon', hora: '11:02', texto: 'Paso la grabación del workshop del jueves para quien la pidió.', menciones: [{ a: 'paula', tipo: 'info', estado: 'visto' }] },
    { id: 4, de: 'mario', hora: '11:30', texto: 'Necesito el número de confirmadas de la semana para la reunión de mañana.', menciones: [{ a: 'elias', tipo: 'pedido', estado: 'abierto', tarea: 'Pasar confirmadas de la semana (mañana)' }] },
  ],
  fulfillment: [
    { id: 11, de: 'santi', hora: '08:30', texto: 'Desde hoy Fulfillment se habla acá. Instalá la app en el teléfono y escribí algo para probar.', menciones: [{ a: 'todos', tipo: 'info', vistos: ['dari', 'andres', 'belu'], faltan: ['marlon'] }] },
    { id: 12, de: 'marlon', hora: 'ayer 18:20', texto: '#Lucía Ferreyra se da de baja: no llega con la cuota 4.', caso: 'a1', evento: 'Baja', menciones: [{ a: 'dari', tipo: 'pedido', estado: 'abierto' }] },
    { id: 13, de: 'dari', hora: '09:15', texto: '¿Quién toma las Momentum desde el lunes? Tengo una para el jueves.', menciones: [{ a: 'mario', tipo: 'pregunta', estado: 'abierto' }] },
    { id: 14, de: 'andres', hora: '10:02', texto: 'Planificación de las clases de la semana.', adjunto: 'Planificación semana 7-11.pdf', menciones: [{ a: 'mario', tipo: 'pedido', estado: 'abierto', tarea: 'Revisar la planificación de clases' }] },
    { id: 15, de: 'belu', hora: '10:40', texto: 'Felipe figura como RR en la plataforma y es Ace. ¿Lo pueden corregir?', bug: { estado: 'En curso', quien: 'santi' } },
    { id: 16, de: 'marlon', hora: '11:20', texto: '#Melina Quiroga me mandó esto: dice que no está viendo lo que esperaba.', caso: 'a4', adjunto: 'Captura de WhatsApp', prioridad: true, menciones: [{ a: 'dari', tipo: 'pedido', estado: 'abierto' }, { a: 'belu', tipo: 'info', estado: 'visto' }] },
    { id: 17, de: 'mario', hora: '12:05', texto: '#Gonzalo Paredes venció hace 6 semanas, ¿por qué sigue con acceso?', caso: 'a3', menciones: [{ a: 'dari', tipo: 'pregunta', estado: 'abierto' }] },
    { id: 18, de: 'marlon', hora: '10:05', texto: '#Tomás Aguirre pasa de AL a RR, pagó la seña.', caso: 'a2', evento: 'Cambio de programa', menciones: [{ a: 'andres', tipo: 'info', estado: 'visto' }] },
  ],
  equipo: [
    { id: 21, de: 'santi', hora: '08:30', texto: 'Ya está Team: Discord de Fulfillment quedó archivado. Cualquier cosa rara, reportala desde Bugs.', menciones: [{ a: 'todos', tipo: 'info', vistos: ['mario', 'dari', 'andres', 'marlon'], faltan: ['elias', 'paula', 'kerwin'] }] },
    { id: 22, de: 'kerwin', hora: '10:15', texto: 'Mañana a las 11 reunión de estrategia.' },
  ],
  desarrollo: [
    { id: 31, de: 'mario', hora: '09:40', texto: 'Que el closer confirme los datos antes de cargar un alumno.', menciones: [{ a: 'santi', tipo: 'pedido', estado: 'abierto', tarea: 'Confirmación de datos al cargar un alumno' }] },
    { id: 32, de: 'kerwin', hora: '10:02', texto: '¿Usamos Railway para el nuevo servicio de anuncios?', menciones: [{ a: 'santi', tipo: 'pregunta', estado: 'respondido' }] },
  ],
};

// Agendas: cada agenda nueva que consigue un setter (se festeja y se registra, como en #new-call). La tarjeta sigue
// viva: confirmada, tuvo la llamada y su resultado (lo que mandaba #agendas). Las llamadas del día el closer las ve en Work.
const AGENDAS = [
  { id: 1, setter: 'paula', lead: 'Julieta Sosa', cuando: 'mañana 10:00', closer: 'marlon', segmento: 'A', hora: '12:41', etapa: 'nueva', reacciones: { musculo: 3, llama: 1 } },
  { id: 2, setter: 'elias', lead: 'Ramiro Díaz', cuando: 'lunes 15:30', closer: 'marlon', segmento: 'B', hora: '11:58', etapa: 'nueva', reacciones: { musculo: 2 } },
  { id: 3, setter: 'paula', caso: 'l1', lead: 'Camila Rojas', cuando: 'hoy 15:00', closer: 'marlon', segmento: 'B', hora: 'ayer 19:10', etapa: 'confirmada', alerta: 'Dato mal: sin WhatsApp', hilo: 2, reacciones: { musculo: 4 } },
  { id: 4, setter: 'elias', lead: 'Florencia Paz', cuando: 'hoy 11:00', closer: 'marlon', segmento: 'A', hora: 'ayer 16:22', etapa: 'resultado', resultado: 'Seña', reacciones: { musculo: 5, llama: 3 } },
];
// Lo que no llegó a agenda: también se veía en #new-call, pero va aparte para no tapar las agendas.
const SIN_AGENDA = [
  { tipo: 'No terminó de agendar', lead: 'Pía Medina', hora: '12:05', setter: null },
  { tipo: 'No calificó', lead: 'Lautaro Ibáñez', hora: '10:20', setter: 'elias' },
  { tipo: 'Pasó de Triage a Closing', lead: 'Agustina Ríos', hora: '09:47', setter: 'paula' },
];
const RECORD = { hoy: { paula: 5, elias: 3 }, record: 29 };

// Casos de éxito (de #testimonios y lo que se hablaba en #general): victoria del alumno → sesión de testimonio →
// testimonio escrito → Muro de Honor. Hoy vive en el chat, un Excel y Drive.
const EXITOS = [
  { alumno: 'Jonathan Pérez', logro: 'Aprobó el examen de residencia (Pediatría)', cuando: 'hoy', etapa: 'victoria', cargo: 'dari', reacciones: { llama: 6, corazon: 4 } },
  { alumno: 'Xiomara Díaz', logro: 'Aprobó el examen de titulación', cuando: 'hace 9 días', etapa: 'agendada', sesion: 'sáb 21 · 18:00 con Andrés', cargo: 'dari', reacciones: { llama: 5 } },
  { alumno: 'Laura Orellano', logro: 'Primer puesto en su residencia', cuando: 'hace 3 semanas', etapa: 'escrito', doc: 'Caso de éxito (sesión grupal)', cargo: 'andres', reacciones: { llama: 8, corazon: 3 } },
];
const ETAPAS_EXITO = [['victoria', 'Victoria'], ['agendada', 'Testimonio agendado'], ['escrito', 'Testimonio escrito'], ['muro', 'En el Muro de Honor']];

const REPORTES = {
  'reportes-venta': { herramienta: 'Reportes en Work', filas: [
    { quien: 'elias', estado: 'Enviado', hora: '19:02', cifras: '22 conversaciones · 6 agendas · 4 confirmadas' },
    { quien: 'paula', estado: 'Enviado', hora: '19:40', cifras: '31 conversaciones · 8 agendas · 5 confirmadas' },
    { quien: 'marlon', estado: 'Pendiente', hora: '', cifras: 'Vence a las 23:59' },
  ] },
  'reportes-equipo': { herramienta: 'Historial del staff', filas: [
    { quien: 'dari', estado: 'Enviado', hora: '18:10', cifras: '14 contactos · 3 sesiones · 1 baja' },
    { quien: 'andres', estado: 'Pendiente', hora: '', cifras: 'Cierra el día hasta las 10:00 de mañana' },
  ] },
};

// Onboarding: lo que se respondía de verdad era el avance («ya hablé con ella, ya está agendada»).
const ETAPAS_ONB = [['nuevo', 'Alumno nuevo'], ['contactado', 'Contactado'], ['agendada', 'Onboarding agendada'], ['hecha', 'Onboarding hecha']];
const ONBOARDING = [
  { caso: null, alumno: 'Valeria Ortiz', programa: 'Ace Learners', closer: 'marlon', cargo: 'dari', etapa: 'nuevo', hora: 'hoy 11:02', nota: 'Paga quincenal. Prefiere WhatsApp antes que llamadas.' },
  { caso: 'a2', alumno: 'Tomás Aguirre', programa: 'Residency Roadmap', closer: 'marlon', cargo: 'dari', etapa: 'agendada', hora: 'hoy 10:05', sesion: 'jueves 18:00', nota: 'Tiene miedo de no llegar con los tiempos. Pagó la seña, completa el 20.' },
  { caso: null, alumno: 'Paola Romero', programa: 'Residency Roadmap', closer: 'marlon', cargo: 'dari', etapa: 'hecha', hora: 'hace 4 días', nota: 'Rinde en marzo.', reporte: 'Objetivos: completar el módulo 1 y la primera ejecución antes del domingo.' },
];
const REACTIVACIONES = [
  { alumno: 'Isabel Moncada', quien: 'dari', hora: 'ayer', resultado: 'Se tuvo', reporte: 'Mucha carga de trabajo por temporada alta. Objetivo chico: 2 lecciones por semana hasta enero.' },
  { alumno: 'Joaquín Salas', quien: 'dari', hora: 'hace 2 días', resultado: 'No se presentó', reporte: '' },
];

const WINS = [
  { de: 'marlon', titulo: 'Venta · pago completo', lead: 'Florencia Paz', monto: 'USD 1.450', reacciones: { llama: 6, corazon: 3 } },
  { de: 'marlon', titulo: 'Seña', lead: 'Tomás Aguirre', monto: 'USD 300', reacciones: { llama: 4, musculo: 2 } },
];

const NOVEDAD = { de: 'mario', hora: 'ayer', titulo: 'Bienvenida a Gabi', texto: 'Se suma Gabi a Marketing. Va a estar con los anuncios y el contenido del workshop.',
  vistos: ['santi', 'dari', 'andres', 'marlon', 'kerwin'], faltan: ['elias', 'paula'] };
