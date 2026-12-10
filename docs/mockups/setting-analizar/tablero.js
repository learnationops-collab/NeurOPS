// Mockup · Setting › Analizar: tiles, embudo, verificación, palabras clave, por qué, países y segmentos. Datos en datos.js.
const $ = (s) => document.querySelector(s);
const fm = (n) => n.toLocaleString('es-AR');
const usd = (n) => (n == null || !isFinite(n) ? '—' : `US$ ${n.toLocaleString('es-AR', { minimumFractionDigits: n < 100 ? 2 : 0, maximumFractionDigits: n < 100 ? 2 : 0 })}`);
const pct = (a, b) => (b ? Math.round((100 * a) / b) : null);
const pct1 = (a, b) => (b ? ((100 * a) / b).toLocaleString('es-AR', { maximumFractionDigits: 1 }) : '—');
// Coincide hasta 5% de diferencia; hasta 15% hay que revisarla; más, no coincide.
const veredicto = (a, b) => { const d = Math.abs(a - b) / (b || 1); return d <= 0.05 ? 'ok' : d <= 0.15 ? 'rev' : 'mal'; };
const SELLO = { ok: ['✓', 'Coincide'], rev: ['!', 'Revisar'], mal: ['!', 'No coincide'] };

const IC = {
  msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  user: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 11l2 2 4-4"/>',
  x: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5a3 3 0 0 0-3-1.5c-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2a3 3 0 0 1-3-1.5M12 6v12"/>',
  cal: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8a8 8 0 0 0 16 0v-3a2 2 0 0 0-4 0"/>',
};
const ico = (n) => `<svg class="i" viewBox="0 0 24 24">${IC[n]}</svg>`;

// La franja de fichas: [{rot, ico, valor, pct, color, lista, titulo}]
function fichas(items, panel) {
  return `<span class="mg-tira${panel ? ' mg-tira--panel' : ''}" style="--n:${items.length}">${items.map((f, i) => {
    const tag = f.abre ? 'button' : 'span';
    const p = f.pct == null ? 100 : Math.max(0, Math.min(100, f.pct));
    return `<${tag} class="mg-celda" style="--c:${f.color || 'var(--info)'};--i:${i}" title="${f.titulo || f.rot}" ${f.abre ? `data-abre="${f.abre}"` : ''}>
      <span class="mg-ico"><svg class="mg-anillo" viewBox="0 0 36 36"><circle class="pista" cx="18" cy="18" r="15.5"/>
        <circle class="arco${f.pct == null ? ' entero' : ''}" cx="18" cy="18" r="15.5" pathLength="100" style="--p:${p}"/></svg>${ico(f.ico)}</span>
      <span class="mg-txt"><span class="mg-rot">${f.rot}</span><b>${f.valor}</b></span></${tag}>`;
  }).join('')}</span>`;
}
const sello = (v, abre, titulo) => `<button class="sello ${v}" data-abre="${abre}" title="${titulo}">${SELLO[v][0]} ${SELLO[v][1]}</button>`;
const cel = (abre, txt) => `<button class="cel" data-abre="${abre}">${txt}</button>`;

