// Números reales de producción del lunes 30/11/2026 (Paula, setter; Marlon, closer); los nombres de leads y clientes son inventados.
// Las victorias sugeridas son de ejemplo: las arma la IA cuando la persona abre el momento.
const PERSONAS = {
  paula: {
    nombre: 'Paula', rol: 'Setter', zona: 'Buenos Aires', iniciales: 'P',
    hoy: {
      inicio: { hora: '9:05', titulo: 'Buen día, Paula. Hoy te toca esto:', items: [
        { n: 6, t: 'seguimientos que tocan', cap: 'seguimientos' },
        { n: 1, t: 'conversación sin responder', cap: 'sin_responder' },
        { n: 1, t: 'agenda de tus leads hoy', cap: 'agendas' },
      ] },
      mitad: { hora: '15:20', titulo: 'Vas por el 70 % del día. ¿Sumamos una victoria?', ia: true, cap: 'victoria' },
      cierre: { hora: '18:00', titulo: 'Antes de cerrar, quedó esto:', items: [
        { n: 1, t: 'sin responder (Tomás, hace 3 h)', cap: 'sin_responder' },
        { n: 6, t: 'seguimientos sin mandar', cap: 'seguimientos' },
        { n: 1, t: 'reporte del día por completar', cap: 'reporte' },
      ] },
    },
    sugerencias: ['¿Cuántas agendas tengo hoy?', 'Mis seguimientos', 'Agendale a @Tomás el jueves 18 h', '¿A quién le escribo primero?', '¿Por qué bajó mi cualificación esta semana?'],
  },
  marlon: {
    nombre: 'Marlon', rol: 'Closer', zona: 'Caracas', iniciales: 'M',
    hoy: {
      inicio: { hora: '8:30', titulo: 'Buen día, Marlon. Hoy tenés:', items: [
        { n: 5, t: 'agendas (2 confirmadas)', cap: 'agendas' },
        { n: 2, t: 'cuotas vencidas de tus clientes', cap: 'deben' },
      ] },
      mitad: { hora: '17:40', titulo: 'Tenés agendas de hoy sin reportar', items: [
        { n: 1, t: 'Pablo Acosta · 17:00', cap: 'reportar' },
      ] },
      cierre: { hora: '21:30', titulo: 'Antes de cerrar, quedó esto:', items: [
        { n: 1, t: 'agenda sin reportar', cap: 'reportar' },
        { n: 2, t: 'cuotas vencidas sin gestionar', cap: 'deben' },
      ] },
    },
    sugerencias: ['Mis agendas de hoy', '¿Quién me debe?', 'Reportá la de Pablo: no se presentó', '¿Qué cuotas vencen esta semana?', '¿Por qué bajó mi cierre este mes?'],
  },
};

