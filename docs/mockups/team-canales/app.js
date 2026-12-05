// Mockup: canales de Team limpios, menciones con función y casos (alumno o lead) enlazados a su ficha y a Leadership.
Object.assign(ICONOS, {
  ojo: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  pregunta: 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
  reporte: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
  externo: 'M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
  bandeja: 'M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z',
  trofeo: 'M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2z',
  ficha: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM18 8h4M18 12h4',
});

const S = { yo: 'dari', canal: 'fulfillment', panel: null, tabPara: 'mepiden', filtroAg: 'hoy', borrador: { texto: '', menciones: [], caso: null }, pop: null, aviso: '' };
const $ = (sel) => document.querySelector(sel);
const P = (id) => PERSONAS[id] || { nombre: id === 'todos' ? 'todos' : id, color: '#666' };
const av = (id, chico) => `<span class="av ${chico ? 'av--chico' : ''}" style="background:${P(id).color}" title="${esc(P(id).nombre)}">${P(id).nombre[0].toUpperCase()}</span>`;
const yo = () => PERSONAS[S.yo];
const canalActual = () => AREAS.flatMap((a) => a.canales.map((c) => ({ ...c, area: a.key }))).find((c) => c.key === S.canal);

function toast(t) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d);
  setTimeout(() => d.remove(), 1900);
}

// ── Lo que me piden y lo que pedí: todas las menciones abiertas ──
function pendientes() {
  const me = [], pedi = [], vistos = new Set();
  const recorrer = (msgs, donde, caso) => msgs.forEach((m) => (m.menciones || []).forEach((x) => {
    if (vistos.has(m.id + x.a)) return;
    vistos.add(m.id + x.a);
    const item = { m, x, donde, caso: caso || m.caso };
    if (x.a === 'todos' && (x.faltan || []).includes(S.yo)) me.push(item);
    else if (x.a === S.yo && x.estado === 'abierto') me.push(item);
    if (m.de === S.yo && (x.estado === 'abierto' || (x.faltan || []).length)) pedi.push(item);
  }));
  Object.entries(MENSAJES).forEach(([k, msgs]) => recorrer(msgs, k));
  Object.entries(CASOS).forEach(([k, c]) => recorrer(c.hilo, CASOS[k].nombre, k));
  return { me, pedi };
}

// ── Columna izquierda ──
function renderLista() {
  const { me } = pendientes();
  let h = `<button class="parami" data-para><span class="ico">${ic('bandeja', 18)}</span><span><b>Para vos</b><small>Lo que te piden y lo que pediste</small></span><span class="num num--yo">${me.length}</span></button>`;
  AREAS.filter((a) => yo().areas.includes(a.key)).forEach((a) => {
    h += `<div class="eyebrow">${a.label}</div>`;
    a.canales.forEach((c) => {
      h += `<button class="fila" data-canal="${c.key}" aria-current="${S.canal === c.key && !S.panelSolo}"><span class="ico">${ic(c.icono, 16)}</span><span class="txt"><b>${c.nombre}</b>${c.nota ? `<small>${c.nota}</small>` : ''}</span>${c.nuevos ? `<span class="num">${c.nuevos}</span>` : ''}</button>`;
    });
    const casos = Object.entries(CASOS).filter(([, x]) => x.area === a.key && x.abierto);
    if (casos.length) {
      h += `<div class="eyebrow" style="margin-top:8px">${a.key === 'ventas' ? 'Leads en conversación' : 'Casos de alumnos'}</div>`;
      casos.forEach(([k, x]) => {
        h += `<button class="fila" data-caso="${k}" aria-current="${S.panel === k}"><span class="ico">${ic(x.tipo === 'lead' ? 'ficha' : 'birrete', 16)}</span><span class="txt"><b>${esc(x.nombre)}</b><small>${esc(x.estado)} · ${P(x.dueno).nombre}</small></span></button>`;
      });
    }
  });
  if (yo().areas.includes('desarrollo')) h += `<div class="eyebrow">Archivo</div><button class="fila" data-toast="Archivo: los canales viejos de Discord, solo lectura"><span class="ico">${ic('reporte', 16)}</span><span class="txt"><b>Archivo de Discord</b><small>Solo lectura</small></span></button>`;
  $('#lista').innerHTML = h;
}

