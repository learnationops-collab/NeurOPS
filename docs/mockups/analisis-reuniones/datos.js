// Datos inventados con los nombres reales del equipo. Las fechas son de la semana del 07/12/2026.
window.EQUIPO = {
  mario: { n: 'Mario', c: '#f97316' },
  santi: { n: 'Santi', c: '#6366f1' },
  belu: { n: 'Belu', c: '#ec4899' },
  andi: { n: 'Andi', c: '#14b8a6' },
  dari: { n: 'Dari', c: '#eab308' },
  pedro: { n: 'Pedro', c: '#22c55e' },
};

// Estados de una tarea que salió: pedido (sin aceptar), abierta, hecha, vencida, rechazada («No es mía»).
window.REUNIONES = [
  {
    id: 1, origen: 'meet', grupal: true, serie: 'Educational Team', fecha: 'Jue 10/12', hora: '10:00', dur: '52 min',
    gente: ['mario', 'belu', 'andi', 'pedro'], canal: 'Educación', aviso: 'Jue 10/12 · 11:02',
    resumen: 'Se revisó cómo vienen los alumnos de la Scale de noviembre y se decidió mover la Training Session de los jueves a los martes para que no choque con las llamadas de cierre.',
    decisiones: [
      { t: 'La Training Session pasa a los martes a las 18:00 desde el 15/12.', m: '08:12' },
      { t: 'A los alumnos que no entraron en 7 días les escribe Belu, en vez del recordatorio automático.', m: '21:40' },
    ],
    trabas: [{ t: 'Pedro no tiene las notas de sus sesiones High Score: las organiza otra cuenta.', m: '33:05' }],
    arrastra: [{ t: 'Plantilla de la sesión de reactivación', de: 'belu', veces: 3, desde: 'Jue 26/11' }],
    tareas: [
      { t: 'Mensaje a los alumnos que no entraron en 7 días', de: 'belu', estado: 'abierta', cuando: 'Lun 14/12', m: '21:58', cita: '«Belu, esos que no entraron hace una semana, escribiles vos»' },
      { t: 'Darle a Pedro las notas de sus sesiones High Score', de: 'santi', estado: 'pedido', cuando: null, m: '33:40', cita: '«que las sesiones de Pedro las cree team@ como las otras»' },
      { t: 'Avisar el cambio de día de la Training Session', de: 'andi', estado: 'hecha', cuando: 'Mar 08/12', m: '09:02', cita: '«avisalo con tiempo, mínimo una semana antes»' },
      { t: 'Revisar con Pedro la lista de High Score de enero', de: null, estado: 'sindueno', cuando: 'Vie 11/12', m: '40:15', cita: '«eso lo ve Pedro con alguien»' },
    ],
    preguntas: [
      { id: 'p1', a: 'mario', m: '40:15', t: 'Dijiste «eso lo ve Pedro con alguien». ¿Quién revisa con Pedro la lista de High Score de enero?', tipo: 'dueno', tarea: 3, opciones: ['belu', 'andi', 'mario'], estado: 'abierta' },
      { id: 'p2', tipo: 'colgado', a: 'mario', m: '27:30', t: 'Se habló de grabar la Training Session para los que no llegan, pero no quedó si se graba ni dónde se sube. ¿Se graba?', estado: 'abierta' },
      { id: 'p4', tipo: 'colgado', a: 'mario', m: '45:10', t: 'Quedó en el aire si la Scale sube de precio en enero. ¿Sube, y desde qué fecha?', estado: 'respondida', resp: { de: 'mario', texto: 'Sí, desde el 05/01. Les aviso el número el lunes.', donde: 'Respondió en #Educación' } },
    ],
    avisos: [
      { a: 'belu', t: 'La plantilla de la sesión de reactivación salió por 3.ª reunión seguida y sigue abierta desde el 26/11.' },
      { a: 'santi', t: 'Pedro no tiene las notas de sus sesiones High Score (traba, minuto 33:05). No hay ninguna tarea abierta para eso: te la dejé a vos.' },
    ],
  },
  {
    id: 2, origen: 'loom', grupal: true, titulo: 'Cambios en la ficha del lead', fecha: 'Mié 09/12', hora: '19:24', dur: '6 min',
    autor: 'mario', canal: 'Desarrollo', aviso: 'Mié 09/12 · 19:26',
    resumen: 'Mario recorre la ficha del lead y pide tres cambios: copiar el teléfono con un toque, la última nota del closer arriba y el botón de agendar visible en pantallas chicas.',
    decisiones: [], trabas: [], arrastra: [],
    tareas: [
      { t: 'Teléfono de la ficha: copiar con un toque', de: 'santi', estado: 'hecha', cuando: 'Jue 10/12', m: '00:48', cita: '«que con un toque lo copie, no tener que seleccionarlo»' },
      { t: 'La última nota del closer, arriba en la ficha', de: 'santi', estado: 'abierta', cuando: null, m: '02:31', cita: '«lo primero que quiero ver es qué dijo el closer la última vez»' },
      { t: 'Agendar visible en pantallas chicas', de: 'santi', estado: 'abierta', cuando: null, m: '04:50', cita: '«en mi compu chica el botón de agendar no aparece»' },
    ],
    preguntas: [
      { id: 'p3', a: 'mario', m: '05:30', t: 'Al final decís «y lo del filtro ese también». ¿Es una tarea aparte o va con la nota del closer?', tipo: 'extra', nueva: { t: 'Filtro de la ficha del lead', de: 'santi', estado: 'pedido', cuando: null, m: '05:30', cita: '«y lo del filtro ese también»' }, opciones: ['Es aparte', 'Va junto', 'No es tarea'], estado: 'abierta' },
    ],
    avisos: [],
  },
  {
    id: 3, origen: 'meet', grupal: true, serie: 'Developers Team', fecha: 'Mar 08/12', hora: '16:00', dur: '41 min',
    gente: ['mario', 'santi', 'dari'], canal: 'Desarrollo', aviso: 'Mar 08/12 · 16:55',
    resumen: 'Repaso del chat cruzado y de los reportes de llamada. Los hilos del chat van antes que el editor de flujos.',
    decisiones: [{ t: 'Los hilos del chat van antes que los eventos del editor de flujos.', m: '05:20' }],
    trabas: [],
    arrastra: [{ t: 'Notas de Meet colgadas de la agenda en la Academia', de: 'santi', veces: 2, desde: 'Mar 01/12' }],
    tareas: [
      { t: 'Hilos en el chat del equipo', de: 'santi', estado: 'abierta', cuando: 'Vie 18/12', m: '05:20', cita: '«primero terminemos los hilos»' },
      { t: 'Plantilla del reporte de llamada para setters', de: 'dari', estado: 'vencida', cuando: 'Jue 10/12', m: '22:10', cita: '«Dari, armá vos cómo querés que lo reporten»' },
    ],
    preguntas: [
      { id: 'p5', tipo: 'colgado', a: 'mario', m: '31:00', t: '¿Learnito responde solo en los canales cuando lo mencionan, o también cuando ve una pregunta sin respuesta?', estado: 'proxima', resp: { donde: 'Va a la Developers Team del Mar 15/12: nadie respondió en 3 días' } },
      { id: 'p6', tipo: 'colgado', a: 'santi', m: '12:40', t: 'Viene del Mar 01/12: ¿los reportes de llamada etiquetan al closer o solo a quien reporta?', estado: 'respondida', resp: { texto: 'Solo a quien reporta (se decidió en el minuto 12:40).', donde: 'Se resolvió en esta reunión' } },
    ],
    avisos: [{ a: 'dari', t: 'La plantilla del reporte de llamada para setters venció ayer (Jue 10/12). ¿Le ponemos fecha nueva?', luego: true }],
  },
  {
    id: 4, origen: 'meet', grupal: false, serie: 'Sesión con Belu', fecha: 'Lun 07/12', hora: '09:30', dur: '24 min',
    gente: ['santi', 'belu'],
    resumen: 'Belu contó qué le cuesta del seguimiento de alumnos inactivos y qué haría falta para verlo todo junto.',
    decisiones: [], trabas: [{ t: 'La lista de inactivos se arma a mano cada lunes.', m: '03:10' }], arrastra: [],
    tareas: [], preguntas: [], avisos: [],
    propuestas: [
      { k: 'a', titulo: 'Lista de alumnos inactivos en la Academia', listo: 'Belu ve los alumnos sin entrar hace 7 días o más, con su último ingreso y su próxima sesión.', cita: '«si eso lo tuviera armado me ahorro la mañana del lunes»', m: '03:40', hace: 'santi', cuando: null },
    ],
  },
];

// Las dos escenas del chat: lo que manda Learnito después de una reunión grupal y cuando alguien pega un Loom.
window.CHAT = {
  'Educación': [
    { de: 'belu', hora: '10:58', texto: 'Buenísima la reunión, ya arranco con los inactivos 💪' },
    { de: 'learnito', hora: '11:02', reunion: 1 },
    { de: 'andi', hora: '11:15', texto: 'Lo aviso esta semana, mejor.' },
  ],
  'Desarrollo': [
    { de: 'mario', hora: '19:24', texto: 'Santi, te dejo esto de la ficha', loom: 'https://www.loom.com/share/3f9c1d2e8a7b4c6d9e0f1a2b3c4d5e6f' },
    { de: 'learnito', hora: '19:26', reunion: 2, respuesta: true },
    { de: 'dari', hora: '19:40', texto: 'Les paso el del reporte', loom: 'https://www.loom.com/share/aa11bb22cc33dd44ee55ff6677889900' },
    { de: 'learnito', hora: '19:40', respuesta: true, error: 'No puedo ver este Loom: es privado. Si lo pasás a «Cualquiera con el link», lo leo y armo las tareas.' },
    { de: 'learnito', hora: 'Vie 11/12 · 09:00', recordatorio: 3 },
  ],
};