// Lo que devuelve cada capacidad (sin IA): titular + tarjeta.
const CAPS = {
  paula: {
    agendas: { titular: '1 agenda de tus leads hoy · 67 en el mes', tarjeta: { tipo: 'lista', filas: [
      { hora: '11:15', t: 'Lucía Méndez', d: 'con Mario Bühler · Reagendada', tono: 'warn', acc: ['Ficha', 'Ir al chat'] },
    ], pie: 'Ayer: Carla Ortiz con Dari (21:30) · Pendiente de reporte' } },
    seguimientos: { titular: '6 seguimientos te tocan hoy', tarjeta: { tipo: 'lista', filas: [
      { hora: '4 d', t: 'Sofía', d: '«Sofía, como vas? Aqui un breve mensajito por si se te paso responderme»', fase: 'Dolor', acc: ['Mandar', 'Ir al chat'] },
      { hora: '4 d', t: 'Valeria Cruz Medina', d: '«Vale, como vas? Aqui un breve mensajito…»', fase: 'Dolor', acc: ['Mandar', 'Ir al chat'] },
      { hora: '4 d', t: 'Camila Reyes', d: '«Camila, cómo vas? Aqui un breve mensajito…»', fase: 'Dolor', acc: ['Mandar', 'Ir al chat'] },
      { hora: '4 d', t: 'Martín Paredes Soto', d: '«Avisame Martín, porque dependiendo de eso puedo recomendarte…»', fase: 'Dolor', acc: ['Mandar', 'Ir al chat'] },
      { hora: '4 d', t: 'Diego Navarro', d: '«Diego, como vas? Aqui un breve mensajito…»', fase: 'Dolor', acc: ['Mandar', 'Ir al chat'] },
      { hora: '4 d', t: 'Andrés Molina', d: '«Andrés, como vas? Aqui un breve mensajito…»', fase: 'Dolor', acc: ['Mandar', 'Ir al chat'] },
    ], pie: 'Los programaste el jueves; pasaron las 24 h, así que salen con tu clic.' } },
    sin_responder: { titular: '1 conversación esperando respuesta', tarjeta: { tipo: 'lista', filas: [
      { hora: '1 h', t: 'Tomás Herrera Ruiz', d: '«Este sábado es?»', fase: 'Dolor', tono: 'warn', acc: ['Ir al chat', 'Sugerir respuesta ✦'] },
    ] } },
    agendar: { titular: 'Lista para confirmar', tarjeta: { tipo: 'accion', titulo: 'Agendar a Tomás Herrera Ruiz',
      campos: [['Cuándo', 'jueves 3/12 · 18:00 (tu hora)'], ['Su hora', '16:00 (Bogotá)'], ['Closer', 'Marlon Garcia · libre'], ['Origen', 'Instagram · tu conversación']] } },
    reporte: { titular: 'Tu reporte de hoy', tarjeta: { tipo: 'numero', valor: '3 de 4', label: 'pasos listos', comp: 'Falta: «Lo tuyo»' } },
    cercanas: { titular: 'No estoy seguro de qué querés. ¿Es alguna de estas?', opciones: ['Conversaciones sin responder', 'Seguimientos que tocan', 'Analizarlo con IA ✦'] },
    victoria: { titular: 'Tres victorias posibles de hoy', ia: '0,9 ¢', tarjeta: { tipo: 'opciones', filas: [
      { t: 'Lucía Méndez reagendó en vez de perderse', d: 'Se le cayó la llamada con Mario y la recuperaste para hoy 11:15.' },
      { t: 'Tomás volvió a escribir', d: 'Después de tu mensaje preguntó por el sábado: está en Dolor y con interés.' },
      { t: '6 seguimientos listos', d: 'Dejaste programados todos los de Dolor del jueves.' },
    ], pie: 'Elegí una, escribí el porqué y queda en tu reporte.' } },
    ia: { titular: 'Tu cualificación bajó del 71 % al 58 % esta semana', ia: '2,4 ¢', texto: [
      'La caída viene de los leads de la campaña de Workshop: 9 de 14 los marcaste no lead (la semana pasada, 3 de 12).',
      'En Setting sigue igual (68 %). Puede que la palabra clave del sábado esté trayendo gente que no prepara examen.',
    ] },
  },
  marlon: {
    agendas: { titular: '5 agendas hoy · 2 confirmadas', tarjeta: { tipo: 'lista', filas: [
      { hora: '10:00', t: 'Laura Benítez', d: 'Reagendada', tono: 'warn', acc: ['Ficha'] },
      { hora: '11:00', t: 'Laura Benítez', d: 'Reagendada (otra vez)', tono: 'warn', acc: ['Ficha'] },
      { hora: '17:00', t: 'Pablo Acosta', d: 'Sin reportar', tono: 'mal', acc: ['Reportar', 'Ficha'] },
      { hora: '19:00', t: 'Nicolás Ibarra', d: 'Confirmada', tono: 'ok', acc: ['Ficha'] },
      { hora: '21:00', t: 'Daniela Fuentes', d: 'Confirmada', tono: 'ok', acc: ['Ficha'] },
    ], pie: 'Tu hora (Caracas).' } },
    deben: { titular: '15 clientes te deben US$ 13.550', tarjeta: { tipo: 'lista', filas: [
      { hora: '1.900', t: 'Mariana Castro Vega', d: 'RR · cuota de US$ 633 vencida el 12/10', tono: 'mal', acc: ['Ficha', 'Aviso'] },
      { hora: '1.850', t: 'Javier Rojas', d: 'RR · cuota de US$ 617 vencida el 11/10', tono: 'mal', acc: ['Ficha', 'Aviso'] },
      { hora: '1.400', t: 'Lucas Peralta', d: 'RR · sin plan de cuotas', acc: ['Ficha'] },
      { hora: '1.350', t: 'Ana Villalba', d: 'RR · próxima cuota US$ 270 el 10/12', acc: ['Ficha'] },
    ], pie: 'Ver los 15' } },
    reportar: { titular: 'Lista para confirmar', tarjeta: { tipo: 'accion', titulo: 'Reportar la agenda de Pablo Acosta',
      campos: [['Agenda', 'hoy 17:00'], ['Resultado', 'No se presentó'], ['Siguiente', 'Proponer reagendar (se lo avisa al setter)']] } },
    cercanas: { titular: 'No estoy seguro de qué querés. ¿Es alguna de estas?', opciones: ['Cuotas que vencen esta semana', '¿Quién me debe?', 'Analizarlo con IA ✦'] },
    ia: { titular: 'Tu cierre bajó del 31 % al 22 % este mes', ia: '2,6 ¢', texto: [
      'Tuviste más agendas reagendadas (11 contra 4): de las que se presentaron, cerrás igual que antes.',
      'Lo que cae es el show up de las que vienen de Workshop. Vale revisar la confirmación del día anterior.',
    ] },
  },
};

// Qué capacidad reconoce el motor para cada sugerencia (o si sube a la IA).
const RUTA = {
  '¿Cuántas agendas tengo hoy?': 'agendas', 'Mis seguimientos': 'seguimientos', 'Agendale a @Tomás el jueves 18 h': 'agendar',
  '¿A quién le escribo primero?': 'cercanas', '¿Por qué bajó mi cualificación esta semana?': 'ia',
  'Mis agendas de hoy': 'agendas', '¿Quién me debe?': 'deben', 'Reportá la de Pablo: no se presentó': 'reportar',
  '¿Qué cuotas vencen esta semana?': 'cercanas', '¿Por qué bajó mi cierre este mes?': 'ia',
};
