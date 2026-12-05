// Mockup de Learnito 1.1: el motor de Work responde sin IA lo que el sistema ya sabe (⚡), sube a la IA
// solo lo que la necesita (✦) y toma la iniciativa con los momentos del día (sección Hoy).
const $ = (s) => document.querySelector(s);
const st = { persona: 'paula', momento: 'inicio' };
const ORDEN = ['inicio', 'mitad', 'cierre'];
const ROTULO = { inicio: 'Al empezar', mitad: 'Pasado el 70 %', cierre: 'Al cerrar' };

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const p = () => PERSONAS[st.persona];
const caps = () => CAPS[st.persona];

function tagMotor() { return '<span class="tag motor">⚡ Al instante · sin IA</span>'; }
function tagIa(costo) { return `<span class="tag ia">✦ Con IA · ${costo}</span><span class="tag ej">dato de ejemplo</span>`; }

function fila(f) {
  const accs = (f.acc || []).map((a) => `<button class="btn" data-acc="${esc(a)}">${esc(a)}</button>`).join('');
  return `<div class="fila ${f.tono || ''}"><span class="h">${esc(f.hora)}</span>
    <span class="q"><b>${esc(f.t)}${f.fase ? `<span class="fase">${esc(f.fase)}</span>` : ''}</b><small>${esc(f.d)}</small></span>
    <span class="accs">${accs}</span></div>`;
}

function tarjeta(t) {
  if (!t) return '';
  if (t.tipo === 'lista') return `<div class="tarjeta">${t.filas.map(fila).join('')}${t.pie ? `<div class="pie">${esc(t.pie)}</div>` : ''}</div>`;
  if (t.tipo === 'numero') return `<div class="tarjeta"><div class="num"><b>${esc(t.valor)}</b><span>${esc(t.label)} · ${esc(t.comp)}</span></div></div>`;
  if (t.tipo === 'accion') {
    const dl = t.campos.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
    return `<div class="tarjeta accion"><h5>${esc(t.titulo)}</h5><dl>${dl}</dl>
      <div class="accs"><button class="btn prim" data-confirmar>Confirmar</button><button class="btn">Editar</button><button class="btn">Descartar</button></div></div>`;
  }
  if (t.tipo === 'opciones') {
    return `<div class="tarjeta">${t.filas.map((f) => `<div class="op" data-op><b>${esc(f.t)}</b><small>${esc(f.d)}</small></div>`).join('')}
      <div class="pie">${esc(t.pie)}</div></div>`;
  }
  return '';
}

function agregar(html) {
  const box = $('#mensajes');
  box.insertAdjacentHTML('beforeend', html);
  box.scrollTop = box.scrollHeight;
  return box.lastElementChild;
}

function responder(clave) {
  const r = caps()[clave];
  if (!r) return agregar(`<div class="lito-m"><div class="lito-m__cab"><b>Eso todavía no lo sé hacer.</b></div></div>`);
  if (r.opciones) {
    const chips = r.opciones.map((o) => `<button class="chip" data-chip="${esc(o)}">${esc(o)}</button>`).join('');
    return agregar(`<div class="lito-m"><div class="lito-m__cab"><b>${esc(r.titular)}</b>${tagMotor()}</div><div class="chips">${chips}</div></div>`);
  }
  if (!r.ia) return agregar(`<div class="lito-m"><div class="lito-m__cab"><b>${esc(r.titular)}</b>${tagMotor()}</div>${tarjeta(r.tarjeta)}</div>`);
  const el = agregar('<div class="lito-m"><span class="pensando">Pensando con IA…</span></div>');
  setTimeout(() => {
    const texto = r.texto ? `<div class="texto">${r.texto.map((t) => `<p>${esc(t)}</p>`).join('')}</div>` : '';
    el.innerHTML = `<div class="lito-m__cab"><b>${esc(r.titular)}</b>${tagIa(r.ia)}</div>${texto}${tarjeta(r.tarjeta)}`;
    $('#mensajes').scrollTop = 1e9;
  }, 1300);
}

// El motor: botón, «/» o frases conocidas. Lo que no reconoce no se adivina: ofrece las más cercanas.
function reconocer(texto) {
  if (RUTA[texto]) return RUTA[texto];
  const t = texto.toLowerCase();
  if (/por ?qu[eé]|analiz|compar|conviene/.test(t)) return 'ia';
  if (/agenda/.test(t) && !/agend[aá]le/.test(t)) return 'agendas';
  if (/seguim/.test(t)) return 'seguimientos';
  if (/deb|cuota/.test(t)) return st.persona === 'marlon' ? 'deben' : 'cercanas';
  if (/respond|contest/.test(t)) return st.persona === 'paula' ? 'sin_responder' : 'cercanas';
  return 'cercanas';
}