// ── Menciones ──
function chipMencion(x, m) {
  const it = INTENCIONES[x.tipo];
  if (x.a === 'todos') {
    const total = x.vistos.length + x.faltan.length;
    const yoFalta = x.faltan.includes(S.yo);
    return `<span class="men men--info"><span class="tipo">${it.corto}</span>@todos <span class="vistos">${x.vistos.map((v) => av(v, true)).join('')}</span><span class="est">${x.vistos.length}/${total} lo vieron</span>${yoFalta ? `<button class="btn btn--chico btn--c1" data-visto="${m.id}">Visto</button>` : ''}</span>`;
  }
  const cerrado = x.estado !== 'abierto';
  const soy = x.a === S.yo;
  let acc = '';
  if (soy && !cerrado) {
    if (x.tipo === 'info') acc = `<button class="btn btn--chico btn--c1" data-cerrar="${m.id}:${x.a}">Visto</button>`;
    if (x.tipo === 'pregunta') acc = `<button class="btn btn--chico btn--c1" data-responder="${m.id}">Responder</button>`;
    if (x.tipo === 'pedido') acc = `<button class="btn btn--chico btn--c1" data-cerrar="${m.id}:${x.a}">Hecho</button><button class="btn btn--chico" data-leadership="${m.id}">${ic('tarea', 13)} A Leadership</button>`;
  }
  const est = cerrado ? `<span class="est est--ok">${ic('check', 12)} ${it.cierre}</span>` : `<span class="est est--abierto">${x.tipo === 'info' ? 'Sin ver' : 'Abierto'}</span>`;
  const tarea = x.tarea ? `<span class="est">· ${ic('tarea', 12)} ${esc(x.tarea)}</span>` : '';
  return `<span class="men men--${x.tipo}"><span class="tipo">${it.corto}</span>${av(x.a, true)} ${P(x.a).nombre} ${est}${tarea}${acc}</span>`;
}

