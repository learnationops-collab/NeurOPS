// Lo que se practica, sin pantalla: los leads de ejemplo, las acciones, los pasos con ayuda y los criterios.
(function (g) {
  const lead = (id, hora, nombre, closer, etapa, chat, extra = {}) =>
    ({ id, hora, nombre, closer, etapa, chat, dia: 'hoy', notas: { conf: [], llam: [] }, res: null, enviados: 0, ...extra });
  const el = (t) => ({ de: 'lead', t });
  const vos = (t) => ({ de: 'vos', t });
  const PLANTILLA = (l) => `Hola ${l.nombre.split(' ')[0]}, soy Dari, de Learnation. Tenés tu llamada con ${l.closer} hoy a las ${l.hora}. ¿Te queda bien ese horario?`;

  const DIAS = {
    ayuda: () => [
      lead('martin', '16:00', 'Martín Acosta', 'Andy', 'confirmado', [vos('¿Te queda bien hoy a las 16:00?'), el('Perfecto, ahí estaré')]),
      lead('valentina', '17:00', 'Valentina Ríos', 'Andy', 'sin_confirmar', [], { responde: 'Hola Dari, sí, me queda bien. ¿La llamada es por Meet? Estudio de noche y me cuesta organizarme.' }),
      lead('camilo', '19:00', 'Camilo Torres', 'Marlon', 'sin_confirmar', [vos('¿Te queda bien hoy a las 19:00?'), el('Me surgió una guardia. ¿Puede ser mañana a las 18:00?')], { pide: 'mañana 18:00' }),
      lead('lucia', '11:00', 'Lucía Fernández', 'Andy', 'sin_confirmar', [vos('Hola Lucía, Andy te está esperando en el Meet'), vos('¿Querés que lo pasemos para otro horario?')], { dia: 'paso' }),
    ],
    solo: () => [
      lead('diego', '16:30', 'Diego Ramírez', 'Andy', 'sin_confirmar', [], { responde: 'Hola, sí, confirmo. Ya hice dos cursos y no me funcionaron.' }),
      lead('sofia', '18:00', 'Sofía Paredes', 'Marlon', 'sin_confirmar', [vos('¿Te queda bien hoy a las 18:00?'), el('Hoy se me complicó. ¿Mañana a las 19:00 puede ser?')], { pide: 'mañana 19:00' }),
      lead('paula', '20:00', 'Paula Méndez', 'Andy', 'sin_confirmar', [vos('¿Te queda bien hoy a las 20:00?'), el('Al final no voy a hacerla. Este año no rindo, prefiero cancelar.')]),
      lead('jorge', '10:00', 'Jorge Lima', 'Marlon', 'sin_confirmar', [vos('Hola Jorge, Marlon te está esperando en el Meet'), vos('¿Pudiste entrar?')], { dia: 'paso' }),
    ],
  };
  const HORARIOS = ['hoy 21:00', 'mañana 18:00', 'mañana 19:00', 'mañana 20:00'];
  const estado = (dia) => ({ dia, tab: 'hoy', sel: null, plantilla: false, sub: null, leads: DIAS[dia]() });
  const de = (S, id) => S.leads.find((l) => l.id === id);
  const elegido = (S) => de(S, S.sel);
  const texto = (v) => String(v || '').trim();

  // Cada acción devuelve un aviso (o nada). Es lo que en Work contesta el modo práctica en lugar del servidor.
  const HACER = {
    tab: (S, v) => { S.tab = v; S.sel = null; S.sub = null; },
    elegir: (S, v) => { S.sel = v; S.sub = null; S.plantilla = false; },
    abrirPlantilla: (S) => { S.plantilla = true; },
    cerrarPlantilla: (S) => { S.plantilla = false; },
    mandarPlantilla: (S) => { const l = elegido(S); l.chat.push(vos(PLANTILLA(l))); l.enviados = 1; S.plantilla = false; if (l.responde) l.chat.push(el(l.responde)); return 'Mensaje de práctica: no se mandó nada'; },
    responder: (S, v) => { if (!texto(v)) return 'Escribí el mensaje'; const l = elegido(S); l.chat.push(vos(texto(v))); l.enviados += 1; },
    etapa: (S, v) => { elegido(S).etapa = v; },
    // Sobre un mensaje del lead (`v`: su posición en el chat), como en Inbox › Confirmaciones.
    marcar: (S, v) => { const l = elegido(S); l.etapa = 'confirmado'; l.confirma = Number(v); return 'Llamada confirmada'; },
    anotar: (S, v) => { const l = elegido(S); l.notas.llam.push(`«${l.chat[v].t}»`); return 'Anotado: lo ve el closer en la ficha'; },
    nota: (S, v) => { if (!texto(v.t)) return 'Escribí la nota'; elegido(S).notas[v.hilo].push(texto(v.t)); },
    sub: (S, v) => { S.sub = v; S.hora = null; },
    hora: (S, v) => { S.hora = v; },
    resultado: (S, v) => {
      if (S.sub === 'repro' && !S.hora) return 'Elegí el horario nuevo';
      if (texto(v).length < 8) return 'Contá el motivo en una frase';
      elegido(S).res = { tipo: S.sub, hora: S.hora, motivo: texto(v) }; S.sub = null;
    },
  };
  const hacer = (S, accion, v) => HACER[accion](S, v);

  const MISIONES = ['A quién le toca', 'Escribirle desde Work', 'Confirmar y dejar notas', 'Si algo cambió', 'Ya pasaron'];
  const P = (m, t, voz, foco, ok) => ({ m, t, voz, foco, ok });
  const PASOS = [
    P(0, 'Abrí la que toca ahora', 'Valentina tiene su llamada en menos de dos horas y nadie le escribió. Tocala.', '[data-lead="valentina"]', (S) => S.sel === 'valentina'),
    P(1, 'Escribile desde acá', 'Todavía no hay conversación. Tocá «Escribirle por WhatsApp».', '[data-a="abrirPlantilla"]', (S) => S.plantilla || de(S, 'valentina').enviados > 0),
    P(1, 'Mandá la plantilla', 'Se completa sola con su nombre, el closer y la hora. Tocá Mandar.', '[data-a="mandarPlantilla"]', (S) => de(S, 'valentina').enviados > 0),
    P(1, 'Contestale', 'Te respondió y pregunta si es por Meet. Escribile y tocá Enviar.', '[data-foco="responder"]', (S) => de(S, 'valentina').enviados > 1),
    P(2, 'Nota de confirmación', 'Anotá cómo viene, por ejemplo «Confirmó, le pasé el link». La leen vos y el equipo.', '[data-foco="nota-conf"]', (S) => de(S, 'valentina').notas.conf.length > 0),
    P(2, 'Anotá para la llamada', 'Contó que estudia de noche y le cuesta organizarse: al closer le sirve. Tocá «Anotar para la llamada» en su mensaje.', '[data-a="anotar"]', (S) => de(S, 'valentina').notas.llam.length > 0),
    P(2, 'Confirmala desde el chat', 'Dijo que sí. Tocá «Marcar como confirmación» en ese mismo mensaje.', '[data-a="marcar"]', (S) => de(S, 'valentina').etapa === 'confirmado'),
    P(3, 'Abrí a Camilo', 'Contestó y pide otro horario.', '[data-lead="camilo"]', (S) => S.sel === 'camilo'),
    P(3, 'Tocá Reprogramar', 'Cuando pide otra hora se reprograma. No se cancela.', '[data-sub="repro"]', (S) => S.sub === 'repro' || !!de(S, 'camilo').res),
    P(3, 'Horario y motivo', 'Elegí el que pidió, mañana a las 18:00, contá el motivo y guardá.', '[data-foco="sub"]', (S) => de(S, 'camilo').res?.hora === 'mañana 18:00'),
    P(4, 'Andá a «Ya pasaron»', 'Son las llamadas que terminaron sin que nadie las reporte.', '[data-tab="paso"]', (S) => S.tab === 'paso'),
    P(4, 'Abrí a Lucía', 'Su llamada era a las 11:00. Leé el chat: nunca contestó.', '[data-lead="lucia"]', (S) => S.sel === 'lucia'),
    P(4, 'Tocá No show', 'No apareció ni contestó.', '[data-sub="noshow"]', (S) => S.sub === 'noshow' || !!de(S, 'lucia').res),
    P(4, 'Contá el motivo', 'En una frase, qué intentaste. Después tocá Guardar.', '[data-foco="sub"]', (S) => de(S, 'lucia').res?.tipo === 'noshow'),
  ];

  // La evaluación mira cómo quedó cada lead, no qué botones se tocaron ni en qué orden.
  const CRITERIOS = [
    { id: 'diego', bien: 'Le escribiste, dejaste las dos notas y quedó confirmado.',
      pista: 'Nadie le escribió todavía. Escribile, dejá las dos notas y confirmalo.',
      falta: (l) => (!l.enviados ? 'No le escribiste desde Work.' : !l.notas.conf.length ? 'Falta la nota de confirmación.' : !l.notas.llam.length ? 'Falta la nota para la llamada: contó que ya hizo dos cursos.' : l.etapa !== 'confirmado' ? 'No quedó en Confirmado.' : l.res ? 'Confirmó, pero quedó con otro resultado.' : null) },
    { id: 'sofia', bien: 'Reprogramada para mañana a las 19:00, con motivo.',
      pista: 'Leé su último mensaje: pide un horario puntual.',
      falta: (l) => (!l.res ? 'Pidió otro horario y sigue en el de hoy.' : l.res.tipo !== 'repro' ? 'Pidió otro horario: va Reprogramar.' : l.res.hora !== l.pide ? `Pidió ${l.pide} y quedó ${l.res.hora}.` : null) },
    { id: 'paula', bien: 'Cancelada, con motivo.',
      pista: 'No quiere otro horario: avisó que no la va a hacer.',
      falta: (l) => (!l.res ? 'Avisó que no la hace y la llamada sigue en pie.' : l.res.tipo !== 'cancelo' ? 'Avisó antes de la hora: va Canceló.' : null) },
    { id: 'jorge', bien: 'Registrado como no show, con motivo.',
      pista: 'Está en «Ya pasaron» y nunca contestó.',
      falta: (l) => (!l.res ? 'Su llamada ya pasó y sigue sin reportar.' : l.res.tipo !== 'noshow' ? 'Nunca contestó ni apareció: va No show.' : null) },
  ];
  const evaluar = (S) => CRITERIOS.map((c) => { const l = de(S, c.id), falta = c.falta(l); return { id: c.id, nombre: l.nombre, ok: !falta, texto: falta || c.bien }; });
  // Se repite solo lo que falló: lo demás queda como estaba.
  const repetir = (S, ids) => { const nuevos = DIAS.solo(); S.leads = S.leads.map((l) => (ids.includes(l.id) ? nuevos.find((n) => n.id === l.id) : l)); S.sel = null; S.sub = null; S.plantilla = false; S.tab = 'hoy'; };

  g.L = { estado, elegido, hacer, evaluar, repetir, PLANTILLA, HORARIOS, MISIONES, PASOS, CRITERIOS };
})(typeof window === 'undefined' ? globalThis : window);
