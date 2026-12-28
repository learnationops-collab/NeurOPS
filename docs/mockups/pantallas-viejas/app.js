const $ = (s) => document.querySelector(s);
const m = (v) => (v == null ? '—' : '$' + Math.round(v).toLocaleString('es-AR'));
const n = (v) => v.toLocaleString('es-AR');
const x = (v) => (v == null ? '—' : v.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'x');
const pct = (v) => v.toLocaleString('es-AR', { maximumFractionDigits: 1 }) + '%';
const ico = { der: '<path d="m9 6 6 6-6 6"/>', filtro: '<path d="M3 5h18M6 12h12M10 19h4"/>' };
const svg = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ico[k]}</svg>`;
const raya = (tip) => (tip ? `<button class="cifra mut" data-tip="${tip}">—</button>` : '<span class="mut">—</span>');
const cifra = (v, tip = 'Abre la lista de lo que suma') => `<button class="cifra num" data-tip="${tip}">${v}</button>`;
const seg = (accion, actual, ops, rotulo) => `<span class="seg" role="group" aria-label="${rotulo}">${ops.map(([k, t, c]) => `<button data-${accion}="${k}" aria-pressed="${k === actual}">${t}${c != null ? `<i>${c}</i>` : ''}</button>`).join('')}</span>`;
const cab = (titulo, der) => `<header class="cab"><h1>${titulo}</h1><span class="sp"></span>${der}</header>`;
const filtro = (t) => `<button class="btn" data-ya>${svg('filtro')}Filtro · ${t}</button>`;

const S = { pantalla: 'resumen', vista: 'programas', hist: 'equipo', rol: 'todos', abierto: 1, borrar: null, chip: 'nuevos', tipo: 'todos', caso: 1, pista: 0 };
let reportes = [...REPORTES], casos = [...CASOS], anuncio = 10;

const FALTA = 'Ninguna campaña con gasto en diciembre está etiquetada con este programa.';
const filaPrograma = (f, total) => `<tr class="${total ? 'total' : ''}"><td>${f.n}</td><td>${cifra(f.ventas)}</td><td>${cifra(m(f.nc))}</td><td>${cifra(m(f.ct))}</td>
  <td>${f.ticket ? cifra(m(f.ticket), 'Lo cobrado por cada venta nueva') : raya()}</td><td>${f.ltv ? cifra(m(f.ltv), f.ltvTip) : raya()}</td><td>${f.pct ? cifra(pct(f.pct), f.pctTip) : raya()}</td>
  ${total || f.n.startsWith('Otros') ? `<td>${raya()}</td>`.repeat(2) : `<td>${raya(FALTA)}</td>`.repeat(2)}</tr>`;
const filaSegmento = (f, total) => `<tr class="${total ? 'total' : ''}"><td>${total ? '' : `<i class="punto" style="--c:var(${f.c})"></i>`}${f.n}</td><td>${cifra(f.agendas)}${f.pct ? `<small>${pct(f.pct)}</small>` : ''}</td>
  <td>${cifra(m(f.gasto), total ? 'Todo el gasto de Setting' : `${f.agendas} de 104 agendas × $3.429 de gasto`)}</td><td>${cifra(n(f.leads))}</td><td>${cifra(f.ventas)}</td><td>${cifra(m(f.nc))}</td>
  <td>${f.cac ? cifra(m(f.cac), `${m(f.gasto)} ÷ ${f.comp} compradores`) : raya('Sin compradores en el período')}</td><td>${cifra(x(f.roas), `${m(f.nc)} New Cash ÷ ${m(f.gasto)}`)}</td></tr>`;

const PANTALLAS = {
  resumen: {
    tab: 'Programas y segmentos',
    nota: '<strong>Marketing › Resumen.</strong> Hoy está en /admin/todos. Pasa a ser una segunda vista, al lado de Resultados. Reemplaza también a «Dirección», que repetía lo de Resultados y Setting.',
    dock: ['Resumen', 'Setting', 'Workshop', 'Stories', 'Otras'], on: 0,
    html: () => cab('Resumen', `<span class="nuevo" data-nuevo="Vista nueva">${seg('vista', S.vista, [['resultados', 'Resultados'], ['programas', 'Programas y segmentos']], 'Vista de Resumen')}</span>${filtro('Diciembre')}`) + (S.vista === 'resultados'
      ? `<div class="dos">${FUENTES.map((f) => `<section class="panel"><div class="pcab"><h2>${f.n}</h2><span class="mut">Igual que hoy</span></div><div class="kpis">${[['Gasto', m(f.gasto)], ['Agendas', f.agendas], ['Ventas', f.ventas], ['ROAS', x(f.roas)]].map(([a, b]) => `<div><span class="mut">${a}</span><br><b class="num">${b}</b></div>`).join('')}</div></section>`).join('')}</div>`
      : `<section class="panel nuevo" data-nuevo="Viene de /admin/todos"><div class="pcab"><h2>Por programa</h2></div>
          <div class="aviso"><span>14 campañas con gasto (${m(4590)}) no dicen de qué programa son. Hasta etiquetarlas, el CAC y el ROAS quedan vacíos.</span><button class="btn" data-toast="Abre la herramienta Etiquetar campañas, la misma de hoy">Etiquetar campañas</button></div>
          <div class="tabla"><table><thead><tr>${['Programa', 'Ventas', 'New Cash', 'Cash total', 'Ticket', 'LTV', '% cobrado', 'CAC', 'ROAS'].map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${PROGRAMAS.map((f) => filaPrograma(f)).join('')}${filaPrograma(PROGRAMAS_TOTAL, true)}</tbody></table></div></section>
         <section class="panel nuevo" data-nuevo="Viene de /admin/todos"><div class="pcab"><h2>Por segmento, en Setting</h2><span class="mut">El gasto es estimado: se reparte según las agendas de cada segmento</span></div>
          <div class="tabla"><table><thead><tr>${['Segmento', 'Agendas', 'Gasto estimado', 'Leads', 'Ventas', 'New Cash', 'CAC', 'ROAS'].map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${SEGMENTOS.map((f) => filaSegmento(f)).join('')}${filaSegmento(SEGMENTOS_TOTAL, true)}</tbody></table></div></section>`),
  },
  setting: {
    tab: 'Demora a la agenda',
    nota: '<strong>Marketing › Setting › Dashboard.</strong> Hoy está en /admin/marketing. Se suma debajo del embudo; el resto de la pantalla queda igual.',
    dock: ['Resumen', 'Setting', 'Workshop', 'Stories', 'Otras'], on: 1,
    html: () => cab('Setting', `${seg('ya', 'd', [['d', 'Dashboard'], ['a', 'Analysis'], ['c', 'Change'], ['l', 'Leads']], 'Vista de Setting')}${filtro('Diciembre')}`)
      + `<div class="kpis">${[['Gasto', m(3429)], ['Leads', n(3649)], ['Agendas', 104], ['Ventas', 15]].map(([a, b]) => `<div class="kpi"><span>${a}</span><b class="num">${b}</b></div>`).join('')}</div>
      <section class="panel"><div class="pcab"><h2>Embudo</h2><span class="mut">Igual que hoy</span></div><div class="barras">${[['Leads', 3649], ['Agendas', 104], ['Se presentaron', 65], ['Ventas', 15]].map(([t, v]) => `<div class="barra f"><span>${t}</span><i style="width:${Math.sqrt(v / 3649) * 100}%"></i><b class="num">${n(v)}</b></div>`).join('')}</div></section>
      <section class="panel nuevo" data-nuevo="Viene de /admin/marketing"><div class="pcab"><h2>Del lead a la agenda</h2><span class="mut">${DEMORA.conDato} de ${DEMORA.agendas} agendas tienen registrado cuándo escribieron</span></div>
      <div class="demora"><div class="g"><div><span class="mut">La mitad agenda antes de</span><b class="num">${DEMORA.mediana}</b></div><div><span class="mut">Agendan dentro de 7 días</span><b class="num">${pct(DEMORA.ventana * 100 / DEMORA.conDato)}</b><span class="mut">${DEMORA.ventana} de ${DEMORA.conDato}</span></div></div>
      <div class="barras">${DEMORA.tramos.map(([t, v], i) => `<div class="barra${i > 2 ? ' f' : ''}"><span>${t}</span><i style="width:${v / 29 * 100}%"></i><b class="num">${v} <span class="mut">· ${Math.round(v * 100 / DEMORA.conDato)}%</span></b></div>`).join('')}</div></div></section>`,
  },
  reportes: {
    tab: 'Reportes del equipo',
    nota: '<strong>Dashboard comercial › Reportar › Historial.</strong> Hoy está en /admin/ventas. «Mis reportes» es el historial que ya existe; «Equipo» suma los de closers y setters (81 de setters en diciembre). Se abre un reporte y ahí están las acciones. Los de closers los corrige cada closer, como hoy.',
    dock: ['Analizar', 'Revisar', 'Reportar'], on: 2,
    html: () => {
      const lista = reportes.filter((r) => S.rol === 'todos' || r.rol === S.rol);
      const dias = [...new Set(lista.map((r) => r.dia))];
      return cab('Reportar', seg('ya', 'h', [['r', 'Reporte del día'], ['h', 'Historial']], 'Vista de Reportar'))
        + `<div class="fila"><span class="nuevo" data-nuevo="Nuevo">${seg('hist', S.hist, [['mios', 'Mis reportes'], ['equipo', 'Equipo']], 'De quién')}</span><span class="sp"></span>${S.hist === 'equipo' ? seg('rol', S.rol, [['todos', 'Todos'], ['closer', 'Closers'], ['setter', 'Setters']], 'Rol') + filtro('Diciembre') : ''}</div>`
        + (S.hist === 'mios' ? '<section class="panel vacio">Tu historial, igual que hoy.</section>'
          : `<section class="panel nuevo" data-nuevo="Viene de /admin/ventas">${dias.map((d) => `<h2 class="dia">${d}</h2>${lista.filter((r) => r.dia === d).map(reporte).join('')}`).join('') || '<p class="vacio">No hay reportes con este filtro.</p>'}</section>`);
    },
  },
  clientes: {
    tab: 'Clientes nuevos',
    nota: '<strong>Operaciones › Registros › Clientes.</strong> Hoy está en /admin/ventas. Es un filtro más de la tabla que ya existe. Las seis columnas de tipo de pago se juntan en el detalle de «Pagado» (pasá el mouse). «Follow Up» no se muda: nadie lo cambió nunca.',
    dock: ['Equipo', 'Soporte', 'Datos', 'Registros', 'Formularios', 'Reuniones', 'Marketing'], on: 3,
    html: () => {
      const nuevos = S.chip === 'nuevos';
      const lista = CLIENTES.filter((c) => (nuevos ? c.nuevo : S.chip === 'deuda' ? c.acordado > c.pagado : S.chip === 'vencida' ? c.vencida : true));
      return cab('Registros', seg('ya', 'c', [['a', 'Agendas'], ['v', 'Ventas'], ['c', 'Clientes']], 'Tabla'))
        + `<div class="fila"><span class="nuevo" data-nuevo="Filtro nuevo">${seg('chip', S.chip, [['vigentes', 'Vigentes'], ['nuevos', 'Nuevos', 35], ['deuda', 'Con deuda'], ['vencida', 'Cuota vencida']], 'Filtro rápido')}</span><span class="sp"></span>${nuevos ? `<button class="btn" data-ya data-tip="El período aparece solo en «Nuevos»: el resto es la cartera de hoy">Primer pago en diciembre</button>` : ''}</div>`
        + (nuevos ? `<div class="kpis">${[['Clientes nuevos', 35, '29 son de Residency Roadmap'], ['Pagado', m(19339), ''], ['Acordado', m(44250), ''], ['Deben', m(25505), 'Suma de los que tienen saldo']].map(([a, b, c]) => `<div class="kpi"><span>${a}</span><b class="num">${b}</b><span>${c}</span></div>`).join('')}</div>` : '')
        + `<section class="panel"><div class="tabla"><table><thead><tr><th>Cliente</th><th class="izq">Programa</th><th class="izq">Closer</th>${nuevos ? '<th>Primer pago</th>' : ''}<th>Pagado</th>${nuevos ? '<th>Acordado</th>' : ''}<th>Debe</th><th>Próxima cuota</th></tr></thead><tbody>${lista.map((c) => `<tr><td><b>${c.n}</b></td><td class="izq">${c.prog}</td><td class="izq">${c.closer}</td>${nuevos ? `<td class="num">${c.dia}</td>` : ''}<td>${cifra(m(c.pagado), c.tip)}</td>${nuevos ? `<td class="num">${m(c.acordado)}</td>` : ''}<td class="num">${c.acordado > c.pagado ? m(c.acordado - c.pagado) : '<span class="chip ok">Al día</span>'}</td><td>${c.cuota ? `${c.cuota}${c.vencida ? ' <span class="chip mal">Vencida</span>' : ''}` : raya()}</td></tr>`).join('')}</tbody></table></div><p class="mut" style="margin-top:12px;font-size:12.5px">Mockup: ${lista.length} filas de ejemplo.</p></section>`;
    },
  },
  conflictos: {
    tab: 'Leads sin anuncio',
    nota: '<strong>Conflictos.</strong> Hoy están en /unattributed-leads, sin entrada en el dock del setter. En diciembre son solo 10 (5 ventas y 5 agendas). Cada persona ve los suyos y el número en su dock. Probá asignar uno.',
    dock: ['Agendas', 'Cartera', 'Diario', 'Mis datos', 'Conflictos'], on: 4,
    html: () => {
      const lista = casos.filter((c) => S.tipo === 'todos' || c.tipo === S.tipo);
      const c = lista.find((k) => k.id === S.caso) || lista[0];
      return cab('Conflictos', seg('ya', 'a', [['a', 'Abiertos'], ['c', 'Cerrados']], 'Estado'))
        + `<div class="fila"><span class="nuevo" data-nuevo="Nuevo">${seg('tipo', S.tipo, [['todos', 'Todos', 6 + anuncio], ['anuncio', 'Sin anuncio', anuncio], ['pago', 'Pagos', 6]], 'Tipo de caso')}</span></div>
        <div class="confl"><section class="panel">${lista.map((k) => `<button class="caso" data-caso="${k.id}" aria-pressed="${c && c.id === k.id}"><span><span class="chip ${k.tipo === 'anuncio' ? 'inf' : 'av'}">${k.tipo === 'anuncio' ? 'Sin anuncio' : 'Pago'}</span></span><span><b>${k.p}</b><small>${k.que} · ${k.de}</small></span><b class="num">${k.monto ? m(k.monto) : ''}</b></button>`).join('') || '<p class="vacio">Nada que revisar.</p>'}</section>${c ? detalle(c) : ''}</div>`;
    },
  },
};

function reporte(r) {
  const ini = r.p.split(' ').map((t) => t[0]).join('');
  if (r.falta) return `<div class="rep"><button data-toast="Le llega el recordatorio, como hoy"><span class="ava">${ini}</span><span><b>${r.p}</b><small>Closer</small></span><span class="res">No mandó su reporte</span><span class="chip mal">Falta</span><span></span></button></div>`;
  const ab = S.abierto === r.id;
  return `<div class="rep"><button data-abrir="${r.id}" aria-expanded="${ab}"><span class="ava">${ini}</span><span><b>${r.p}</b><small>${r.rol === 'closer' ? 'Closer' : 'Setter'}</small></span><span class="res num">${r.res.map(([t, v]) => `<b>${v}</b> ${t}`).join(' · ')}</span>${r.tarde ? `<span class="chip av">${r.tarde}</span>` : '<span></span>'}${svg('der')}</button>
  ${ab ? `<div class="cuerpo"><dl>${r.det.map(([t, v]) => `<div><dt>${t}</dt><dd class="num">${v}</dd></div>`).join('')}</dl>${r.txt ? `<p>${r.txt}</p>` : ''}
    ${S.borrar === r.id ? `<div class="pregunta"><p>¿Eliminar el reporte de ${r.p}? No se puede deshacer.</p><div class="fila" style="margin-top:10px"><button class="btn" data-no>Cancelar</button><button class="btn mal2" data-si="${r.id}">Eliminar</button></div></div>`
    : `<div class="fila"><button class="btn" data-toast="Abre la tarjeta tal como salió en Discord">Ver tarjeta</button>${r.rol === 'setter' ? '<button class="btn" data-toast="Abre el mismo formulario de hoy">Corregir</button>' : ''}<button class="btn" data-toast="Reporte reenviado a Discord">Reenviar a Discord</button><span class="sp"></span><button class="btn mal" data-borrar="${r.id}">Eliminar</button></div>`}</div>` : ''}</div>`;
}
function detalle(c) {
  const base = `<span class="chip ${c.tipo === 'anuncio' ? 'inf' : 'av'}" style="justify-self:start">${c.que}</span><div><h2>${c.p}</h2><p class="mut">${c.de}${c.monto ? ' · ' + m(c.monto) : ''}</p></div><button class="btn" style="justify-self:start" data-ya>Ver ficha</button>`;
  if (c.tipo === 'pago') return `<aside class="panel lado">${base}<p class="mut">Historia y cierre del caso, igual que hoy.</p></aside>`;
  return `<aside class="panel lado nuevo" data-nuevo="Viene de /unattributed-leads">${base}
    <div class="pista"><b>¿De qué anuncio vino?</b>${c.pistas.map(([k, t], i) => `<button class="op" data-pista="${i}" aria-pressed="${S.pista === i}"><span><b>${k}</b><small>${t}</small></span></button>`).join('') || '<p class="mut">No hay ninguna palabra clave en su conversación.</p>'}
    <select class="campo" id="otro" aria-label="Elegir otro anuncio"><option value="">Elegir otro anuncio</option><option>MATCH</option><option>ROADMAP</option><option>RESIDENCIA</option></select></div>
    <div class="fila"><button class="btn p" data-asignar="${c.id}" ${c.pistas.length ? '' : 'disabled'}>Asignar anuncio</button><button class="btn" data-sinanuncio="${c.id}">No vino de un anuncio</button></div></aside>`;
}

let reloj;
function toast(t) { $('#toast').textContent = t; $('#toast').hidden = false; clearTimeout(reloj); reloj = setTimeout(() => { $('#toast').hidden = true; }, 2600); }
function pintar() {
  const p = PANTALLAS[S.pantalla];
  $('#pestanas').innerHTML = Object.entries(PANTALLAS).map(([k, v]) => `<button data-pantalla="${k}" aria-pressed="${k === S.pantalla}">${v.tab}</button>`).join('');
  $('#nota').innerHTML = p.nota;
  $('#app').innerHTML = p.html();
  $('#dock').innerHTML = p.dock.map((d, i) => `<span class="${i === p.on ? 'on' : ''}">${d}${d === 'Conflictos' ? `<i>${6 + anuncio}</i>` : ''}</span>`).join('');
  $('#tip').hidden = true;
}
const cerrar = (id, texto) => { casos = casos.filter((c) => c.id !== id); anuncio -= 1; S.caso = null; S.pista = 0; pintar(); toast(texto); };

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (b.id === 'marcar') { b.setAttribute('aria-pressed', document.body.classList.toggle('marcar')); return; }
  if (b.id === 'modo') { const h = document.documentElement, o = h.dataset.temaModo === 'claro'; h.dataset.temaModo = o ? 'oscuro' : 'claro'; b.textContent = o ? 'Ver en claro' : 'Ver en oscuro'; return; }
  if (d.toast) return toast(d.toast);
  if (d.asignar) return cerrar(+d.asignar, 'Anuncio asignado. El caso se cerró.');
  if (d.sinanuncio) return cerrar(+d.sinanuncio, 'Marcado como sin anuncio. El caso se cerró.');
  if (d.si) { reportes = reportes.filter((r) => r.id !== +d.si); S.borrar = null; pintar(); return toast('Reporte eliminado'); }
  if ('no' in d) { S.borrar = null; return pintar(); }
  if (d.pantalla) { S.pantalla = d.pantalla; window.scrollTo(0, 0); } else if (d.vista) S.vista = d.vista; else if (d.hist) S.hist = d.hist; else if (d.rol) S.rol = d.rol; else if (d.chip) S.chip = d.chip;
  else if (d.tipo) S.tipo = d.tipo; else if (d.caso) { S.caso = +d.caso; S.pista = 0; } else if (d.pista) S.pista = +d.pista;
  else if (d.abrir) { S.abierto = S.abierto === +d.abrir ? null : +d.abrir; S.borrar = null; } else if (d.borrar) S.borrar = +d.borrar;
  else if (d.tip || 'ya' in d) return toast('Eso ya existe y queda igual'); else return;
  pintar();
});
document.addEventListener('change', (e) => {
  if (e.target.id !== 'otro') return;
  const a = $('[data-asignar]'), c = casos.find((k) => k.id === +a.dataset.asignar);
  a.disabled = !e.target.value && !c.pistas.length;
  document.querySelectorAll('.op').forEach((o, i) => o.setAttribute('aria-pressed', !e.target.value && i === S.pista));
});
const verTip = (e) => {
  const t = e.target.closest?.('[data-tip]'), c = $('#tip');
  if (!t) { c.hidden = true; return; }
  c.textContent = t.dataset.tip; c.hidden = false;
  const r = t.getBoundingClientRect(), q = c.getBoundingClientRect();
  c.style.left = Math.max(8, Math.min(innerWidth - q.width - 8, r.left + r.width / 2 - q.width / 2)) + 'px';
  c.style.top = (r.top - q.height - 8 < 50 ? r.bottom + 8 : r.top - q.height - 8) + 'px';
};
document.addEventListener('mouseover', verTip); document.addEventListener('focusin', verTip);
pintar();
