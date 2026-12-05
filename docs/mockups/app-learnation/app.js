// Mockup de la app Learnation: modo Chat (el «Discord», con Leadership rápido) y modo Plataforma (lo de hoy). Todo de mentira.
const $ = (s) => document.querySelector(s);
const S = { rol: 'closer', modo: 'chat', tab: 'chats', conv: null, hoja: null, inicio: 'app', paso: 0, so: 'iphone', suena: {}, abierta: 'ventas', mio: {}, tarea: null };
AREAS.forEach((a) => a.canales.forEach((c) => { S.suena[c.id] = c.suena; }));
LEADERSHIP.mio.forEach((t, i) => { S.mio[i] = t.ok; });

const svg = (d) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  chat: svg('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
  plat: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
  alumno: svg('<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>'),
  check: svg('<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'),
  bell: svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
};
const SUENA = { todo: ['Todo', 'Cada mensaje suena'], menciones: ['Solo menciones', 'Suena cuando te etiquetan o con @área'], silencio: ['Silencio', 'No suena; se ve el número'] };

const rol = () => ROLES[S.rol];
const yo = () => PERSONAS[rol().yo];
const areas = () => AREAS.filter((a) => rol().areas.includes(a.id));
const canal = (id) => AREAS.flatMap((a) => a.canales).find((c) => c.id === id);
const directas = () => DIRECTAS.filter((d) => d.p !== rol().yo);
const sinLeer = () => areas().flatMap((a) => a.canales).filter((c) => S.suena[c.id] !== 'silencio').reduce((n, c) => n + c.sin, 0) + directas().reduce((n, d) => n + d.sin, 0);
const pendientesLd = () => LEADERSHIP.mio.filter((t, i) => !S.mio[i]).length;
const av = (p, extra = '') => `<span class="av ${extra}" style="background:${p.c}22;color:${p.c}">${p.ini}${p.on ? '<i class="on"></i>' : ''}</span>`;
const icoCanal = (c) => `<span class="av ch" style="background:var(--ln-ct3-bg)">${c.ico}</span>`;

function cabecera() {
  return `<div class="cab"><span class="cab-t">Chat</span>${sinLeer() ? `<span class="num">${sinLeer()}</span>` : ''}<span style="flex:1"></span>
    <button class="yo" data-hoja="modo" title="Cambiar de modo">${yo().ini}</button></div>`;
}

// El selector de modo: el mismo en el portal (tarjeta de sesión) y en el Chat (tu foto).
function selector() {
  const plat = PLATAFORMA[rol().cuenta];
  return `<div class="selector" role="group" aria-label="Modo">
    <button data-modo-app="plataforma" aria-pressed="${S.modo === 'plataforma'}">${I.plat}<span><b>${plat.n}</b><small>Lo de siempre</small></span></button>
    <button data-modo-app="chat" aria-pressed="${S.modo === 'chat'}">${I.chat}<span><b>Chat</b><small>Solo el equipo y Leadership</small></span>${sinLeer() ? `<i class="pto">${sinLeer()}</i>` : ''}</button>
  </div>`;
}

function pestañas() {
  const tabs = [['chats', 'Chat', I.chat, sinLeer()], ...(rol().alumnos ? [['alumnos', 'Alumnos', I.alumno, HILOS_ALUMNOS.filter((h) => h.pendiente).length]] : []),
    ['leadership', 'Leadership', I.check, pendientesLd()], ['ajustes', 'Qué suena', I.bell]];
  return `<nav class="tabs">${tabs.map(([id, n, ico, num]) => `<button data-tab="${id}" aria-pressed="${S.tab === id}">${ico}${num ? `<span class="pto">${num}</span>` : ''}${n}</button>`).join('')}</nav>`;
}

