// Mockup de Guías: biblioteca + reproductor con la voz del navegador (speechSynthesis).
(() => {
  const $ = (s) => document.querySelector(s);
  const win = $('#win'), pantalla = $('#pantalla');
  const ROLES = { closer: 'Closer', setter: 'Setter' };
  const DOCK = {
    closer: [['dock-llamadas', 'Llamadas'], ['dock-seguir', 'Seguir'], ['dock-reporte', 'Reporte'], ['dock-dashboard', 'Dashboard'], ['dock-cartera', 'Mi cartera'], ['dock-chats', 'Chats']],
    setter: [['dock-agendas', 'Mis agendas'], ['dock-inbox', 'Conversaciones'], ['dock-embudos', 'Embudos'], ['dock-reporte', 'Reporte'], ['dock-dashboard', 'Dashboard'], ['dock-chats', 'Chats']],
  };
  const ACTIVO = { llamadas: 'dock-llamadas', conf: 'dock-llamadas', form: 'dock-llamadas', res: 'dock-llamadas', seguir: 'dock-seguir',
                   dashboard: 'dock-dashboard', reporte: 'dock-reporte', inbox: 'dock-inbox', chat: 'dock-inbox', 'chat-prog': 'dock-inbox', 'chat-24': 'dock-inbox', embudo: 'dock-embudos' };

  // ---------- Pantallas simuladas ----------
  const tarjeta = (n, h, e, c) => `<div class="tj"><b>${n}</b><small>${h}</small><br><span class="est ${c}" ${e === 'Confirmada' ? 'data-g="estado"' : ''}>${e}</span></div>`;
  const cabFicha = (tab) => `
    <div class="ficha">
      <div class="lado"><b>Valentina Rojas</b>Residencia Perú · Segmento B<br>Hoy 16:00 · Sesión de Aceleración<br>
        <span class="pasar" data-g="pasar">AA · Andrés ▾ <b style="display:inline;font-size:12px">Pasar</b></span></div>
      <div><div class="fila"><div class="tabs">
        ${['Confirmación', 'Resultado', 'Historial', 'Formulario'].map(t => `<span class="${t === tab ? 'on' : ''}" data-g="tab-${t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}">${t}</span>`).join('')}
      </div></div>`;
  const op = (t, on) => `<span class="op ${on ? 'on' : ''}">${t}</span>`;
  const ESCENAS = {
    llamadas: () => `
      <div class="fila"><h2 style="margin:0">Llamadas</h2><span class="sp"></span>
        <div class="tabs" data-g="vista-calendario"><span class="on">Tablero</span><span>Tabla</span><span>Calendario</span></div>
        <span class="kbd" data-g="buscar">🔍 Buscar un lead · Ctrl+P</span></div>
      <div class="cols">
        <div class="col" data-g="col-atrasadas"><b>Atrasadas</b>${tarjeta('Martín Díaz', 'Ayer 18:00', 'Sin contactar', 'no')}</div>
        <div class="col"><b>Hoy</b>${tarjeta('Valentina Rojas', '16:00 · Segmento B', 'Confirmada', 'ok')}${tarjeta('Lucía Herrera', '18:00 · Segmento C', 'En confirmación', 'en')}</div>
        <div class="col"><b>Reportadas</b>${tarjeta('Carlos Méndez', '11:00 · Venta', 'Confirmada', 'ok').replace('data-g="estado"', '')}</div>
      </div>`,
    conf: () => cabFicha('Confirmación') + `
      <div class="caja" data-g="notas"><b>Notas de confirmación</b><p>Confirmó por WhatsApp. Pregunta por cuotas.</p>
        <b style="margin-top:10px">Notas para la llamada</b><p>Rinde en marzo, estudia sola, trabaja de noche.</p></div>
      <div class="caja"><b>¿Cómo viene la confirmación?</b><span class="op" data-g="pedir">Pedir actualización</span></div>
      <div class="caja" data-g="cambio"><b>¿Cambió algo con la llamada?</b><div class="ops"><span class="op" data-g="reprogramar">Reprogramar</span>${op('Canceló')}${op('No show')}</div></div>
      </div></div>`,
    form: () => cabFicha('Formulario') + `
      <div class="caja"><b>¿Qué examen buscás pasar?</b><p>Examen de residencias | Perú</p></div>
      <div class="caja"><b>¿Cuánto tiempo le dedicás por día?</b><p>Entre 4 y 6 horas</p></div>
      <div class="caja"><b>¿Podés invertir en tu preparación?</b><p>Sí, en cuotas</p></div></div></div>`,
    res: () => cabFicha('Resultado') + `
      <div class="caja" data-g="q-paso"><b>¿Qué pasó con esta llamada?</b><div class="ops">${op('Asistió', 1)}${op('No asistió')}${op('Canceló')}${op('Reagenda')}</div></div>
      <div class="caja" data-g="q-oferta"><b>¿Estuvo el decisor? · ¿Se presentó la oferta?</b><div class="ops">${op('Sí', 1)}${op('No')}</div></div>
      <div class="caja" data-g="q-venta"><b>¿Se cerró la venta?</b><div class="ops">${op('Sí, cerró')}${op('Aceptó, paga después')}${op('No cerró', 1)}</div></div>
      <div class="caja" data-g="q-sigue"><b>¿Cómo sigue?</b><div class="ops">${op('Agendar 2ª llamada', 1)}${op('Programar seguimiento')}${op('Descartar')}</div>
        <div class="ops" style="margin-top:8px"><span class="op" data-g="q-dari">☑ Evento en Google Calendar · ☐ Mensaje para Dari</span><span class="op" data-g="q-wa">☐ Avisarme por WhatsApp</span></div></div>
      <button class="guardar" data-g="guardar">Guardar el resultado</button></div></div>`,
    seguir: () => `<h2>Seguir</h2>
      <div class="caja" data-g="atrasados"><b>Atrasados</b>${tarjeta('Martín Díaz', 'Seguimiento 2 de 3 · vencía ayer', 'Sin contactar', 'no')}</div>
      <div class="caja"><b>Para hoy</b>${tarjeta('Sofía Paz', 'Seguimiento 1 de 3 · paga hoy', 'En confirmación', 'en')}</div>`,
    dashboard: () => `<h2>Dashboard</h2>
      <div class="kpis" data-g="kpis">${[['Show up', '82%'], ['Close rate', '31%'], ['Cash collected', '$4.180'], ['Comisiones', '$418']].map(([a, b]) => `<div class="kpi"><small>${a}</small><b>${b}</b></div>`).join('')}</div>
      <div class="embudo" data-g="embudo"><div class="fila"><b>Embudo</b><span class="sp"></span><div class="tabs"><span class="on">Todos</span><span>Setting</span><span>Workshop</span><span>Otras</span></div></div>
        <div class="bar" style="width:100%">Agendaron · 42</div><div class="bar" style="width:82%">Asistieron · 34</div><div class="bar" style="width:60%">Les presentaste · 25</div><div class="bar" style="width:31%">Compraron · 13</div></div>`,
    reporte: () => `<h2>Reporte del día</h2>
      <div class="caja"><b>Tus números de hoy</b><p>3 llamadas · 2 asistieron · 1 venta</p><div class="ops" style="margin-top:10px"><button class="guardar" data-g="iniciar">Iniciar reporte</button>${op('Están bien')}</div></div>
      <div class="caja"><b>Tu victoria</b><div class="ops">${op('De un lead', 1)}${op('General')}</div><b style="margin-top:10px">Tu objetivo para mañana</b><p>Cerrar a Lucía en la 2ª llamada.</p></div>
      <button class="guardar" data-g="enviar">Enviar reporte</button>`,
    bug: () => ESCENAS.llamadas() + `<div class="biblio" style="width:460px;top:90px"><div class="biblio-cab"><b>Encontré un problema</b></div>
      <div style="padding:16px"><div class="caja"><b>¿Qué pasó?</b><p>Al guardar el resultado de Martín me dio error…</p></div>
      <div class="caja"><p>📎 Captura de pantalla adjunta · Link de Loom (opcional)</p></div><button class="guardar" data-g="bug-enviar">Enviar reporte</button></div></div>`,
    cartel: () => ESCENAS.llamadas() + `<div data-g="cartel" style="position:absolute;right:24px;top:70px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;box-shadow:0 10px 30px rgba(0,0,0,.12);display:flex;gap:12px;align-items:center;font-size:13px">⚠️ Algo falló en la última acción <span class="op">Reportar</span></div>`,
    herr: () => ESCENAS.llamadas(),
  };
  window.ESCENAS = ESCENAS; // las guías de setter suman las suyas en guias-setter.js

  let rolActual = 'closer';
  function pintar(escena, rol) {
    const r = rol || rolActual;
    const nav = DOCK[r] || DOCK.closer;
    $('#dockNav').innerHTML = nav.map(([g, t]) => `<button class="dk ${ACTIVO[escena] === g ? 'on' : ''}" data-g="${g}">${t}</button>`).join('');
    $('#dockNav').setAttribute('data-g', 'dock-nav');
    pantalla.innerHTML = (ESCENAS[escena] || ESCENAS.llamadas)();
    $('#herr').hidden = escena !== 'herr' && escena !== 'herr-guias';
    if (g && !$('#paso').hidden) $('#biblio').hidden = true;
  }

  // ---------- Progreso (en Work: por usuario, en la base) ----------
  const progreso = JSON.parse(localStorage.getItem('guias-mock') || '{}');
  const guardarProg = () => localStorage.setItem('guias-mock', JSON.stringify(progreso));
  const pendientes = () => GUIAS.filter(g => g.rol === rolActual && (progreso[g.id] || 0) < g.pasos.length).length;
  function cuenta() {
    const n = pendientes();
    $('#cuentaGuias').textContent = n || '';
    $('#btnHerr').innerHTML = '⌘' + (n ? '<span class="pt"></span>' : '');
  }

  // ---------- Biblioteca ----------
  function biblioteca() {
    $('#rolSeg').innerHTML = Object.entries(ROLES).map(([k, v]) => `<button class="${k === rolActual ? 'on' : ''}" data-rol="${k}">${v}</button>`).join('');
    const gs = GUIAS.filter(g => g.rol === rolActual);
    $('#biblioLista').innerHTML = gs.map(g => {
      const hechos = progreso[g.id] || 0, total = g.pasos.length;
      const min = Math.max(1, Math.round(g.pasos.reduce((n, p) => n + p.voz.split(/\s+/).length, 0) / 150));
      const tag = hechos >= total ? '<span class="tag vista">Vista</span>' : hechos ? `<span class="tag mitad">Vas por el paso ${hechos + 1}</span>` : '<span class="tag nueva">Nueva</span>';
      const secs = [...new Set(g.pasos.map(p => p.sec))];
      return `<div class="gcard"><div class="ic">${g.icono}</div><div><h4>${g.titulo}</h4><p>${g.desc}</p>
        <div class="meta">${tag}<span>${total} pasos · ${min} min</span></div>
        <div class="secs">${secs.map(s => `<button data-guia="${g.id}" data-sec="${s}">${s}</button>`).join('')}</div></div>
        <div class="acc"><button class="bt pri" data-guia="${g.id}">${hechos && hechos < total ? 'Seguir' : '▶ Reproducir'}</button>
        <button class="bt" data-guia="${g.id}" data-leer="1">Leer</button></div></div>`;
    }).join('') || '<p style="color:var(--mut)">No hay guías para este rol.</p>';
  }
  // Una sola ventana a la vez: abrir Herramientas o la biblioteca cierra la guía que se está reproduciendo.
  const enGuia = () => !$('#paso').hidden;
  function abrirBiblio() { if (enGuia()) cerrar(); $('#herr').hidden = true; $('#biblio').hidden = false; biblioteca(); }
  $('#btnHerr').onclick = () => { if (enGuia()) cerrar(); $('#biblio').hidden = true; $('#herr').hidden = !$('#herr').hidden; };
  $('#herrGuias').onclick = abrirBiblio;
  $('#abrirDirecto').onclick = (e) => { e.preventDefault(); abrirBiblio(); };
  $('#cerrarBiblio').onclick = () => { $('#biblio').hidden = true; };
  $('#biblio').onclick = (e) => {
    const r = e.target.closest('[data-rol]');
    if (r) { rolActual = r.dataset.rol; pintar(rolActual === 'setter' ? 'inbox' : 'llamadas'); biblioteca(); cuenta(); return; }
    const b = e.target.closest('[data-guia]');
    if (!b) return;
    const g = GUIAS.find(x => x.id === b.dataset.guia);
    let i = 0;
    if (b.dataset.sec) i = g.pasos.findIndex(p => p.sec === b.dataset.sec);
    else if ((progreso[g.id] || 0) < g.pasos.length) i = progreso[g.id] || 0;
    $('#biblio').hidden = true;
    iniciar(g, i, !b.dataset.leer);
  };

  // ---------- Voz ----------
  const tts = window.speechSynthesis;
  let voz = null;
  function elegirVoz() {
    const vs = (tts && tts.getVoices()) || [];
    const es = vs.filter(v => /^es/i.test(v.lang));
    voz = es.find(v => /google/i.test(v.name) && /419|US|MX|AR/i.test(v.lang)) || es.find(v => /google/i.test(v.name))
       || es.find(v => /(AR|419|MX|US)/.test(v.lang)) || es[0] || null;
  }
  if (tts) { elegirVoz(); tts.onvoiceschanged = elegirVoz; }

  // ---------- Reproductor ----------
  const VEL = [1, 1.25, 1.5, 0.85];
  let g = null, i = 0, sonando = false, conVoz = true, vel = 0, timer = null, token = 0;

  function iniciar(guia, desde, auto) {
    $('#biblio').hidden = true; $('#herr').hidden = true; // la guía arranca sin ventanas encima
    g = guia; i = Math.max(0, desde);
    if (g.rol !== rolActual) rolActual = g.rol;
    ['#velo', '#foco', '#paso'].forEach(s => { $(s).hidden = false; });
    $('#guiaNom').textContent = g.titulo;
    $('#listaPasos').innerHTML = g.pasos.map((p, k) => (k === 0 || g.pasos[k - 1].sec !== p.sec ? `<li class="sec">${p.sec}</li>` : '') + `<li data-k="${k}">${p.titulo}</li>`).join('');
    mostrar();
    if (auto) reproducir(); else pausar();
  }
  function cerrar() {
    pausar();
    ['#velo', '#foco', '#paso'].forEach(s => { $(s).hidden = true; });
    $('#listaPasos').hidden = true;
    pintar(rolActual === 'setter' ? 'inbox' : 'llamadas'); cuenta();
  }
  function marcar() { progreso[g.id] = Math.max(progreso[g.id] || 0, i + 1); guardarProg(); cuenta(); }

  function mostrar() {
    const p = g.pasos[i];
    pintar(p.escena, g.rol);
    $('#pasoNum').textContent = `${i + 1} de ${g.pasos.length}`;
    $('#pasoSeccion').textContent = p.sec;
    $('#pasoTitulo').textContent = p.titulo;
    $('#pasoVoz').innerHTML = p.voz.split(/(\s+)/).map(w => /\s/.test(w) ? w : `<span class="w">${w}</span>`).join('');
    $('#barra').style.width = `${((i + 1) / g.pasos.length) * 100}%`;
    [...$('#listaPasos').querySelectorAll('li[data-k]')].forEach(li => {
      const k = +li.dataset.k; li.className = k === i ? 'on' : k < i ? 'hecho' : '';
    });
    requestAnimationFrame(() => enfocar(p.g));
  }

  // El foco sigue al elemento; la tarjeta del paso se pone donde no lo tapa.
  function enfocar(sel) {
    const foco = $('#foco'), paso = $('#paso'), W = win.getBoundingClientRect();
    const el = sel && win.querySelector(`[data-g="${sel}"]`);
    if (!el) {
      foco.className = 'foco centro'; Object.assign(foco.style, { left: W.width / 2 + 'px', top: W.height / 2 + 'px', width: '0px', height: '0px' });
      Object.assign(paso.style, { left: (W.width - 380) / 2 + 'px', top: (W.height - paso.offsetHeight) / 2 + 'px' });
      return;
    }
    const r = el.getBoundingClientRect(), pad = 6;
    const x = r.left - W.left - pad, y = r.top - W.top - pad, w = r.width + pad * 2, h = r.height + pad * 2;
    foco.className = 'foco pulso';
    Object.assign(foco.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    const ph = paso.offsetHeight || 230, pw = 380, m = 16;
    let left, top;
    if (x + w + m + pw < W.width) { left = x + w + m; top = y; }            // a la derecha
    else if (x - m - pw > 0) { left = x - m - pw; top = y; }                // a la izquierda
    else if (y - m - ph > 0) { left = x + w / 2 - pw / 2; top = y - m - ph; } // arriba
    else { left = x + w / 2 - pw / 2; top = y + h + m; }                    // abajo
    left = Math.min(Math.max(m, left), W.width - pw - m);
    top = Math.min(Math.max(m, top), W.height - ph - m);
    Object.assign(paso.style, { left: left + 'px', top: top + 'px' });
  }

  function hablar() {
    clearTimeout(timer);
    const p = g.pasos[i], mio = ++token;
    const palabras = [...$('#pasoVoz').querySelectorAll('.w')];
    const fin = () => { if (mio !== token) return; palabras.forEach(w => { w.className = 'w ya'; }); marcar(); if (sonando) timer = setTimeout(siguienteAuto, 700); };
    $('#pasoVoz').classList.add('hablando');
    if (!conVoz || !tts) {
      // Sin voz: avanza al ritmo de lectura, resaltando palabra por palabra.
      const ms = 60000 / (190 * VEL[vel]);
      palabras.forEach((w, k) => setTimeout(() => { if (mio === token && sonando) { if (k) palabras[k - 1].className = 'w ya'; w.className = 'w ahora'; } }, k * ms));
      timer = setTimeout(fin, palabras.length * ms + 300);
      return;
    }
    tts.cancel();
    const u = new SpeechSynthesisUtterance(p.voz);
    u.lang = (voz && voz.lang) || 'es-419'; if (voz) u.voice = voz; u.rate = VEL[vel];
    // Las posiciones de cada palabra en el texto, para resaltar la que se está diciendo.
    const pos = []; let c = 0; p.voz.split(/(\s+)/).forEach(t => { if (!/\s/.test(t) && t) pos.push(c); c += t.length; });
    u.onboundary = (e) => {
      if (mio !== token) return;
      const k = pos.findIndex((s, n) => e.charIndex >= s && (n === pos.length - 1 || e.charIndex < pos[n + 1]));
      palabras.forEach((w, n) => { w.className = n < k ? 'w ya' : n === k ? 'w ahora' : 'w'; });
    };
    u.onend = fin;
    tts.speak(u);
  }
  function siguienteAuto() { if (i < g.pasos.length - 1) { i++; mostrar(); hablar(); } else { sonando = false; $('#play').textContent = '↺'; } }
  function reproducir() { sonando = true; $('#play').textContent = '❚❚'; hablar(); }
  function pausar() {
    sonando = false; token++; clearTimeout(timer); if (tts) tts.cancel();
    $('#play').textContent = '▶'; $('#pasoVoz').classList.remove('hablando');
    $('#pasoVoz').querySelectorAll('.w').forEach(w => { w.className = 'w'; });
  }
  function ir(k) {
    const seguia = sonando; pausar(); i = Math.min(Math.max(0, k), g.pasos.length - 1); mostrar();
    if (seguia) reproducir(); else marcar();
  }

  $('#play').onclick = () => {
    if (sonando) return pausar();
    if ($('#play').textContent === '↺') { i = 0; mostrar(); }
    reproducir();
  };
  $('#atras').onclick = () => ir(i - 1);
  $('#adelante').onclick = () => ir(i + 1);
  $('#cerrarGuia').onclick = cerrar;
  $('#vel').onclick = () => { vel = (vel + 1) % VEL.length; $('#vel').textContent = VEL[vel] + '×'; if (sonando) { pausar(); reproducir(); } };
  $('#mute').onclick = () => { conVoz = !conVoz; $('#mute').textContent = conVoz ? '🔊' : '🔇'; if (sonando) { pausar(); reproducir(); } };
  $('#indice').onclick = () => { $('#listaPasos').hidden = !$('#listaPasos').hidden; requestAnimationFrame(() => enfocar(g.pasos[i].g)); };
  $('#listaPasos').onclick = (e) => { const li = e.target.closest('li[data-k]'); if (li) ir(+li.dataset.k); };
  document.addEventListener('keydown', (e) => {
    if (!g || $('#paso').hidden) return;
    if (e.key === 'Escape') cerrar();
    else if (e.key === 'ArrowRight') ir(i + 1);
    else if (e.key === 'ArrowLeft') ir(i - 1);
    else if (e.key === ' ') { e.preventDefault(); $('#play').click(); }
  });
  window.addEventListener('resize', () => { if (g && !$('#paso').hidden) enfocar(g.pasos[i].g); });

  pintar('llamadas'); cuenta();
})();
