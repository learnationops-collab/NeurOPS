// Datos inventados del mockup. Ningún nombre es de una persona real.
const PERSONAS = {
  vale: { n: 'Valentina', ini: 'VA', c: '#4E8BD8', on: true, src: 'A' },
  tomas: { n: 'Tomás', ini: 'TO', c: '#2FBF8F', on: true, src: 'W' },
  carla: { n: 'Carla', ini: 'CA', c: '#E85C9A', on: true, src: 'W' },
  andres: { n: 'Andrés', ini: 'AN', c: '#D9A441', on: false, src: 'A' },
  lucia: { n: 'Lucía', ini: 'LU', c: '#A78BFA', on: true, src: 'A' },
  nico: { n: 'Nicolás', ini: 'NI', c: '#22B8D8', on: false, src: 'L' },
};

// Quién mira. `cuenta`: 'staff' entra a la Academia; 'equipo' es la cuenta solo chat (su plataforma es Work).
const ROLES = {
  closer: { yo: 'vale', cuenta: 'staff', areas: ['general', 'ventas', 'fulfillment'], alumnos: true },
  setter: { yo: 'tomas', cuenta: 'equipo', areas: ['general', 'ventas'], alumnos: false },
  ces: { yo: 'andres', cuenta: 'staff', areas: ['general', 'fulfillment'], alumnos: true },
  admin: { yo: 'lucia', cuenta: 'staff', areas: ['general', 'ventas', 'fulfillment', 'desarrollo'], alumnos: true },
};

// Canales por área (el plan del chat único, PLAN_CHAT_UNICO_SIN_DISCORD.md §2). `suena` por defecto.
const AREAS = [
  { id: 'general', n: 'General', canales: [
    { id: 'equipo', n: 'Equipo', ico: '#', suena: 'todo', ult: 'Lucía: ¿alguien tiene el link del workshop?', h: '9:32', sin: 2 },
    { id: 'novedades', n: 'Novedades', ico: '📣', suena: 'todo', ult: 'Bienvenida a Sofía al equipo', h: 'lun', sin: 0 },
  ] },
  { id: 'ventas', n: 'Ventas', canales: [
    { id: 'ventas', n: 'Ventas', ico: '💬', suena: 'todo', ult: 'Carla: ¿quién tiene el link de pago de RR?', h: '9:50', sin: 4 },
    { id: 'agendas-venta', n: 'Agendas de venta', ico: '📅', suena: 'menciones', ult: 'Work: Agenda nueva · Martina R. 11:00', h: '9:28', sin: 3, bot: true },
    { id: 'wins', n: 'Wins', ico: '🏆', suena: 'silencio', ult: 'Work: Venta completa · Programa RR', h: 'ayer', sin: 5, bot: true },
    { id: 'reportes-venta', n: 'Reportes de ventas', ico: '📋', suena: 'silencio', ult: 'Reporte de Tomás · 5 agendas', h: 'ayer', sin: 0, bot: true },
  ] },
  { id: 'fulfillment', n: 'Fulfillment', canales: [
    { id: 'fulfillment', n: 'Fulfillment', ico: '🎓', suena: 'todo', ult: 'Nicolás: subí la grabación de la clase', h: '9:10', sin: 1 },
    { id: 'onboarding', n: 'Onboarding', ico: '🙌', suena: 'menciones', ult: 'Inscripción · Sofía P. · RR', h: '8:40', sin: 2, bot: true },
    { id: 'agendas', n: 'Agendas', ico: '🗓', suena: 'silencio', ult: 'Resultado · Joaquín B. · Oferta presentada', h: '8:12', sin: 0, bot: true },
    { id: 'reportes-equipo', n: 'Reportes del equipo', ico: '📄', suena: 'silencio', ult: 'Cerrar el día de Andrés', h: 'ayer', sin: 0, bot: true },
  ] },
  { id: 'desarrollo', n: 'Desarrollo', canales: [
    { id: 'desarrollo', n: 'Desarrollo', ico: '🛠', suena: 'todo', ult: 'Learnito: subió ADR-W341', h: '10:02', sin: 1 },
  ] },
];

