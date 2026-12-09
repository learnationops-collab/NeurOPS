// Guía de seguimientos para setters, con sus pantallas simuladas (Conversaciones y Embudos).
(() => {
  const E = window.ESCENAS;
  const fila = (n, s, extra = '') => `<div class="it" ${extra}><b>${n}</b><small>${s}</small></div>`;
  const lista = () => `
    <div class="lista">
      <div class="fila" style="margin-bottom:8px"><b style="font-size:15px">Conversaciones</b><span class="sp"></span><span class="op" data-g="filtro">⚲ Filtro</span></div>
      ${fila('Camila Torres', '⏰ Toca seguimiento · 1 de 3 · hace 22 h', 'data-g="fila"')}
      ${fila('Diego Ramírez', '<span style="color:var(--bad)">⏰ Sin seguimiento</span> · hace 30 h')}
      ${fila('Ana Gómez', 'Respondió hace 5 min')}
    </div>`;
  const chat = (abajo) => `<div class="chat">${lista()}
    <div class="conv">
      <div class="fila" style="margin:0"><b>Camila Torres</b><span class="sp"></span>
        <span class="op" data-g="racha">◔ Seguimientos 1 de 3 · Dolor · ⏳ 2 h</span></div>
      <div class="msg">Hola! Quiero info del método 🙌</div>
      <div class="msg yo">¡Hola Camila! ¿Qué examen estás preparando?<br><small style="color:var(--mut)" data-g="marca">Seguimiento 1 · Dolor</small></div>
      <div class="msg yo">Te dejo la clase gratuita que te comenté 👇<br><small style="color:var(--mut)" data-g="auto">Seguimiento 2 · auto</small></div>
      ${abajo}
    </div></div>`;
  const composer = `<div class="composer"><span>Escribí un mensaje…</span>
      <span class="op" data-g="reloj" title="Seguimiento si no responde">⏰</span>
      <span class="op" data-g="casilla">☑ Seguimiento 3</span><button class="guardar">Enviar</button></div>`;
  E.inbox = () => `<div class="chat">${lista()}<div class="conv" data-g="filtro-panel"><b>Filtro</b>
      <div class="caja" data-g="rapidos" style="margin-top:8px"><b>Rápidos y guardados</b><div class="ops">
        <span class="op">Les escribiste</span><span class="op">Sin seguimiento</span><span class="op on">Toca seguimiento</span><span class="op">Dolor sin seguimiento</span><span class="op">Link sin respuesta</span></div></div>
      <div class="caja" data-g="afinar"><b>Seguimientos · Etapa del setting</b><div class="ops"><span class="op">0</span><span class="op on">1</span><span class="op">2</span><span class="op">3+</span><span class="op">Dolor</span><span class="op">Link</span></div></div></div></div>`;
  E.chat = () => chat(composer);
  E['chat-prog'] = () => chat(`<div class="caja" data-g="programar" style="margin:0"><b>Seguimiento si no responde</b>
      <div class="ops"><span class="op">Texto</span><span class="op">Audio</span></div>
      <div class="ops" style="margin-top:8px"><span class="op on">Antes del cierre · 18:40</span><span class="op">1 h</span><span class="op">3 h</span><span class="op">12 h</span><span class="op">2 días</span><span class="op">3 días</span></div>
      <p style="margin-top:8px">Con 2 o 3 días te aparece en Toca seguimiento y lo mandás vos.</p></div>
      <div class="fila" style="margin:0"><span class="op" data-g="chip" style="background:#ece6fb;color:#5b3fc4">⏰ 18:40 · ✕</span></div>${composer}`);
  E['chat-24'] = () => chat(`<div class="composer"><span>Pasaron más de 24 h: escribí y mandalo por Instagram</span></div>
      <div class="ops"><span class="op" data-g="ig">Copiar y abrir Instagram</span><span class="op" data-g="sig">Siguiente ›</span><span class="op" data-g="plantilla">Mandar plantilla</span></div>`);
  const caja = (t, p, pie, g = '') => `<div class="etapa"><b>${t}</b><p>${p}</p><div class="pie" ${g}>${pie}</div></div>`;
  E.embudo = () => `<div class="fila"><h2 style="margin:0">Embudos</h2><span class="sp"></span>
      <span class="op" data-g="campana">🔔 Seguimientos</span><button class="guardar" data-g="publicar">Publicar</button></div>
    <div class="lienzo">
      ${caja('🤖 Bot · Bienvenida', 'Pregunta el examen y manda la clase.', '🤖 Si no contesta: 3 h · 23 h', 'data-g="pie-bot"')}
      ${caja('🧑 Setter · Dolor', 'Indagá qué le cuesta y cuánto estudia.', '🧑 Si no contesta: 4 h · 20 h · 2 días', 'data-g="pie-setter"')}
      ${caja('🧑 Setter · Link', 'Mandá el link de agenda con su horario.', '🧑 Si no contesta: 2 h · 22 h')}
      <div class="etapa" data-g="panel" style="width:280px"><b>Si no contesta · Dolor</b>
        <div class="caja" style="margin:8px 0" data-g="horas"><b>🧑 Setter · a las 4 h sin respuesta</b><p>Qué escribir: preguntale cuántas horas estudia hoy.</p></div>
        <div class="caja" style="margin:8px 0;opacity:.6" data-g="robot"><b>🤖 Automático · 20 h</b><p>Solo lectura</p></div>
        <div class="ops" data-g="agregar"><span class="op">+ Agregar seguimiento</span><span class="op">Copiar a…</span></div></div>
    </div>`;

  const P = (sec, titulo, escena, g, voz) => ({ sec, titulo, escena, g, voz });
  window.GUIAS.push({
    id: 'seguimientos', rol: 'setter', icono: '⏰', titulo: 'Seguimientos: usarlos y ajustarlos',
    desc: 'A quién le toca hoy, cómo se cuentan, programarlos, pasadas las 24 horas y cómo cambiar los de tu etapa.',
    estado: 'nueva',
    pasos: [
      P('Encontrar a quién le toca', 'Abrí el Filtro', 'inbox', 'filtro',
        'Entrá a Conversaciones y tocá Filtro, arriba de la lista. La primera sección, Rápidos y guardados, ya tiene las listas armadas para seguimientos.'),
      P('Encontrar a quién le toca', 'Elegí un rápido', 'inbox', 'rapidos',
        'Les escribiste te muestra a los que no contestaron y todavía pueden agendar. Sin seguimiento son los que nunca volviste a escribir, y Toca seguimiento son los que la etapa pide hoy.'),
      P('Encontrar a quién le toca', 'Afiná por cantidad', 'inbox', 'afinar',
        'Si querés, en Seguimientos elegís cuántos lleva cada lead, por ejemplo los que van por el segundo. Y en Etapa del setting lo cortás por etapa.'),
      P('Encontrar a quién le toca', 'Leé la fila', 'chat', 'fila',
        'En cada fila, el relojito te avisa que toca seguimiento, y al lado ves cuántos le hiciste y hace cuánto fue tu último mensaje. En rojo, todavía no le hiciste ninguno.'),

      P('Mandar y contar un seguimiento', 'Mirá la tarjeta del lead', 'chat', 'racha',
        'Al abrir el chat, el anillo de Seguimientos te dice cuántos van y en qué etapa. El reloj de arena es el tiempo que te queda antes de que se cierre la ventana.'),
      P('Mandar y contar un seguimiento', 'La casilla Seguimiento', 'chat', 'casilla',
        'Al lado de enviar está la casilla Seguimiento. Si el lead no te contesta hace más de una hora, ya viene tildada y te dice qué número es. Si no es un seguimiento, destildala.'),
      P('Mandar y contar un seguimiento', 'Corregí después de mandar', 'chat', 'marca',
        'Abajo de cada mensaje tuyo aparece Seguimiento, con su número y su etapa. Tocalo para que no cuente, o pasá el mouse por un mensaje sin marca para marcarlo.'),
      P('Mandar y contar un seguimiento', 'Los automáticos ya cuentan', 'chat', 'auto',
        'Si ves Seguimiento auto, lo mandó el sistema y ya cuenta en el chat, sin que hagas nada. No suma en tu reporte, porque no lo escribiste vos.'),

      P('Programar un seguimiento', 'Tocá el reloj', 'chat', 'reloj',
        'Escribí el mensaje y tocá el reloj de la caja, Seguimiento si no responde. Podés mandar un texto o uno de los audios del equipo. Funciona mientras la ventana de veinticuatro horas está abierta.'),
      P('Programar un seguimiento', 'Elegí cuándo', 'chat-prog', 'programar',
        'Elegí en cuántas horas. Antes del cierre es lo más usado: sale solo justo antes de que se cumplan las veinticuatro horas. Si el lead escribe antes, se cancela solo.'),
      P('Programar un seguimiento', 'Más de un día', 'chat-prog', 'programar',
        'Si elegís dos o tres días, no sale solo: a esa hora te aparece en Toca seguimiento con tu texto, y lo mandás vos con un toque.'),
      P('Programar un seguimiento', 'Ver o cancelar', 'chat-prog', 'chip',
        'Lo programado queda en la etiqueta violeta arriba de la caja. Tocala para verlo y tocá la cruz si lo querés cancelar.'),

      P('Pasadas las 24 horas', 'Instagram con un toque', 'chat-24', 'ig',
        'En Instagram, escribí el mensaje y tocá Copiar y abrir Instagram. Se abre su chat con el texto copiado: lo pegás, lo mandás, y Work lo cuenta solo como seguimiento tuyo.'),
      P('Pasadas las 24 horas', 'Pasá al siguiente', 'chat-24', 'sig',
        'Después tocá Siguiente y vas a la conversación de abajo, sin perder tu lista.'),
      P('Pasadas las 24 horas', 'WhatsApp con plantilla', 'chat-24', 'plantilla',
        'En WhatsApp, pasado un día, solo se puede con una plantilla aprobada. Tocá Mandar plantilla, elegí una, y sale con el nombre del lead.'),

      P('Ajustar los seguimientos de tu etapa', 'Abrí Embudos', 'embudo', 'pie-setter',
        'En tu dock, entrá a Embudos. Cada columna es una etapa, y abajo de cada caja del setter está la franja Si no contesta, con las horas de cada seguimiento.'),
      P('Ajustar los seguimientos de tu etapa', 'Tocá Si no contesta', 'embudo', 'panel',
        'Tocá esa franja y se abre el panel de la etapa. La persona es un seguimiento tuyo, y el robot es uno automático.'),
      P('Ajustar los seguimientos de tu etapa', 'Cambiá horas y nota', 'embudo', 'horas',
        'En los tuyos podés cambiar a cuántas horas sin respuesta te avisa, y escribir una nota con qué mandar. Esa nota te aparece en el aviso del chat.'),
      P('Ajustar los seguimientos de tu etapa', 'Agregá o copiá', 'embudo', 'agregar',
        'Con Agregar seguimiento sumás otro, hasta ocho por etapa. Y con Copiar a llevás la misma cadena a otra etapa.'),
      P('Ajustar los seguimientos de tu etapa', 'Publicá', 'embudo', 'publicar',
        'Cuando termines, tocá Publicar, revisá el resumen y tocá Publicar la Guía. Desde ese momento corre así para todo el equipo.'),

      P('Lo que pasa por la dirección comercial', 'Los automáticos, se piden', 'embudo', 'robot',
        'Los seguimientos automáticos se ven pero no se editan: los cambia la dirección comercial. Lo mismo con la campanita Seguimientos de arriba, que los prende o los apaga para todo el embudo.'),
      P('Lo que pasa por la dirección comercial', 'Seguimientos del bot', 'embudo', 'pie-bot',
        'Los mensajes del bot cuando el lead no contesta están al pie de su caja. El texto lo podés cambiar vos con Editar textos. Si querés cambiar cuánto espera, pedíselo a la dirección comercial.'),
    ],
  });
})();