// ── Chat ──
function chats() {
  const filaCanal = (c) => `<div class="fila toca" data-conv="${c.id}">${icoCanal(c)}
      <span class="txt"><b>${c.n}</b><span class="muted trunc">${c.ult}</span></span>
      <span class="der"><span class="hora">${c.h}</span>${S.suena[c.id] === 'silencio' ? `<span class="silencio">🔕${c.sin ? ` ${c.sin}` : ''}</span>` : c.sin ? `<span class="num">${c.sin}</span>` : ''}</span></div>`;
  const conectados = Object.entries(PERSONAS).filter(([k, p]) => p.on && k !== rol().yo);
  return `<div class="cuerpo">
    <div class="buscar">⌕ Buscar en el chat</div>
    <div class="conectados">${conectados.map(([k, p]) => `<button data-conv="dm-${k}">${av(p)}<span>${p.n}</span><small>${p.src}</small></button>`).join('')}</div>
    <div class="card" style="padding:4px"><div class="fila toca" data-conv="learnito"><span class="av ch" style="background:var(--ln-brand-soft);color:var(--ln-brand)">✦</span>
      <span class="txt"><b>Learnito</b><span class="muted trunc">Preguntale lo que quieras del equipo o de un lead</span></span></div></div>
    ${areas().map((a) => {
      const sin = a.canales.filter((c) => S.suena[c.id] !== 'silencio').reduce((n, c) => n + c.sin, 0);
      const abierta = a.id === 'general' || S.abierta === a.id;
      return `<button class="area" data-area="${a.id}"><span>${a.n}</span>${a.id === 'general' ? '' : `${sin ? `<span class="num">${sin}</span>` : ''}<span class="muted">${abierta ? '▾' : '▸'}</span>`}</button>
        ${abierta ? `<div class="card" style="padding:4px">${a.canales.map(filaCanal).join('')}</div>` : ''}`;
    }).join('')}
    <button class="area"><span>Conversaciones</span><span class="muted">＋</span></button>
    <div class="card" style="padding:4px">${directas().map((d) => { const p = PERSONAS[d.p]; return `<div class="fila toca" data-conv="dm-${d.p}">${av(p)}
      <span class="txt"><b>${p.n}</b><span class="muted trunc">${d.ult}</span></span><span class="der"><span class="hora">${d.h}</span>${d.sin ? `<span class="num">${d.sin}</span>` : ''}</span></div>`; }).join('')}</div>
    <button class="area"><span>Bugs</span><span class="muted">▸</span></button>
  </div>`;
}

function conversacion() {
  const c = canal(S.conv);
  const dm = S.conv.startsWith('dm-') ? PERSONAS[S.conv.slice(3)] : null;
  const lt = S.conv === 'learnito';
  let msjs = CONVERSACIONES[S.conv];
  if (!msjs && dm) msjs = [{ tipo: 'dia', t: 'Hoy' }, { tipo: 'p', de: S.conv.slice(3), t: (DIRECTAS.find((d) => 'dm-' + d.p === S.conv) || { ult: '¡Hola!' }).ult }];
  if (!msjs && lt) msjs = [{ tipo: 'p', de: 'yo', t: '¿Qué tengo pendiente hoy?' }, { tipo: 'p', de: 'learnito', t: `${pendientesLd()} cosas en Leadership: la que vence primero es «${LEADERSHIP.mio[1].t}».` }];
  if (!msjs) msjs = [{ tipo: 'dia', t: 'Hoy' }, { tipo: 'p', de: 'nico', t: c.ult.replace(/^[^:]+: /, '') }];
  const cuerpo = msjs.map((m, i) => {
    if (m.tipo === 'dia') return `<span class="dia">${m.t}</span>`;
    if (m.tipo === 'bot') return `<div class="bot" data-msj="${i}"><div class="de"><span>WORK · ${m.de.toUpperCase()}</span><span>${m.h}</span></div><b>${m.titulo}</b><div class="muted" style="margin-top:3px">${m.t}</div>
      <div class="acciones">${m.acc.map((a) => `<button class="btn">${a}</button>`).join('')}<button class="btn">Responder</button></div></div>`;
    const mio = m.de === 'yo' || m.de === rol().yo;
    const p = m.de === 'learnito' ? { n: 'Learnito', ini: '✦', c: '#5B7CFF' } : PERSONAS[mio ? rol().yo : m.de];
    return `<div class="msj ${mio ? 'mio' : ''}" data-msj="${i}">${mio ? '' : av({ ...p, on: false })}<div class="gl">${mio ? '' : `<small style="color:${p.c}">${p.n}</small>`}${m.t}${m.reac ? `<br><span class="reac">${m.reac}</span>` : ''}${m.hilo ? `<br><span class="reac">↳ ${m.hilo} respuestas</span>` : ''}</div></div>`;
  }).join('');
  const titulo = dm ? `${av(dm)}<span class="txt"><b>${dm.n}</b><span class="muted">${dm.on ? `Conectado · ${dm.src}` : 'Visto hace 2 h'}</span></span>`
    : lt ? `<span class="av ch" style="background:var(--ln-brand-soft);color:var(--ln-brand)">✦</span><span class="txt"><b>Learnito</b><span class="muted">Lo ve solo quien pregunta</span></span>`
    : `${icoCanal(c)}<span class="txt"><b>${c.n}</b><span class="muted">${c.bot ? 'Avisos y charla' : 'Charla'}</span></span>`;
  return `<div class="conv-cab"><button class="volver" data-volver>‹</button>${titulo}${c ? `<button class="redondo" data-hoja="${c.id}" title="Qué suena">${S.suena[c.id] === 'silencio' ? '🔕' : '🔔'}</button>` : ''}</div>
    <div class="msjs">${cuerpo}<span class="dia" style="opacity:.7">Tocá un mensaje: reaccionar, responder o hacerlo tarea</span></div>
    <div class="escribir"><button class="redondo">＋</button><span class="campo">Escribí… @ para etiquetar</span><button class="redondo pri">🎙</button></div>`;
}