function preguntar(texto) {
  if (!texto.trim()) return;
  agregar(`<div class="yo">${esc(texto)}</div>`);
  if (texto.trim() === '/') return menuBarra();
  if (/con IA/.test(texto)) return responder('ia');
  const mapa = { 'Conversaciones sin responder': 'sin_responder', 'Seguimientos que tocan': 'seguimientos',
    'Cuotas que vencen esta semana': 'deben', '¿Quién me debe?': 'deben' };
  setTimeout(() => responder(mapa[texto] || reconocer(texto)), 150);
}

function menuBarra() {
  const lista = st.persona === 'paula'
    ? ['Mis agendas', 'Seguimientos que tocan', 'Sin responder', 'Mi día', 'Agendar a @…', 'Programar seguimiento', 'Mover de fase', 'Sumar una victoria', 'Nota en @…']
    : ['Mis agendas de hoy', 'Quién me debe', 'Cuotas que vencen', 'Ficha de @…', 'Reportar una agenda', 'Reagendar', 'Comentario', 'Aviso a alguien'];
  agregar(`<div class="lito-m"><div class="lito-m__cab"><b>Lo que sé hacer sin IA</b>${tagMotor()}</div>
    <div class="chips">${lista.map((l) => `<button class="chip">${esc(l)}</button>`).join('')}</div></div>`);
}

function momentoHtml(clave, activo) {
  const m = p().hoy[clave];
  const items = (m.items || []).map((i) => `<li data-cap="${i.cap}"><em>${i.n}</em>${esc(i.t)}</li>`).join('');
  const ia = m.ia ? `<button class="btn prim" data-cap="${m.cap}">Ver sugerencias ✦</button>` : '';
  const pie = activo ? '<div class="momento__pie"><button>Posponer 1 h</button><button>No mostrar este aviso</button></div>' : '';
  return `<div class="momento ${activo ? '' : 'visto'}"><div class="momento__cab"><span>${ROTULO[clave]}</span><span>${m.hora}</span></div>
    <b>${esc(m.titulo)}</b>${items ? `<ul>${items}</ul>` : ''}${ia}${pie}</div>`;
}

function pintar() {
  const per = p();
  const hasta = ORDEN.indexOf(st.momento);
  $('#hoy').innerHTML = ORDEN.slice(0, hasta + 1).reverse().map((k) => momentoHtml(k, k === st.momento)).join('');
  $('#quien').textContent = `${per.nombre} · ${per.rol} · su hora (${per.zona})`;
  $('#globo').hidden = false;
  $('#sugs').innerHTML = per.sugerencias.map((s) => {
    const ia = RUTA[s] === 'ia';
    return `<button class="chip" data-sug="${esc(s)}"><i>${ia ? '✦' : '⚡'}</i>${esc(s)}</button>`;
  }).join('');
  $('#mensajes').innerHTML = '';
  agregar(`<div class="lito-m"><div class="lito-m__cab"><b>Hola ${per.nombre} 👋</b>${tagMotor()}</div>
    <div class="texto"><p>Te dejé arriba a la izquierda lo de hoy. Preguntame lo que sea: lo que ya sabe Work te lo respondo al instante, y si hace falta pensar, uso la IA.</p></div></div>`);
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button, li[data-cap], .op');
  if (!b) return;
  if (b.dataset.persona) {
    st.persona = b.dataset.persona;
    document.querySelectorAll('[data-persona]').forEach((x) => x.classList.toggle('on', x === b));
    return pintar();
  }
  if (b.dataset.momento) {
    st.momento = b.dataset.momento;
    document.querySelectorAll('[data-momento]').forEach((x) => x.classList.toggle('on', x === b));
    return pintar();
  }
  if (b.dataset.tema) {
    document.documentElement.dataset.temaModo = b.dataset.tema;
    document.querySelectorAll('[data-tema]').forEach((x) => x.classList.toggle('on', x === b));
    return;
  }
  if (b.dataset.cap) {
    $('#globo').hidden = true;
    b.closest('.momento')?.classList.add('visto');
    agregar(`<div class="yo">${esc(b.textContent.replace('✦', '').trim())}</div>`);
    return setTimeout(() => responder(b.dataset.cap), 150);
  }
  if (b.dataset.sug) return preguntar(b.dataset.sug);
  if (b.dataset.chip) return preguntar(b.dataset.chip);
  if ('confirmar' in b.dataset) { b.textContent = '✓ Hecho'; b.className = 'btn hecho'; return; }
  if ('op' in b.dataset) {
    b.parentElement.querySelectorAll('.op').forEach((o) => o.classList.toggle('sel', o === b));
    const pie = b.parentElement.querySelector('.pie');
    pie.innerHTML = '<div class="caja"><input placeholder="¿Por qué fue una victoria? (una línea)"><button class="enviar" data-confirmar>Sumar al reporte</button></div>';
    return;
  }
  if (b.dataset.acc === 'Mandar') { b.textContent = '✓ Enviado'; b.className = 'btn hecho'; return; }
  if (b.id === 'enviar') { preguntar($('#entrada').value); $('#entrada').value = ''; }
  if (b.id === 'nueva') pintar();
});
$('#entrada').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { preguntar(e.target.value); e.target.value = ''; }
});
pintar();
