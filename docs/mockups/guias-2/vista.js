(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t).replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
  const ETAPAS = [['sin_confirmar', 'Sin confirmar'], ['confirmado', 'Confirmado']];
  const RES = { repro: 'Reprogramada', cancelo: 'Canceló', noshow: 'No show' };
  const SUB = { repro: 'Reprogramar', cancelo: 'Canceló la llamada', noshow: 'No show' };
  let vista = 'inicio', S = null, paso = 0, intentos = 0, pistas = 0, veredicto = null, timer = null;

  const avisar = (t) => { const a = $('#aviso'); a.textContent = t; a.className = 'si'; clearTimeout(timer); timer = setTimeout(() => { a.className = ''; }, 2600); };
  const chip = (l) => (l.res ? `<span class="chip mal">${RES[l.res.tipo]}</span>` : `<span class="chip ${l.etapa}">${ETAPAS.find((e) => e[0] === l.etapa)[1]}</span>`);

  const acciones = (l, i) => `<span class="acc">${l.confirma === i ? '<b>Confirmación</b>' : l.dia === 'hoy' ? `<button data-a="marcar" data-val="${i}">Marcar como confirmación</button>` : ''}<button data-a="anotar" data-val="${i}">Anotar para la llamada</button></span>`;

  function pantalla() {
    const l = L.elegido(S), lista = S.leads.filter((x) => x.dia === S.tab);
    return `
    <div class="franja"><b>Práctica</b> Nada de esto se manda ni se guarda. Los leads son de ejemplo.</div>
    <div class="app">
      <section class="panel"><h2>Confirmaciones</h2>
        <div class="seg">${[['hoy', 'Hoy'], ['paso', 'Ya pasaron']].map(([k, t]) => `<button data-a="tab" data-val="${k}" data-tab="${k}" class="${S.tab === k ? 'on' : ''}">${t} <i>${S.leads.filter((x) => x.dia === k).length}</i></button>`).join('')}</div>
        <div class="lista">${lista.map((x) => `<button class="it ${S.sel === x.id ? 'on' : ''}" data-a="elegir" data-val="${x.id}" data-lead="${x.id}">
          <span class="hora">${x.hora}<small>${x.closer}</small></span><span class="cuerpo"><b>${x.nombre}</b><small>${esc(x.chat.at(-1)?.t || 'Sin conversación por WhatsApp')}</small></span>${chip(x)}</button>`).join('')}</div>
      </section>
      <section class="panel">${!l ? '<p class="vacio">Elegí una llamada.</p>' : `<h2>${l.nombre}</h2>
        ${l.chat.length ? `<div class="chat">${l.chat.map((m, i) => `<div class="b ${m.de}">${esc(m.t)}${m.de === 'lead' && !l.res ? acciones(l, i) : ''}</div>`).join('')}</div>
          <form class="linea" data-foco="responder" data-f="responder"><input name="t" placeholder="Escribí un mensaje" aria-label="Mensaje"><button class="prim">Enviar</button></form>`
        : `<div class="vacio"><p>Todavía no le escribiste a ${l.nombre} por WhatsApp.</p><button class="prim" data-a="abrirPlantilla">Escribirle por WhatsApp</button></div>`}`}
      </section>
      <aside class="panel">${!l ? '' : `<h2>Confirmación</h2><div class="ficha">
        <p class="llam">Llamada con ${l.closer}<b>Hoy ${l.hora}</b></p>
        ${S.sub ? subvista() : l.res ? `<p class="hecho"><b>${RES[l.res.tipo]}${l.res.hora ? ` para ${l.res.hora}` : ''}</b>${esc(l.res.motivo)}</p>` : `
        <div class="etapas">${ETAPAS.map(([k, t]) => `<button data-a="etapa" data-val="${k}" data-etapa="${k}" class="${l.etapa === k ? 'on' : ''}">${t}</button>`).join('')}</div>
        ${[['conf', 'Notas de confirmación'], ['llam', 'Notas para la llamada']].map(([h, t]) => `<div class="hilo"><h3>${t}</h3>${l.notas[h].map((n) => `<p>${esc(n)}</p>`).join('')}
          <form class="linea" data-foco="nota-${h}" data-f="nota" data-hilo="${h}"><input name="t" placeholder="Escribí una nota" aria-label="${t}"><button>Guardar</button></form></div>`).join('')}
        <h3>¿Cambió algo con la llamada?</h3>
        <div class="cambio">${[['repro', 'Reprogramar'], ['cancelo', 'Canceló'], ['noshow', 'No show']].map(([k, t]) => `<button data-a="sub" data-val="${k}" data-sub="${k}">${t}</button>`).join('')}</div>
        ${l.dia === 'hoy' ? `<button class="prim cta" data-a="etapa" data-val="confirmado" data-etapa="confirmado" ${l.etapa === 'confirmado' ? 'disabled' : ''}>${l.etapa === 'confirmado' ? 'Confirmada' : 'Listo · 100% confirmado'}</button>` : ''}`}
      </div>`}</aside>
    </div>
    ${S.plantilla ? `<div class="modal-fondo"><div class="modal" role="dialog" aria-label="Escribirle por WhatsApp"><h2>Escribirle a ${l.nombre}</h2><p class="b vos">${esc(L.PLANTILLA(l))}</p>
      <div class="fin"><button data-a="cerrarPlantilla">Cancelar</button><button class="prim" data-a="mandarPlantilla">Mandar</button></div></div></div>` : ''}`;
  }
  const subvista = () => `<form class="sub" data-foco="sub" data-f="resultado"><h3>${SUB[S.sub]}</h3>
    ${S.sub === 'repro' ? `<div class="horas">${L.HORARIOS.map((h) => `<button type="button" data-a="hora" data-val="${h}" class="${S.hora === h ? 'on' : ''}">${h}</button>`).join('')}</div>` : ''}
    <textarea name="t" rows="3" placeholder="¿Por qué?" aria-label="Motivo">${esc(S.borrador || '')}</textarea>
    <div class="fin"><button type="button" data-a="sub" data-val="">Volver</button><button class="prim">Guardar</button></div></form>`;

  const barra = (m) => `<div class="tramos" aria-label="Misión ${m + 1} de 5">${L.MISIONES.map((_, i) => `<i class="${i < m ? 'ya' : i === m ? 'on' : ''}"></i>`).join('')}</div>`;
  function tarjetaPaso() {
    const p = L.PASOS[paso];
    if (!p) return `<div class="velo"></div><div class="tarjeta centro"><h2>Ya lo hiciste con ayuda</h2><p>Ahora hacelo solo: cuatro leads nuevos, sin indicaciones. Work revisa cómo quedó cada uno.</p><div class="fin"><button class="prim" data-ir="solo">Hacerlo solo</button></div></div>`;
    return `<div class="foco" aria-hidden="true"></div><div class="tarjeta" role="dialog" aria-label="Guía">
      ${barra(p.m)}<small class="mis">Misión ${p.m + 1} · ${L.MISIONES[p.m]}</small><h2>${p.t}</h2><p>${p.voz}</p>
      <div class="espera"><span class="punto"></span>Esperando que lo hagas</div>
      <div class="fin"><button data-ir="solo" class="tenue">Ya sé hacerlo</button></div></div>`;
  }
  function tarjetaSolo() {
    if (veredicto) {
      const mal = veredicto.filter((v) => !v.ok);
      return `<div class="velo"></div><div class="tarjeta centro ancha" role="dialog" aria-label="Resultado">
        <h2>${mal.length ? `${veredicto.length - mal.length} de ${veredicto.length} quedaron bien` : 'Aprobada'}</h2>
        <ul class="ver">${veredicto.map((v) => `<li class="${v.ok ? 'ok' : 'mal'}"><b>${v.nombre}</b><span>${v.texto}</span></li>`).join('')}</ul>
        ${mal.length ? `<p>Repetís solo ${mal.length === 1 ? 'el que falta' : 'los que faltan'}.</p>` : '<p>Desde hoy y por 14 días, Work cuenta en cuántas llamadas le escribís al lead desde acá. No tenés que hacer nada más.</p>'}
        <div class="fin">${mal.length ? `${intentos >= 2 ? '<button data-ir="inicio">Seguir después</button>' : ''}<button class="prim" data-g="repetir">Repetir</button>` : '<button class="prim" data-ir="equipo">Listo</button>'}</div></div>`;
    }
    return `<div class="tarjeta abajo"><small class="mis">Hacelo solo</small><h2>Dejá los 4 leads como corresponde</h2>
      <p>Leé cada chat y resolvelo. Uno está en «Ya pasaron».</p>
      <div class="fin"><button class="tenue" data-g="pista">Ver una pista</button><button class="prim" data-g="termine">Terminé</button></div></div>`;
  }

  const INICIO = `<section class="hoja angosta inicio"><small class="mis">Guía crítica · te quedan 2 días</small>
    <h1>Confirmá tus llamadas desde el Inbox</h1>
    <p>Vas a escribirles, confirmar y reprogramar leads de ejemplo en la pantalla real.</p>
    <ol>${L.MISIONES.map((m) => `<li>${m}</li>`).join('')}</ol>
    <div class="fin"><button data-ir="solo">Ya sé hacerlo</button><button class="prim" data-ir="ayuda">Empezar</button></div>
    <p class="pie">Si cortás, seguís en la misma misión. Con «Ya sé hacerlo» vas directo a la evaluación.</p></section>`;

  function ubicar() {
    const t = $('#capa .tarjeta'), f = $('#capa .foco'), p = L.PASOS[paso];
    if (!f || !p) return;
    const el = $(p.foco); if (!el) return;
    el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight, W = innerWidth, H = innerHeight;
    Object.assign(f.style, { left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
    let x, y = r.top;
    if (r.right + 20 + w < W) x = r.right + 20;
    else if (r.left - 20 - w > 0) x = r.left - 20 - w;
    else { x = (W - w) / 2; y = r.bottom + 16 + h < H ? r.bottom + 16 : r.top - h - 16; }
    Object.assign(t.style, { left: `${Math.max(12, Math.min(x, W - w - 12))}px`, top: `${Math.max(12, Math.min(y, H - h - 12))}px` });
  }
  function pintar() {
    document.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-current', b.dataset.v === vista ? 'page' : 'false'));
    const practica = vista === 'ayuda' || vista === 'solo';
    $('#vista').innerHTML = practica ? pantalla() : vista === 'equipo' ? EQUIPO() : vista === 'editor' ? EDITOR() : INICIO;
    $('#capa').innerHTML = vista === 'ayuda' ? tarjetaPaso() : vista === 'solo' ? tarjetaSolo() : '';
    const chat = $('.chat'); if (chat) chat.scrollTop = chat.scrollHeight;
    ubicar();
  }
  function ir(v) {
    vista = v; veredicto = null;
    if (v === 'ayuda' || v === 'solo') { S = L.estado(v); paso = 0; intentos = 0; pistas = 0; }
    pintar(); scrollTo(0, 0);
  }
  function accion(a, v) {
    const error = L.hacer(S, a, v);
    if (error) avisar(error);
    if (a !== 'hora') S.borrador = '';
    while (vista === 'ayuda' && L.PASOS[paso]?.ok(S)) paso += 1;
    // Volver o guardar otro horario no deja el paso sin salida: se reabre el formulario.
    const p = vista === 'ayuda' && L.PASOS[paso];
    if (p && p.foco.includes('"sub"') && !S.sub) {
      const l = L.elegido(S);
      avisar(l.res ? 'Ese no es el horario que pidió: mañana a las 18:00' : 'En la práctica, completalo para seguir');
      l.res = null; S.hora = null; S.sub = p.m === 3 ? 'repro' : 'noshow';
    }
    pintar();
  }
  // En «Con ayuda» solo responde lo resaltado; tocar otra cosa mueve la tarjeta, no hace nada.
  const permitido = (el) => {
    if (vista !== 'ayuda' || !L.PASOS[paso] || !el.closest('#vista')) return true;
    if (el.closest(L.PASOS[paso].foco)) return true;
    const t = $('#capa .tarjeta'); t.classList.remove('no'); void t.offsetWidth; t.classList.add('no');
    return false;
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if ('tema' in b.dataset) { const h = document.documentElement; h.dataset.modo = h.dataset.modo === 'oscuro' ? 'claro' : 'oscuro'; return; }
    if (b.dataset.v || b.dataset.ir) { ir(b.dataset.v || b.dataset.ir); return; }
    if (b.classList.contains('op')) { document.querySelectorAll('.op').forEach((o) => { o.classList.toggle('on', o === b); o.setAttribute('aria-checked', o === b); }); return; }
    if (b.dataset.g === 'termine') { veredicto = L.evaluar(S); intentos += 1; pintar(); return; }
    if (b.dataset.g === 'repetir') { L.repetir(S, veredicto.filter((v) => !v.ok).map((v) => v.id)); veredicto = null; pintar(); return; }
    if (b.dataset.g === 'pista') {
      const c = L.CRITERIOS.find((x) => x.id === S.sel) || L.CRITERIOS.find((x) => x.falta(S.leads.find((l) => l.id === x.id)));
      pistas += 1; avisar(c ? `${S.leads.find((l) => l.id === c.id).nombre}: ${c.pista}` : 'Está todo resuelto: tocá Terminé'); return;
    }
    if (!permitido(b)) { e.preventDefault(); return; }
    if (b.dataset.a) { S.borrador = $('.sub textarea')?.value || ''; accion(b.dataset.a, b.dataset.val); }
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target, t = f.elements.t.value;
    if (!permitido(f)) return;
    if (f.dataset.f === 'resultado') S.borrador = t;
    const borrador = t;
    accion(f.dataset.f, f.dataset.f === 'nota' ? { hilo: f.dataset.hilo, t } : t);
    if (S.sub && f.dataset.f === 'resultado') { S.borrador = borrador; pintar(); }
  });
  addEventListener('resize', ubicar);
  addEventListener('scroll', ubicar, true);
  pintar();
})();