function alumnos() {
  return `<div class="cuerpo"><p class="titulo">Alumnos</p><p class="sub">Los hilos de RR y SI. Pendiente = el último mensaje es del alumno.</p>
    <div class="card" style="padding:4px">${HILOS_ALUMNOS.map((h) => `<div class="fila toca"><span class="av" style="background:var(--ln-ct3-bg)">${h.n.slice(0, 2).toUpperCase()}</span>
      <span class="txt"><b>${h.n}</b><span class="muted trunc">${h.ult}</span></span><span class="der"><span class="hora">${h.h}</span>${h.pendiente ? '<span class="chip c-mal">Pendiente</span>' : ''}</span></div>`).join('')}</div></div>`;
}

function leadership() {
  return `<div class="cuerpo"><p class="titulo">Leadership</p><p class="sub">Lo rápido, sin salir del chat.</p>
    <div class="anotar"><span>＋ Anotar una tarea…</span><button class="btn">Definir</button></div>
    <p class="eyebrow">Lo mío · hoy <a>Abrir Leadership ↗</a></p>
    <div class="card" style="padding:4px">${LEADERSHIP.mio.map((t, i) => `<div class="fila"><button class="casilla ${S.mio[i] ? 'si' : ''}" data-mio="${i}">${S.mio[i] ? '✓' : ''}</button>
      <span class="txt"><b style="${S.mio[i] ? 'text-decoration:line-through;opacity:.5' : ''}">${t.t}</b><span class="muted">${t.ritual ? 'Ritual · ' : ''}${t.d}</span></span><span class="muted">⋯</span></div>`).join('')}</div>
    <p class="eyebrow">Lo que pedí</p>
    <div class="card" style="padding:4px">${LEADERSHIP.pedi.map((t) => `<div class="fila">${av({ ...PERSONAS[t.a], on: false })}<span class="txt"><b>${t.t}</b><span class="muted">${PERSONAS[t.a].n}</span></span>
      <span class="der"><span class="chip ${t.estado[1]}">${t.estado[0]}</span><a class="muted" style="font-size:11px">Pedir update</a></span></div>`).join('')}</div>
    ${S.rol === 'admin' ? `<div class="card" style="margin-top:12px;display:flex;align-items:center;gap:10px"><span class="txt" style="flex:1"><b>${LEADERSHIP.aprobar} entregas esperan tu aprobación</b><span class="muted">Se aprueban en Leadership</span></span><button class="btn">Abrir ↗</button></div>` : ''}
  </div>`;
}