// --- Tiles -----------------------------------------------------------------------------------------------------------
function tiles() {
  const { meta, work, setting: s, setters } = D;
  const pctMk = (100 * s.cualificados) / s.entrantes, pctSt = (100 * setters.cualificados) / setters.entrantes;
  const tile = (rot, ayuda, valor, abre, extra, sub) => `<section class="kpi caja"><span class="humo"><i></i><i></i><i></i></span>
    <div class="kpi-cab"><p class="t-eyebrow">${rot}</p><span class="ayuda" title="${ayuda}">?</span>${extra}</div>
    <div class="kpi-cifra"><button class="kpi-n" data-abre="${abre}">${valor}</button></div>${sub}</section>`;
  $('#kpis').innerHTML = [
    tile('Conversaciones', 'Las que cuenta Meta en el Administrador de anuncios. El sello compara con las que llegaron a Work, con la misma regla de 7 días.', fm(meta.conversaciones), 'lista:conversaciones',
      sello(veredicto(work.conversaciones, meta.conversaciones), 'cuadre:conversaciones', `Work: ${fm(work.conversaciones)}`),
      fichas([{ rot: 'En Work', ico: 'msg', valor: fm(work.conversaciones), pct: pct(work.conversaciones, meta.conversaciones), color: 'var(--success)', abre: 'cuadre:conversaciones' },
        { rot: 'Sin flujo', ico: 'x', valor: fm(work.sinFlujo), pct: pct(work.sinFlujo, work.conversaciones), color: 'var(--warning)', abre: 'lista:sinflujo' }])),
    tile('Cualificados', 'Sobre los entrantes por palabra clave de anuncio, con la regla de Marketing. El sello compara con el reporte de los setters (canal anuncios).', `${pct1(s.cualificados, s.entrantes)}%`, 'lista:cualificados',
      sello(veredicto(pctSt, pctMk), 'cuadre:cualificacion', `Setters: ${pct1(setters.cualificados, setters.entrantes)}%`),
      fichas([{ rot: 'Personas', ico: 'user', valor: fm(s.cualificados), pct: pctMk, color: 'var(--success)', abre: 'lista:cualificados' },
        { rot: 'Setters', ico: 'team', valor: `${pct1(setters.cualificados, setters.entrantes)}%`, pct: pctSt, color: 'var(--info)', abre: 'cuadre:cualificacion' }])),
    tile('Costo por cualificado', 'Gasto de los anuncios de Setting dividido los cualificados. El sello compara el gasto con el de Meta.', usd(s.gasto / s.cualificados), 'lista:gasto',
      sello(veredicto(s.gasto, meta.gasto), 'cuadre:gasto', `Meta: ${usd(meta.gasto)}`),
      fichas([{ rot: 'Gasto', ico: 'coin', valor: usd(s.gasto), color: 'var(--brand)', abre: 'cuadre:gasto' },
        { rot: 'Por entrante', ico: 'msg', valor: usd(s.gasto / s.entrantes), color: 'var(--idle)' }])),
    tile('Costo por venta', 'Gasto dividido las ventas de personas que entraron por Setting en el período.', usd(s.gasto / s.ventas), 'lista:ventas', '',
      fichas([{ rot: 'Agendas', ico: 'cal', valor: `${s.agendas} · ${usd(s.gasto / s.agendas)}`, pct: pct(s.agendas, s.cualificados), color: 'var(--info)', abre: 'lista:agendas' },
        { rot: 'New cash', ico: 'trend', valor: usd(s.newCash), color: 'var(--success)', abre: 'lista:ventas' }])),
  ].join('');
}

// --- Embudo ----------------------------------------------------------------------------------------------------------
function embudo() {
  const s = D.setting;
  const pasos = [['Entrantes', s.entrantes, 'entrantes'], ['Respondieron', s.entrantes - s.sinRespuesta, 'respondieron'], ['Cualificados', s.cualificados, 'cualificados'],
    ['Agendas', s.agendas, 'agendas'], ['Ventas', s.ventas, 'ventas']];
  const tope = pasos[0][1], ancho = (n) => Math.max(9, (100 * n) / tope);
  const tasas = pasos.map((p, i) => (i ? pct(p[1], pasos[i - 1][1]) : null));
  const cuello = tasas.reduce((m, t, i) => (i >= 2 && (m == null || t < tasas[m]) ? i : m), null);
  $('#p-embudo').innerHTML = `<div class="panel-cab"><h2 class="t-h3">Embudo</h2><span class="ayuda" title="Por persona. El % es cuántas pasaron del paso anterior. Tocá una banda para ver la lista.">?</span><span class="sp"></span>
    <span class="tabs"><button class="on">Todas<span class="tc-cuenta">849</span></button><button>GUARDIA</button><button>CEREBRO</button><button>BOTELLA</button><button>MEMORY</button></span></div>
    <div class="tc-emb">${pasos.map(([nom, n, l], i) => {
    const a = ancho(n), b = pasos[i + 1] ? ancho(pasos[i + 1][1]) : a * 0.82;
    return `<div class="tc-emb-paso"><span><span class="tc-emb-nom">${nom}</span><b class="tc-emb-n">${fm(n)}</b></span>
      <button class="tc-emb-banda" data-abre="lista:${l}" aria-label="${nom}: ${n}"><i style="--a:${(100 - a) / 2}%;--b:${(100 - b) / 2}%;--i:${i};--c:color-mix(in oklab,var(--primary),var(--brand) ${i * 25}%)"></i></button>
      <span class="tc-emb-tasa" ${i === cuello ? 'data-cuello' : ''}>${i ? `<b>${tasas[i]}%</b>` : ''}${i === 2 ? `<small>${usd(s.gasto / n)} c/u</small>` : ''}${i === cuello ? '<span class="tc-chip tc-chip--dn">Cuello</span>' : ''}</span></div>`;
  }).join('')}</div>
    <div class="tc-fuera"><button class="tc-fuera-celda" data-abre="lista:sinrespuesta">Sin responder <b>${s.sinRespuesta}</b></button>
      <button class="tc-fuera-celda" data-abre="lista:conversando">En conversación <b>${s.conversando}</b></button>
      <button class="tc-fuera-celda" data-abre="lista:descalificados">Descalificados <b>${s.descalificados}</b></button></div>`;
}