function textoMsg(m) {
  let t = esc(m.texto);
  if (m.caso) t = t.replace(/#([A-ZÁÉÍÓÚ][\wáéíóúñ]+ [A-ZÁÉÍÓÚ][\wáéíóúñ]+)/, `<span class="caso-chip" data-caso="${m.caso}">${ic(CASOS[m.caso].tipo === 'lead' ? 'ficha' : 'birrete', 12)} $1</span>`);
  return (m.evento ? `<span class="evento">${m.evento}</span>` : '') + t;
}

function renderMsg(m) {
  const extra = (m.adjunto ? `<div class="adj">${ic('clip', 13)} ${esc(m.adjunto)}</div>` : '')
    + (m.bug ? `<div class="mens"><span class="men"><span class="tipo" style="background:var(--ln-danger-bg);color:var(--ln-danger)">Bug</span>${ic('bug', 13)} ${m.bug.estado} · ${P(m.bug.quien).nombre}</span></div>` : '');
  const acciones = `<span class="msg-acc">${m.bug ? '' : `<button class="btn btn--chico" data-abug="${m.id}">${ic('bug', 13)} Es un bug</button>`}<button class="btn btn--chico" data-leadership="${m.id}">${ic('tarea', 13)} Tarea</button></span>`;
  return `<div class="msg">${av(m.de)}<div class="q"><div class="quien">${P(m.de).nombre}<small>${m.hora}</small>${m.prioridad ? '<span class="evento" style="margin-left:6px">Prioridad</span>' : ''}</div><p>${textoMsg(m)}</p>${extra}${(m.menciones || []).length ? `<div class="mens">${m.menciones.map((x) => chipMencion(x, m)).join('')}</div>` : ''}</div>${acciones}</div>`;
}

// ── Vistas de canal ──
function vistaCharla(c) {
  const fijado = c.key === 'ventas' ? `<div class="aviso-canal">${ic('clip', 13)} Fijado: links de pago · grabación y Meet del workshop de esta semana</div>` : '';
  return fijado + (MENSAJES[c.key] || []).map(renderMsg).join('');
}

function reacciones(obj, clave) {
  return Object.entries(obj).map(([k, n]) => `<button class="reacc" data-reacc="${clave}:${k}">${ic(k, 13)} ${n}</button>`).join('') + `<button class="reacc" data-toast="Elegís una reacción">${ic('mas', 12)}</button>`;
}

const ETAPAS_AGENDA = [['nueva', 'Nueva'], ['confirmada', 'Confirmada'], ['resultado', 'Tuvo la llamada']];
function progreso(etapas, actual, extra) {
  const i = etapas.findIndex(([k]) => k === actual);
  return `<div class="pasos">${etapas.map(([, l], j) => `<span class="${j <= i ? 'ok' : ''}">${l}</span>`).join('')}${extra ? `<b class="estado t-verde">${extra}</b>` : ''}</div>`;
}

function vistaAgendas() {
  const ranking = Object.entries(RECORD.hoy).map(([p, n]) => `${av(p, true)} ${P(p).nombre} <b>${n}</b>`).join(' · ');
  let h = `<div class="marcador"><span>Hoy: ${ranking}</span><small>Récord del equipo: ${RECORD.record} en un día</small></div>`;
  if (S.filtroAg === 'hoy') {
    h += AGENDAS.map((a) => `<div class="agenda">
      <div class="agenda-cab">${av(a.setter)}<span><b>${P(a.setter).nombre}</b> consiguió una agenda<small>${a.hora}</small></span></div>
      <div class="agenda-cuerpo"><b>${esc(a.lead)}</b> <span class="estado t-gris">Seg. ${a.segmento}</span><small>${a.cuando} con ${P(a.closer).nombre}</small>
        ${a.alerta ? `<div class="alerta">${a.alerta}</div>` : ''}
        ${progreso(ETAPAS_AGENDA, a.etapa, a.resultado)}</div>
      <div class="agenda-pie">${reacciones(a.reacciones, 'ag' + a.id)}<span style="flex:1"></span>
        <button class="btn btn--chico" data-agdato="${a.id}">Dato mal</button>
        <button class="btn btn--chico" data-agcaso="${a.id}">${ic('mensaje', 13)} ${a.hilo ? a.hilo + ' en el caso' : 'Hablar del lead'}</button></div>
    </div>`).join('');
  } else {
    h += SIN_AGENDA.map((x) => `<div class="tarjeta" style="grid-template-columns:auto 1fr auto"><span class="estado t-gris" style="margin:0">${x.tipo}</span><span><b>${esc(x.lead)}</b><small>${x.hora}${x.setter ? ' · ' + P(x.setter).nombre : ''}</small></span><span class="acc"><button class="btn btn--chico" data-toast="Abre el caso del lead">${ic('mensaje', 13)}</button></span></div>`).join('');
  }
  return h;
}

function vistaExitos() {
  return EXITOS.map((x, i) => `<div class="agenda">
    <div class="agenda-cab"><span class="ico" style="width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--ln-warning-bg);color:var(--ln-warning)">${ic('trofeo', 18)}</span><span><b>${esc(x.alumno)}</b> ${esc(x.logro)}<small>${x.cuando} · a cargo ${P(x.cargo).nombre}</small></span></div>
    <div class="agenda-cuerpo">${progreso(ETAPAS_EXITO, x.etapa)}
      ${x.sesion ? `<small>Sesión de testimonio: ${x.sesion}</small>` : ''}${x.doc ? `<small>${ic('reporte', 12)} ${x.doc}</small>` : ''}</div>
    <div class="agenda-pie">${reacciones(x.reacciones, 'ex' + i)}<span style="flex:1"></span>
      ${x.etapa === 'victoria' ? `<button class="btn btn--chico btn--c1" data-exito="${i}:agendar">Agendar testimonio</button>` : ''}
      ${x.etapa === 'agendada' ? `<button class="btn btn--chico btn--c1" data-exito="${i}:escrito">Subir testimonio</button>` : ''}
      ${x.etapa === 'escrito' ? `<button class="btn btn--chico" data-toast="Abre el documento">Ver</button><button class="btn btn--chico btn--c1" data-exito="${i}:muro">Al Muro de Honor</button>` : ''}
      <button class="btn btn--chico" data-toast="Abre el caso del alumno">${ic('birrete', 13)}</button></div>
  </div>`).join('');
}

function vistaReportes(c) {
  const r = REPORTES[c.key];
  return `<div class="grupo"><span>Hoy · ${r.filas.filter((f) => f.estado === 'Enviado').length} de ${r.filas.length} enviados</span></div>` + r.filas.map((f) => `
    <div class="tarjeta"><span>${av(f.quien)}</span><span><b>${P(f.quien).nombre}</b><span class="estado ${f.estado === 'Enviado' ? 't-verde' : 't-ambar'}">${f.estado}${f.hora ? ' ' + f.hora : ''}</span><small>${f.cifras}</small></span>
    <span class="acc">${f.estado === 'Enviado' ? `<button class="btn btn--chico" data-toast="Abre el reporte de ${P(f.quien).nombre} en la herramienta">Ver</button>${f.quien === S.yo ? '<button class="btn btn--chico" data-toast="Abre tu reporte para corregirlo">Corregir</button>' : ''}<button class="btn btn--chico" data-toast="Hilo del reporte">${ic('mensaje', 13)}</button>` : (f.quien === S.yo ? '<button class="btn btn--chico btn--c1" data-toast="Abre Cerrar el día">Enviar el mío</button>' : `<button class="btn btn--chico" data-toast="Le llega un recordatorio a ${P(f.quien).nombre}">Recordar</button>`)}</span></div>`).join('');
}

const SIGUIENTE_ONB = { nuevo: ['contactado', 'Contactado'], contactado: ['agendada', 'Agendé la Onboarding'], agendada: ['hecha', 'Reportar la Onboarding'] };
function vistaOnboarding() {
  if (S.tabOnb === 'reac') {
    return REACTIVACIONES.map((r) => `<div class="agenda"><div class="agenda-cab"><span class="ico" style="width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--ln-ct3-bg)">${ic('llama', 16)}</span><span><b>Sesión de reactivación</b> · ${esc(r.alumno)}<small>${r.hora} · reportó ${P(r.quien).nombre}</small></span></div>
      <div class="agenda-cuerpo"><span class="estado ${r.resultado === 'Se tuvo' ? 't-verde' : 't-ambar'}" style="margin:0">${r.resultado}</span>${r.reporte ? `<div class="nota-traspaso">${esc(r.reporte)}</div>` : ''}</div>
      <div class="agenda-pie"><button class="btn btn--chico" data-toast="Abre el caso del alumno: el reporte ya está en su bitácora">${ic('birrete', 13)} Caso</button></div></div>`).join('');
  }
  return ONBOARDING.map((o, i) => {
    const sig = SIGUIENTE_ONB[o.etapa];
    return `<div class="agenda"><div class="agenda-cab">${av(o.closer)}<span><b>${P(o.closer).nombre}</b> vendió · <b>${esc(o.alumno)}</b> <span class="estado t-verde">${o.programa}</span><small>${o.hora} · a cargo ${P(o.cargo).nombre}</small></span></div>
      <div class="agenda-cuerpo"><div class="nota-traspaso"><b style="font-size:11px;color:var(--ln-text-muted)">NOTA DEL CLOSER</b><br>${esc(o.nota)}</div>
        ${progreso(ETAPAS_ONB, o.etapa)}${o.sesion ? `<small>Onboarding: ${o.sesion}</small>` : ''}${o.reporte ? `<div class="nota-traspaso">${esc(o.reporte)}</div>` : ''}</div>
      <div class="agenda-pie">${sig && o.cargo === S.yo ? `<button class="btn btn--chico btn--c1" data-onbpaso="${i}">${sig[1]}</button>` : (sig ? `<span class="est est--abierto">Le toca a ${P(o.cargo).nombre}</span>` : '')}
        <button class="btn btn--chico" data-pasar="${esc(o.alumno)}">Pasar a…</button>${o.caso ? `<button class="btn btn--chico" data-caso="${o.caso}">${ic('birrete', 13)} Caso</button>` : ''}</div></div>`;
  }).join('');
}

function vistaWins() {
  return WINS.map((w) => `<div class="tarjeta" style="grid-template-columns:40px 1fr auto"><span>${ic('llama', 20)}</span><span><b>${w.titulo} · ${esc(w.lead)}</b><small>${w.monto} · ${P(w.de).nombre}</small><div style="margin-top:6px">${Object.entries(w.reacciones).map(([k, n]) => `<span class="reacc">${ic(k, 13)} ${n}</span>`).join('')}</div></span>
    <span class="acc">${w.de === S.yo || S.yo === 'mario' ? '<button class="btn btn--chico" data-toast="Abre la venta en Work para corregirla">Corregir venta</button>' : ''}</span></div>`).join('');
}

function vistaNovedades() {
  const n = NOVEDAD, falto = n.faltan.includes(S.yo);
  return `<div class="msg">${av(n.de)}<div class="q"><div class="quien">${P(n.de).nombre}<small>${n.hora}</small></div><p><b>${n.titulo}</b><br>${esc(n.texto)}</p>
    <div class="mens"><span class="men men--info"><span class="tipo">Para todos</span><span class="vistos">${n.vistos.map((v) => av(v, true)).join('')}</span><span class="est">${n.vistos.length}/${n.vistos.length + n.faltan.length} lo vieron${S.yo === 'mario' ? ' · faltan ' + n.faltan.map((f) => P(f).nombre).join(', ') : ''}</span>${falto ? '<button class="btn btn--chico btn--c1" data-visto-nov>Visto</button>' : ''}</span></div></div></div>`;
}

const SUBTITULO = {
  charla: 'Charla del equipo. Lo de un alumno o un lead va a su caso.',
  agendas: 'Cada agenda nueva de los setters, con su avance. Se festeja y se habla del lead en su caso.',
  exitos: 'Victorias de alumnos, de la felicitación al testimonio y al Muro de Honor.',
  reportes: 'Quién envió el de hoy. El historial y las correcciones, en la herramienta.',
  onboarding: 'Cada alumno nuevo con la nota del closer y su avance hasta la Onboarding. También las reactivaciones.',
  wins: 'Festejo. Las correcciones van a la venta.',
  novedades: 'Anuncios del equipo: se marca que se vio.',
};
const HERRAMIENTA = { agendas: 'Agendas en Work', exitos: 'Muro de Honor', 'reportes-venta': 'Reportes en Work', 'reportes-equipo': 'Historial del staff', wins: 'Ventas en Work', onboarding: 'Estudiantes' };

function renderCanal() {
  const c = canalActual();
  const link = HERRAMIENTA[c.key] || HERRAMIENTA[c.tipo];
  const filtrosOnb = c.tipo === 'onboarding' ? `<div class="seg"><button data-tabonb="nuevos" aria-pressed="${S.tabOnb !== 'reac'}">Alumnos nuevos</button><button data-tabonb="reac" aria-pressed="${S.tabOnb === 'reac'}">Reactivaciones</button></div>` : '';
  const filtros = c.tipo === 'agendas' ? `<div class="seg"><button data-filtro="hoy" aria-pressed="${S.filtroAg === 'hoy'}">Agendas</button><button data-filtro="pend" aria-pressed="${S.filtroAg === 'pend'}">Sin agenda · ${SIN_AGENDA.length}</button></div>` : '';
  $('#cab').innerHTML = `<span class="ico">${ic(c.icono, 18)}</span><div><h1>${c.nombre}</h1><small>${SUBTITULO[c.tipo]}</small></div><div class="der">${filtros}${filtrosOnb}${link ? `<button class="btn" data-toast="Abre ${link}">${link} ${ic('externo', 13)}</button>` : ''}</div>`;
  const vistas = { exitos: vistaExitos, charla: vistaCharla, agendas: vistaAgendas, reportes: vistaReportes, onboarding: vistaOnboarding, wins: vistaWins, novedades: vistaNovedades };
  $('#cuerpo').innerHTML = vistas[c.tipo](c);
  $('#composer').hidden = !['charla', 'wins', 'agendas', 'exitos'].includes(c.tipo);
  renderComposer();
}

// ── Composer: la mención pide elegir qué se pide ──
function renderComposer() {
  const b = S.borrador;
  const chips = b.menciones.map((x, i) => `<span class="men men--${x.tipo}">${av(x.a, true)} ${P(x.a).nombre}
    <span class="seg">${Object.entries(INTENCIONES).map(([k, it]) => `<button data-int="${i}:${k}" aria-pressed="${x.tipo === k}">${it.label}</button>`).join('')}</span>
    <button data-quitar="${i}">${ic('cerrar', 12)}</button></span>`).join('');
  const caso = b.caso ? `<span class="caso-chip" data-caso="${b.caso}">${ic('birrete', 12)} ${esc(CASOS[b.caso].nombre)}</span>` : '';
  $('#borrador').innerHTML = chips + caso + (S.aviso ? `<span class="ayuda">${S.aviso}</span>` : '');
  $('#pop').hidden = !S.pop;
  if (S.pop === 'persona') $('#pop').innerHTML = `<div class="eyebrow">Mencionar</div>` + Object.keys(PERSONAS).filter((p) => p !== S.yo).map((p) => `<button class="fila" data-elegir="${p}">${av(p, true)}<span class="txt"><b>${P(p).nombre}</b><small>${P(p).rol}</small></span></button>`).join('');
  if (S.pop === 'caso') $('#pop').innerHTML = `<div class="eyebrow">Vincular un caso</div>` + Object.entries(CASOS).filter(([, x]) => x.area === canalActual().area).map(([k, x]) => `<button class="fila" data-vincular="${k}">${ic(x.tipo === 'lead' ? 'ficha' : 'birrete', 16)}<span class="txt"><b>${esc(x.nombre)}</b><small>${esc(x.sub)}</small></span></button>`).join('') + '<div class="vacio" style="padding:6px 8px">Buscás por nombre, teléfono o email.</div>';
}

function enviar() {
  const b = S.borrador, texto = $('#texto').value.trim();
  if (!texto && b.menciones.length) { S.aviso = 'Escribí qué necesitás: una mención sola no se manda.'; return renderComposer(); }
  if (!texto) return;
  const m = { id: Date.now(), de: S.yo, hora: 'ahora', texto: (b.caso ? `#${CASOS[b.caso].nombre} ` : '') + texto, caso: b.caso, menciones: b.menciones.map((x) => ({ ...x, estado: 'abierto' })) };
  if (b.caso) CASOS[b.caso].hilo.push(m);
  (MENSAJES[S.canal] = MENSAJES[S.canal] || []).push(m);
  S.borrador = { texto: '', menciones: [], caso: null }; S.aviso = ''; $('#texto').value = '';
  if (b.caso) toast(`También queda en el caso de ${CASOS[b.caso].nombre}`);
  render();
}

// ── Panel derecho: el caso o «Para vos» ──
function renderPanel() {
  const pan = $('#panel');
  if (!S.panel) { pan.hidden = true; return; }
  pan.hidden = false;
  if (S.panel === 'para') return renderPara(pan);
  const c = CASOS[S.panel];
  const tiposAlumno = ['Baja', 'Renovación', 'Cambio de programa', 'Extensión', 'Congelar', 'Acceso', 'Reclamo'];
  const tiposLead = ['Reasignar', 'Dato mal', 'Reprogramar', 'No califica', 'Pasar a triage'];
  pan.innerHTML = `<div class="cab"><span class="ico">${ic(c.tipo === 'lead' ? 'ficha' : 'birrete', 18)}</span><div><h1>${esc(c.nombre)}</h1><small>${esc(c.sub)}</small></div><div class="der"><button class="btn btn--chico" data-cerrar-panel>${ic('cerrar', 14)}</button></div></div>
  <div class="cuerpo">
    <div><span class="estado t-${c.tono}" style="margin:0">${c.estado}</span> <span class="est" style="font-size:12px;color:var(--ln-text-muted)">· responsable ${P(c.dueno).nombre}</span></div>
    ${c.prioridad ? `<div class="alerta" style="margin:0">Prioridad · ${esc(c.prioridad)}</div>` : ''}
    <div class="datos">${c.datos.map(([k, v]) => `<div class="dato"><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div>
    <button class="btn" data-toast="Abre la ficha en ${c.tipo === 'lead' ? 'Work' : 'la Academia'}">${ic('externo', 13)} Ficha en ${c.tipo === 'lead' ? 'Work' : 'la Academia'}</button>
    ${c.historial ? `<div class="grupo"><span>Cambios de su suscripción</span></div>${c.historial.map((h) => `<div class="paso"><b style="min-width:44px">${h.cuando}</b><span style="flex:1">${h.que} · ${esc(h.por)}</span>${av(h.quien, true)}</div>`).join('')}<div class="vacio">Cada extensión queda con quién y por qué: no hace falta preguntar en el canal.</div>` : ''}
    ${c.capturas ? `<button class="btn" data-toast="Las capturas que pegaron en el canal, juntas en el caso">${ic('clip', 13)} ${c.capturas} capturas del alumno</button>` : ''}
    ${c.pasos.length ? `<div class="grupo"><span>Qué falta</span></div>${c.pasos.map((p, i) => `<button class="paso ${p.hecho ? 'paso--ok' : ''}" data-paso="${i}"><i>${p.hecho ? ic('check', 12) : ''}</i><span>${p.t}</span></button>`).join('')}` : ''}
    <div class="grupo"><span>Registrar un cambio</span></div>
    <div class="tipos">${(c.tipo === 'lead' ? tiposLead : tiposAlumno).map((t) => `<button class="btn btn--chico" data-evento="${t}">${t}</button>`).join('')}</div>
    <div class="grupo"><span>Leadership</span></div>
    ${c.tareas.length ? c.tareas.map((t) => `<div class="tarea-l">${ic('tarea', 15)}<span style="flex:1">${esc(t.titulo)}</span>${av(t.quien, true)}<small>${t.estado}</small></div>`).join('') : '<div class="vacio">Sin tareas. Un pedido de este caso se puede pasar a Leadership.</div>'}
    <div class="grupo"><span>Conversación del caso · ${c.hilo.length}</span></div>
    ${c.hilo.length ? c.hilo.map(renderMsg).join('') : '<div class="vacio">Todavía nadie habló de este caso.</div>'}
    <div class="vacio">Lo que se escribe acá queda en la ficha y en la bitácora, no se pierde en el canal.</div>
  </div>`;
}

function renderPara(pan) {
  const { me, pedi } = pendientes();
  const lista = S.tabPara === 'mepiden' ? me : pedi;
  pan.innerHTML = `<div class="cab"><span class="ico">${ic('bandeja', 18)}</span><div><h1>Para vos</h1><small>Lo abierto, sin buscar en los canales</small></div><div class="der"><button class="btn btn--chico" data-cerrar-panel>${ic('cerrar', 14)}</button></div></div>
  <div class="cuerpo"><div class="seg"><button data-tab="mepiden" aria-pressed="${S.tabPara === 'mepiden'}">Me piden · ${me.length}</button><button data-tab="pedi" aria-pressed="${S.tabPara === 'pedi'}">Pedí · ${pedi.length}</button></div>
  ${lista.length ? lista.map(({ m, x, donde, caso }) => `<div class="pend">${av(S.tabPara === 'mepiden' ? m.de : (x.a === 'todos' ? 'mario' : x.a))}<div style="flex:1;min-width:0">
    <small>${S.tabPara === 'mepiden' ? P(m.de).nombre : 'Para ' + (x.a === 'todos' ? 'todos' : P(x.a).nombre)} · ${INTENCIONES[x.tipo].label} · ${caso ? esc(CASOS[caso].nombre) : '#' + donde} · ${m.hora}</small>
    <p>${esc(m.texto)}</p>${chipMencion(x, m)}</div></div>`).join('') : '<div class="vacio">Nada abierto.</div>'}
  </div>`;
}

function render() { renderLista(); renderCanal(); renderPanel(); }

// ── Eventos ──
function cerrarMencion(id, a) {
  const todos = [...Object.values(MENSAJES).flat(), ...Object.values(CASOS).flatMap((c) => c.hilo)];
  todos.filter((m) => String(m.id) === String(id)).forEach((m) => m.menciones.forEach((x) => {
    if (x.a === a) x.estado = x.tipo === 'pregunta' ? 'respondido' : (x.tipo === 'info' ? 'visto' : 'hecho');
    if (x.a === 'todos' && x.faltan.includes(S.yo)) { x.faltan = x.faltan.filter((f) => f !== S.yo); x.vistos.push(S.yo); }
  }));
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('button,[data-caso]');
  if (!t) return;
  const d = t.dataset;
  if (d.canal) { S.canal = d.canal; S.pop = null; }
  else if (d.caso) S.panel = d.caso;
  else if ('para' in d) S.panel = 'para';
  else if ('cerrarPanel' in d) S.panel = null;
  else if (d.tab) S.tabPara = d.tab;
  else if (d.toast) toast(d.toast);
  else if (d.cerrar) { const [id, a] = d.cerrar.split(':'); cerrarMencion(id, a); toast('Listo: quien te lo pidió lo ve'); }
  else if (d.visto) { cerrarMencion(d.visto, 'todos'); toast('Marcado como visto'); }
  else if ('vistoNov' in d) { NOVEDAD.faltan = NOVEDAD.faltan.filter((f) => f !== S.yo); NOVEDAD.vistos.push(S.yo); }
  else if (d.responder) { toast('Se abre la respuesta citada; al enviarla la pregunta queda respondida'); cerrarMencion(d.responder, S.yo); }
  else if (d.leadership) toast('Se abre «Definir» de Leadership con el texto, el responsable y el link al mensaje');
  else if (d.filtro) S.filtroAg = d.filtro;
  else if (d.agdato) toast('Elegís qué está mal (número, sin WhatsApp, persona): queda en la ficha y le avisa al setter');
  else if (d.agcaso) { const a = AGENDAS.find((x) => String(x.id) === d.agcaso); if (a.caso) S.panel = a.caso; else toast(`Abre el caso de ${a.lead}: la charla queda en su ficha y se ve desde acá`); }
  else if (d.reacc) { const [k, r] = d.reacc.split(':'); const o = k.startsWith('ag') ? AGENDAS.find((x) => 'ag' + x.id === k).reacciones : EXITOS[+k.slice(2)].reacciones; o[r] = (o[r] || 0) + 1; }
  else if (d.exito) { const [i, e] = d.exito.split(':'); const x = EXITOS[i];
    if (e === 'agendar') { x.etapa = 'agendada'; x.sesion = 'a elegir con el alumno'; toast('Le llega el link de la sesión de testimonio; Andrés la ve en su agenda'); }
    if (e === 'escrito') { x.etapa = 'escrito'; x.doc = 'Testimonio'; x.cargo = 'andres'; }
    if (e === 'muro') { x.etapa = 'muro'; toast('Publicado en el Muro de Honor'); } }
  else if (d.onbpaso) { const o = ONBOARDING[d.onbpaso]; o.etapa = SIGUIENTE_ONB[o.etapa][0]; if (o.etapa === 'agendada') o.sesion = 'viernes 17:00'; toast(o.etapa === 'hecha' ? 'Se abre el reporte de la Onboarding' : 'El closer ve el avance'); }
  else if (d.tabonb) S.tabOnb = d.tabonb;
  else if (d.abug) { const m = MENSAJES[S.canal].find((x) => String(x.id) === d.abug); m.bug = { estado: 'Nuevo', quien: 'santi' }; toast('Se cargó en Bugs con el mensaje y sus capturas; el estado se ve acá'); }
  else if (d.pasar) toast(`Pasar ${d.pasar} a…: elegís a quién y por qué; le llega como Pedido y queda en el caso`);
  else if (d.paso) { const c = CASOS[S.panel]; c.pasos[d.paso].hecho = !c.pasos[d.paso].hecho; }
  else if (d.evento) toast(`${d.evento}: se registra en la ficha y la bitácora, y la plataforma hace lo que corresponde`);
  else if (t.id === 'b-mencion') S.pop = S.pop === 'persona' ? null : 'persona';
  else if (t.id === 'b-caso') S.pop = S.pop === 'caso' ? null : 'caso';
  else if (d.elegir) { S.borrador.menciones.push({ a: d.elegir, tipo: 'pregunta' }); S.pop = null; S.aviso = ''; }
  else if (d.vincular) { S.borrador.caso = d.vincular; S.pop = null; }
  else if (d.int) { const [i, k] = d.int.split(':'); S.borrador.menciones[i].tipo = k; }
  else if (d.quitar) S.borrador.menciones.splice(d.quitar, 1);
  else if (t.id === 'b-enviar') return enviar();
  else return;
  render();
});

document.addEventListener('keydown', (e) => { if (e.target.id === 'texto' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } });

// ── Barra del mockup ──
$('#mk-yo').addEventListener('change', (e) => {
  S.yo = e.target.value; S.panel = null;
  if (!yo().areas.includes(canalActual().area)) S.canal = yo().areas.includes('fulfillment') ? 'fulfillment' : 'ventas';
  render();
});
$('#mk-tema').addEventListener('change', (e) => { document.documentElement.dataset.tema = e.target.value; });
document.querySelectorAll('.mk-seg button').forEach((b) => b.addEventListener('click', () => {
  document.documentElement.dataset.modo = b.dataset.modo;
  document.querySelectorAll('.mk-seg button').forEach((x) => x.setAttribute('aria-pressed', x === b));
}));
$('#mk-notas').addEventListener('click', () => { $('#notas').hidden = !$('#notas').hidden; });
// El mensaje del canal que nombra un caso es el mismo que está en la conversación del caso.
Object.values(MENSAJES).flat().forEach((m) => { if (m.caso) CASOS[m.caso].hilo.unshift(m); });
render();