function ajustes() {
  return `<div class="cuerpo"><p class="titulo">Qué suena</p><p class="sub">Directas, menciones y @todos suenan siempre. Cada canal, a tu gusto.</p>
    ${areas().map((a) => `<p class="eyebrow">${a.n}</p><div class="card" style="padding:4px">${a.canales.map((c) => `<div class="fila toca" data-hoja="${c.id}">${icoCanal(c)}
      <span class="txt"><b>${c.n}</b><span class="muted">${SUENA[S.suena[c.id]][0]}</span></span><span class="muted">›</span></div>`).join('')}</div>`).join('')}
    <p class="eyebrow">Leadership</p><div class="card" style="padding:4px">
      ${[['Te pasaron una tarea', true], ['Vence algo hoy', true], ['Respondieron un update', false]].map(([n, on]) => `<div class="fila"><span class="txt"><b>${n}</b></span><span class="toggle ${on ? 'si' : ''}"></span></div>`).join('')}
    </div></div>`;
}

// ── Plataforma: lo de hoy ──
function plataforma() {
  const p = PLATAFORMA[rol().cuenta];
  return `<div class="cuerpo" style="padding-top:8px"><p class="titulo">${p.n}</p><p class="sub">${p.d}</p>
    <div class="maqueta"><div class="maq-barra"></div><div class="maq-grid">${p.secciones.map(([i, n]) => `<div class="kpi" style="padding:16px"><span style="font-size:22px">${i}</span><b style="font-size:15px;margin-top:8px">${n}</b></div>`).join('')}</div></div>
    ${S.tarjeta ? `<div class="sesion"><div class="fila" style="padding:4px 0 10px">${av(yo())}<span class="txt"><b>${yo().n}</b><span class="muted">${S.rol === 'setter' ? 'Setter · Work' : 'Equipo · Academia'}</span></span></div>
      <span class="muted" style="font-size:11px;font-weight:800;letter-spacing:.1em">MODO</span>${selector()}
      <div class="acciones"><button class="btn">Leadership</button><button class="btn">Configuración</button></div></div>` : ''}
    <div class="maq-dock">${['⌂', '💬', '🧰', '✦'].map((x) => `<span>${x}</span>`).join('')}<button class="yo" data-tarjeta>${yo().ini}</button></div>
    <p class="muted" style="margin:12px 4px">Es ${p.n === 'Work' ? 'Work' : 'la Academia'} de siempre. El selector está en tu tarjeta de sesión (tu foto, en el dock), al lado de Leadership.</p></div>`;
}

// ── Hojas ──
function hojaModo() {
  return `<div class="hoja"><div class="asa"></div><h4>Modo</h4><span class="muted">El mismo selector que en tu tarjeta de sesión del portal.</span>${selector()}</div>`;
}

function hojaSuena() {
  const c = canal(S.hoja);
  return `<div class="hoja"><div class="asa"></div><h4>${c.ico} ${c.n}</h4><span class="muted">Qué suena en tu teléfono</span>
    ${Object.entries(SUENA).map(([k, [n, d]]) => `<div class="opc" data-suena="${k}" aria-pressed="${S.suena[c.id] === k}"><span class="txt"><b>${n}</b><span class="muted">${d}</span></span>${S.suena[c.id] === k ? '✓' : ''}</div>`).join('')}</div>`;
}

function hojaMensaje() {
  return `<div class="hoja"><div class="asa"></div>
    <div class="reacs">${['🔥', '❤️', '💪', '👍', '😂', '👀'].map((r) => `<button>${r}</button>`).join('')}</div>
    ${[['↩', 'Responder'], ['🧵', 'Abrir hilo'], ['✦', 'Preguntarle a Learnito'], ['📋', 'Copiar']].map(([i, n]) => `<div class="opc"><span>${i}</span><span class="txt"><b>${n}</b></span></div>`).join('')}
    <div class="opc" data-tarea="1" aria-pressed="true"><span>✓</span><span class="txt"><b>Hacer tarea en Leadership</b><span class="muted">El mensaje queda citado en la tarea</span></span></div></div>`;
}