const DIRECTAS = [
  { p: 'lucia', ult: '¿Me pasás la ficha de Martina?', h: '9:40', sin: 1 },
  { p: 'tomas', ult: 'Listo, ya la confirmé', h: '8:55', sin: 0 },
  { p: 'nico', ult: 'Vos: dale, lo vemos a la tarde', h: 'ayer', sin: 0 },
  { p: 'vale', ult: 'Te dejé la nota en la ficha', h: 'ayer', sin: 0 },
];

const HILOS_ALUMNOS = [
  { n: 'Julieta N.', ult: '¿Puedo pasar la sesión al jueves?', h: '9:15', pendiente: true },
  { n: 'Marcos D.', ult: 'Equipo: te dejamos el material del módulo 3', h: 'ayer', pendiente: false },
];

// Conversaciones de ejemplo. tipo: 'p' persona, 'bot' tarjeta de Work o de la Academia, 'dia' separador.
const CONVERSACIONES = {
  equipo: [
    { tipo: 'dia', t: 'Hoy' },
    { tipo: 'p', de: 'nico', t: 'Buen día equipo. Hoy a las 18 hay clase grupal de repaso.', reac: '🔥 4' },
    { tipo: 'p', de: 'lucia', t: '¿Alguien tiene el link del workshop del sábado?' },
    { tipo: 'p', de: 'tomas', t: 'Está fijado en Ventas, te lo paso.' },
    { tipo: 'p', de: 'lucia', t: '@Learnito ¿cuántas agendas hay hoy?' },
    { tipo: 'p', de: 'learnito', t: 'Hoy hay 7 llamadas: 4 de Valentina y 3 de Nicolás. 5 confirmadas, 2 por confirmar.' },
  ],
  'agendas-venta': [
    { tipo: 'dia', t: 'Hoy' },
    { tipo: 'bot', de: 'Agenda nueva', h: '9:28', titulo: 'Martina R. · hoy 11:00', t: 'Con Valentina · Triage · Instagram @martirios. Dolor: «no llego con el temario».', acc: ['Ver ficha'] },
    { tipo: 'p', de: 'carla', t: 'Le escribo ahora para confirmar.', hilo: 2 },
    { tipo: 'bot', de: 'Confirmada', h: '9:35', titulo: 'Martina R. confirmó', t: 'Hoy 11:00 con Valentina · confirmó Carla.', acc: ['Ver ficha'] },
  ],
};

// Leadership rápido (el mismo de la Academia y Work: API v1/rapido de Leadership).
const LEADERSHIP = {
  mio: [
    { t: 'Ritual: revisar Agendas de venta', d: 'Hoy · 5 min', ritual: true, ok: true },
    { t: 'Mandar el link de pago a Rocío A.', d: 'Hoy · te lo pasó Lucía', ok: false, de: 'lucia' },
    { t: 'Preparar la 2ª llamada de Federico', d: 'Hoy 13:00 · paso 2 de 3', ok: false },
    { t: 'Subir la grabación del workshop', d: 'Mañana', ok: false },
  ],
  pedi: [
    { t: 'Confirmar a Lara V. para las 17', a: 'carla', estado: ['En curso', 'c-info'] },
    { t: 'Corregir el contrato de Matías G.', a: 'nico', estado: ['Vence hoy', 'c-warn'] },
  ],
  aprobar: 2,
};

// Modo Plataforma: lo de hoy, tal cual.
const PLATAFORMA = {
  staff: { n: 'Academia', d: 'Tu inicio de siempre: dock, ventanas y herramientas.', secciones: [['📊', 'Inicio'], ['🎓', 'Alumnos'], ['🧰', 'Herramientas'], ['📋', 'Tablas']] },
  equipo: { n: 'Work', d: 'Tu cuenta es solo chat en la Academia: tu plataforma es Work.', secciones: [['🗂', 'Inbox'], ['📅', 'Agendas'], ['📋', 'Reporte'], ['📈', 'Mis números']] },
};