// --- Verificación ----------------------------------------------------------------------------------------------------
function verificacion() {
  const { meta, work, setting: s, setters } = D;
  const mal = CLAVES.filter((c) => !c.otras && c.clic && veredicto(c.conv, c.clic) !== 'ok').map((c) => c.k);
  const filas = [
    [veredicto(work.conversaciones, meta.conversaciones), 'Conversaciones', 'Meta contra lo que llegó a Work', `<b>${fm(meta.conversaciones)}</b> · ${fm(work.conversaciones)}`, 'cuadre:conversaciones'],
    [veredicto(s.gasto, meta.gasto), 'Gasto', 'Meta contra el que reparte Work por palabra', `<b>${usd(meta.gasto)}</b> · ${usd(s.gasto)}`, 'cuadre:gasto'],
    [veredicto(setters.cualificados / setters.entrantes, s.cualificados / s.entrantes), '% cualificados', 'Marketing contra el reporte de los setters', `<b>${pct1(s.cualificados, s.entrantes)}%</b> · ${pct1(setters.cualificados, setters.entrantes)}%`, 'cuadre:cualificacion'],
    ['mal', 'Por palabra clave', `${mal.join(', ')} no coinciden con Meta`, `<b>${mal.length}</b> de 6`, 'cuadre:claves'],
    ['rev', 'Escribieron y no entraron', `${work.manychat} tocaron un botón de ManyChat`, `<b>${work.sinFlujo}</b>`, 'lista:sinflujo'],
    ['rev', 'Día por día', 'Meta anota el día del anuncio; Work, el del mensaje', `<b>2</b> de 7 días`, 'cuadre:dias'],
    ['gris', 'Meta sin dato el 01/12', 'Se puede volver a pedir', '<b>1</b> día', 'cuadre:faltante'],
  ];
  $('#p-verif').innerHTML = `<div class="panel-cab"><h2 class="t-h3">¿Coincide con Meta?</h2><span class="ayuda" title="Cada renglón compara dos fuentes. Tocá uno para ver de dónde sale la diferencia.">?</span></div>
    <div class="vf">${filas.map(([v, que, sub, par, abre]) => `<button class="vf-fila ${v}" data-abre="${abre}"><i>${v === 'ok' ? '✓' : v === 'gris' ? '–' : '!'}</i>
      <span class="vf-que"><b>${que}</b><small>${sub}</small></span><span class="vf-par">${par}</span></button>`).join('')}</div>`;
}