function hojaTarea() {
  return `<div class="hoja"><div class="asa"></div><h4>Tarea nueva</h4><span class="muted">Desde un mensaje de ${canal(S.conv) ? canal(S.conv).n : 'la conversación'}</span>
    <div class="campo-f">Título<b>Mandar el link de pago de RR a Carla</b></div>
    <div class="dos"><div class="campo-f">Quién<b>Yo ▾</b></div><div class="campo-f">Cuándo<b>Hoy ▾</b></div></div>
    <div class="campo-f">Tipo<b>Quick · 10 min</b></div>
    <div class="acciones"><button class="btn" data-cerrar-hoja>Cancelar</button><button class="btn pri" data-guardar-tarea>Guardar</button></div></div>`;
}

// ── Primera vez ──
function primera() {
  const pasos = `<div class="pasos">${[0, 1, 2, 3].map((i) => `<i class="${i <= S.paso ? 'si' : ''}"></i>`).join('')}</div>`;
  const sig = (txt = 'Seguir') => `<div class="relleno"></div><button class="btn pri" style="padding:14px" data-paso="${S.paso + 1}">${txt}</button>`;
  const plat = PLATAFORMA[rol().cuenta];
  const vistas = [
    `<div class="logo">L</div><p class="titulo" style="margin:0">Learnation</p><p class="sub" style="margin:0">El chat del equipo y tu plataforma, en una app.</p>
     <div class="relleno"></div><button class="btn blanco" style="padding:14px" data-paso="1">Entrar con Google</button>`,
    `${pasos}<p class="titulo" style="margin:0">Instalala</p><p class="sub" style="margin:0">Así abre como app y te llegan las notificaciones.</p>
     <div class="so"><button data-so="iphone" aria-pressed="${S.so === 'iphone'}">iPhone</button><button data-so="android" aria-pressed="${S.so === 'android'}">Android</button></div>
     ${(S.so === 'iphone' ? [['Abrí la Academia en Safari', 'En otro navegador de iPhone no se puede.'], ['Compartir ⬆ › «Agregar a inicio»', 'Aparece el ícono de Learnation.'], ['Abrila desde el ícono', 'Las notificaciones solo llegan así.']]
       : [['Abrí la Academia en Chrome', 'Abajo aparece el cartel de siempre.'], ['Tocá «Instalar»', 'Chrome pregunta y queda el ícono con tus apps.']])
       .map(([b, d], i) => `<div class="fila" style="padding:8px 0"><span class="paso-n">${i + 1}</span><span class="txt"><b>${b}</b><span class="muted">${d}</span></span></div>`).join('')}
     ${S.so === 'android' ? `<div class="pwa"><span class="av ch" style="background:var(--ln-brand-soft);color:var(--ln-brand);width:40px;height:40px">▯</span><span class="txt"><b>Instalar App</b><span class="muted">Acceso directo y más rápido</span></span><span class="muted">✕</span><button class="btn pri" style="padding:7px 12px">Instalar</button></div>` : ''}
     <span class="muted" style="text-align:center">Es la app web de la Academia (lo mismo que /instalar), no se baja de una tienda.</span>
     ${sig('Ya la instalé')}`,
    `${pasos}<p class="titulo" style="margin:0">Notificaciones</p><p class="sub" style="margin:0">Directas, menciones y @todos suenan siempre. Lo demás lo cambiás cuando quieras.</p>
     <div class="card" style="padding:4px">${areas().flatMap((a) => a.canales).map((c) => `<div class="fila">${icoCanal(c)}<span class="txt"><b>${c.n}</b></span><span class="toggle ${S.suena[c.id] !== 'silencio' ? 'si' : ''}"></span></div>`).join('')}</div>
     ${sig('Permitir notificaciones')}`,
    `${pasos}<p class="titulo" style="margin:0">¿Con qué arrancás?</p><p class="sub" style="margin:0">Los dos valen lo mismo: se cambia desde tu foto, en el portal o en el Chat.</p>
     <button class="opc" data-arranca="chat"><span class="av ch" style="background:var(--ln-brand-soft);color:var(--ln-brand)">${I.chat}</span><span class="txt"><b>Chat</b><span class="muted">El equipo, los avisos y tus tareas de Leadership</span></span></button>
     <button class="opc" data-arranca="plataforma"><span class="av ch" style="background:var(--ln-brand-soft);color:var(--ln-brand)">${I.plat}</span><span class="txt"><b>${plat.n}</b><span class="muted">${plat.d}</span></span></button>`,
  ];
  return `<div class="bienvenida">${vistas[S.paso]}</div>`;
}