// --- Palabras clave --------------------------------------------------------------------------------------------------
function palabras(todas = false) {
  const filas = CLAVES.filter((c) => todas || !c.pausada);
  const t = filas.reduce((a, c) => { ['clic', 'vista', 'entrantes', 'cal', 'agendas', 'ventas', 'gasto'].forEach((k) => { a[k] = (a[k] || 0) + c[k]; }); return a; }, {});
  const pc = (c) => { const p = pct(c.cal, c.entrantes); return c.entrantes ? `<span class="pista-pct"><span class="pista" style="--c:${p >= 40 ? 'var(--success)' : p >= 30 ? 'var(--info)' : 'var(--error)'}"><i style="width:${p}%"></i></span>${cel(`lista:cal-${c.k}`, `${p}%`)}</span>` : '—'; };
  const meta = (c) => { if (!c.clic) return '—'; const v = veredicto(c.conv, c.clic); return `${cel(`cuadre:clave-${c.k}`, fm(c.clic + c.vista))}${v === 'ok' ? '' : `<span class="dif ${v}" style="color:var(--c)">!</span>`}`; };
  const gasto = (c) => (c.sinPalabra ? `${cel('cuadre:gasto', usd(c.gastoMeta))}<span class="dif mal" style="color:var(--c)" title="Meta gastó y Work no lo reparte">!</span>`
    : c.landings ? `${cel('cuadre:gasto', usd(c.gasto))}<span class="dif rev" style="color:var(--c)" title="Incluye landings de prueba">!</span>` : c.gasto ? cel(`lista:gasto-${c.k}`, usd(c.gasto)) : '—');
  $('#p-claves').innerHTML = `<div class="panel-cab"><h2 class="t-h3">Palabras clave</h2><span class="ayuda" title="Cada cifra abre su lista; el nombre abre la ficha con el copy. ! marca lo que no coincide con Meta.">?</span><span class="sp"></span>
    <span class="tabs" id="tabs-claves"><button class="${todas ? '' : 'on'}" data-todas="0">Con gasto</button><button class="${todas ? 'on' : ''}" data-todas="1">Todas, también pausadas</button></span></div>
    <div class="tw"><table><thead><tr><th>Palabra</th><th>Conv. Meta</th><th>Entrantes</th><th>Cualificados</th><th>% cualif.</th><th>$ / cualif.</th><th>Agendas</th><th>$ / agenda</th><th>Ventas</th><th>$ / venta</th><th>Gasto</th></tr></thead><tbody>
    ${filas.map((c) => `<tr class="${c.pausada ? 'pausa' : ''}"><td>${c.otras ? `<span class="kw" title="${c.detalle}">${c.k}</span>` : `<button class="kw" data-abre="ficha:${c.k}"><span class="mini"></span><span>${c.k}<br><small>${c.pausada ? 'Pausada' : `${c.activos} activos`}</small></span></button>`}</td>
      <td>${meta(c)}</td><td>${c.entrantes ? cel(`lista:ent-${c.k}`, fm(c.entrantes)) : '0'}</td><td>${c.cal ? cel(`lista:cal-${c.k}`, fm(c.cal)) : '0'}</td><td>${pc(c)}</td>
      <td>${c.cal && c.gasto ? usd(c.gasto / c.cal) : '—'}</td><td>${c.agendas ? cel(`lista:ag-${c.k}`, c.agendas) : '0'}</td><td>${c.agendas && c.gasto ? usd(c.gasto / c.agendas) : '—'}</td>
      <td>${c.ventas ? cel(`lista:v-${c.k}`, c.ventas) : '0'}</td><td>${c.ventas && c.gasto ? usd(c.gasto / c.ventas) : '—'}</td><td>${gasto(c)}</td></tr>`).join('')}
    <tr class="suma"><td>Total</td><td>${fm(t.clic + t.vista)}</td><td>${fm(t.entrantes)}</td><td>${fm(t.cal)}</td><td>${pct1(t.cal, t.entrantes)}%</td><td>${usd(t.gasto / t.cal)}</td><td>${t.agendas}</td><td>${usd(t.gasto / t.agendas)}</td><td>${t.ventas}</td><td>${usd(t.gasto / t.ventas)}</td><td>${usd(t.gasto)}</td></tr></tbody></table></div>`;
}