function pintar() {
  const p = $('#pantalla');
  if (S.inicio === 'primera') { p.innerHTML = primera(); return; }
  let html = S.modo === 'plataforma' || S.conv ? '' : cabecera();
  if (S.modo === 'plataforma') html += plataforma();
  else if (S.conv) html += conversacion();
  else html += { chats, alumnos, leadership, ajustes }[S.tab]() + pestañas();
  if (S.hoja) html += `<div class="velo" data-cerrar>${S.hoja === 'msj' ? hojaMensaje() : S.hoja === 'modo' ? hojaModo() : S.hoja === 'tarea' ? hojaTarea() : hojaSuena()}</div>`;
  if (S.aviso) html += `<div class="toast">${S.aviso}</div>`;
  p.innerHTML = html;
}

document.addEventListener('click', (e) => {
  const d = (k) => e.target.closest(`[data-${k}]`)?.dataset;
  let x;
  S.aviso = null;
  if ((x = d('suena'))) { S.suena[S.hoja] = x.suena; S.hoja = null; }
  else if (d('tarea')) S.hoja = 'tarea';
  else if (d('guardar-tarea')) { S.hoja = null; S.aviso = 'Tarea guardada en Leadership · Deshacer'; }
  else if (d('cerrar-hoja') || e.target.matches('[data-cerrar]')) S.hoja = null;
  else if ((x = d('hoja'))) S.hoja = x.hoja;
  else if (d('msj') && !e.target.closest('button')) S.hoja = 'msj';
  else if (e.target.closest('.hoja') && !d('modo-app')) return;
  else if ((x = d('modo-app'))) { S.modo = x.modoApp; S.conv = null; S.hoja = null; S.tarjeta = false; }
  else if (d('tarjeta')) S.tarjeta = !S.tarjeta;
  else if ((x = d('conv'))) S.conv = x.conv;
  else if (d('volver')) S.conv = null;
  else if ((x = d('area'))) S.abierta = S.abierta === x.area ? null : x.area;
  else if ((x = d('tab'))) { S.tab = x.tab; S.conv = null; }
  else if ((x = d('mio'))) S.mio[x.mio] = !S.mio[x.mio];
  else if ((x = d('paso'))) S.paso = +x.paso;
  else if ((x = d('so'))) S.so = x.so;
  else if ((x = d('arranca'))) { S.modo = x.arranca; S.inicio = 'app'; S.paso = 0; $('#mk-inicio').value = 'app'; }
  else return;
  pintar();
});

$('#mk-rol').onchange = (e) => { S.rol = e.target.value; S.conv = null; if (S.tab === 'alumnos' && !rol().alumnos) S.tab = 'chats'; pintar(); };
$('#mk-inicio').onchange = (e) => { S.inicio = e.target.value; S.paso = 0; pintar(); };
$('#mk-tema').onchange = (e) => { document.documentElement.dataset.tema = e.target.value; };
document.querySelectorAll('.mk-seg button').forEach((b) => {
  b.setAttribute('aria-pressed', b.dataset.modo === document.documentElement.dataset.modo);
  b.onclick = () => { document.documentElement.dataset.modo = b.dataset.modo; document.querySelectorAll('.mk-seg button').forEach((o) => o.setAttribute('aria-pressed', o === b)); };
});
$('#mk-notas').onclick = () => { $('#notas').hidden = !$('#notas').hidden; };
(function desdeHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('rol')) { S.rol = h.get('rol'); $('#mk-rol').value = S.rol; }
  ['modo', 'inicio', 'so', 'conv', 'tab', 'hoja'].forEach((k) => { if (h.get(k)) S[k] = h.get(k); });
  if (h.get('paso')) S.paso = +h.get('paso');
  if (h.get('tarjeta')) S.tarjeta = true;
  if (h.get('claro')) document.documentElement.dataset.modo = 'claro';
})();
pintar();