// --- Por qué no califican, países y segmentos ------------------------------------------------------------------------
function barras(lista, total, pre) {
  const max = Math.max(...lista.map((r) => r[1]), 1);
  return lista.map(([l, n, c]) => `<button class="tc-barra" data-abre="lista:${pre}-${l}"><span>${l}</span><span class="pista" style="--c:${c || 'var(--brand)'}"><i style="width:${(100 * n) / max}%"></i></span><b>${n}</b><small>${pct(n, total)}%</small></button>`).join('');
}
function porque() {
  const s = D.setting;
  $('#p-porque').innerHTML = `<div class="panel-cab"><h2 class="t-h3">Por qué no califican</h2><span class="ayuda" title="Lo que respondieron a la apertura los descalificados del período. Tocá una barra para ver esas personas y su conversación.">?</span><span class="sp"></span>
    <span class="tabs"><button class="on">Todas<span class="tc-cuenta">${s.descalificados}</span></button><button>GUARDIA</button><button>CEREBRO</button><button>BOTELLA</button></span></div>
    <div class="pq"><div>${barras(RESPUESTAS, s.descalificados, 'resp')}</div>
      <div class="pq-quien"><span class="tc-emb-nom">Quién descalificó</span>${fichas([
    { rot: 'La apertura', ico: 'bolt', valor: fm(QUIEN.apertura), pct: pct(QUIEN.apertura, s.descalificados), color: 'var(--brand)', abre: 'lista:desc-apertura' },
    { rot: 'El setter', ico: 'hand', valor: fm(QUIEN.setter), pct: pct(QUIEN.setter, s.descalificados), color: 'var(--info)', abre: 'lista:desc-setter' }], true)}</div></div>
    <div class="lectura"><b>2 de cada 3 descalificados son estudiantes</b> (208 de 311). El copy de BOTELLA no nombra al médico y tiene la peor cualificación: 27%.</div>`;
}
function paises() {
  const max = Math.max(...PAISES.map((p) => p[2]));
  $('#p-paises').innerHTML = `<div class="panel-cab"><h2 class="t-h3">Por país</h2><span class="ayuda" title="Agendas de Setting por el prefijo del WhatsApp. La barra verde, las que se presentaron.">?</span></div>
    <div class="ppx-fila ppx-cab"><span>País</span><span>Agendas · presentes</span><span>Show up</span><span>Cayeron</span></div>
    ${PAISES.map(([p, f, ag, su, ns, ca]) => `<button class="ppx-fila" data-abre="lista:pais-${p}"><span class="ppx-pais"><em>${f}</em>${p}</span>
      <span class="ppx-barra"><span style="width:${(100 * ag) / max}%"><i style="width:${(100 * su) / ag}%"></i></span><small>${ag}</small></span>
      <span class="ppx-n">${pct(su, ag)}%</span><span class="ppx-n" title="No show ${ns} · canceladas ${ca}">${ns + ca || '—'}</span></button>`).join('')}
    <p class="ppx-nuevo"><span class="tc-chip" style="--c:var(--brand)">Nuevo</span> Ventas y señas por país, y a quién le entregó Meta cada anuncio (edad y país), en la ficha de cada palabra.</p>`;
}
function segmentos() {
  $('#p-segs').innerHTML = `<div class="panel-cab"><h2 class="t-h3">¿El segmento predice la venta?</h2><span class="ayuda" title="Agendas del 25/10 al 08/12, todas las fuentes: hace falta un mes y medio para que el cierre diga algo.">?</span><span class="sp"></span><span class="s mut">25/10 – 08/12</span></div>
    <div class="sgs">${SEGS.map(([l, ag, as, v, c]) => `<button class="sgs-item" style="--c:${c}" data-abre="lista:seg-${l}"><span class="sgs-cab"><span class="sgs-letra">${l}</span>${ag} agendas</span>
      <b>${pct(v, as)}%</b><span class="mg-med"><span>Show up</span><span class="pista" style="--c:var(--info)"><i style="width:${pct(as, ag)}%"></i></span><b>${pct(as, ag)}%</b></span>
      <span class="mg-med"><span>Ventas</span><span class="pista" style="--c:${c}"><i style="width:${pct(v, as)}%"></i></span><b>${v}</b></span></button>`).join('')}</div>
    <div class="lectura"><b>A cierra el 22% y trae 11 de las 16 ventas.</b> B, C y D no se distinguen entre sí (entre 4 y 8%).</div>`;
}

tiles(); embudo(); verificacion(); palabras(); porque(); paises(); segmentos();
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-todas]');
  if (t) palabras(t.dataset.todas === '1');
});
$('#tema').addEventListener('click', () => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === 'light' ? '' : 'light'; });
