// Mockup · Setting › Analizar: el modal de cada cifra. «lista:» las personas que la forman; «cuadre:» de dónde sale una
// diferencia con Meta o con los setters; «ficha:» una palabra clave con su copy. Usa los helpers de tablero.js.
const cerrarBtn = '<span class="sp"></span><button class="ibtn" data-cerrar aria-label="Cerrar"><svg class="i" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>';
const fuentes = (...f) => `<div class="fuentes">${f.map((x) => `<span>${x}</span>`).join('')}</div>`;
const receta = (txt, ...f) => `<div class="receta"><span>${txt}</span>${fuentes(...f)}</div>`;
const marcar = (t) => t.replace(/(para 100 médicos|médicos|examen de residencia|Step 1 o el Step 2)/g, '<mark>$1</mark>');
const vSello = (v) => `<span class="sello ${v}" style="margin:0">${SELLO[v][0]} ${SELLO[v][1]}</span>`;

function abrirModal(rot, titulo, n, cuerpo) {
  $('#modal').innerHTML = `<div class="modal-cab">${n != null ? `<span class="n">${n}</span>` : ''}<div><div class="t-eyebrow">${rot}</div><h2 class="t-h3">${titulo}</h2></div>${cerrarBtn}</div>
    <div class="modal-cuerpo">${cuerpo}</div>`;
  $('#velo').classList.add('on');
}
const cerrarModal = () => $('#velo').classList.remove('on');

// --- Listas ----------------------------------------------------------------------------------------------------------
const ESTADO = { cualificados: 'Cualificado', descalificados: 'Descalificado', agendas: 'Agendó', ventas: 'Compró', sinrespuesta: 'Sin responder', conversando: 'En conversación' };
function cuantos(id) {
  const s = D.setting, w = D.work;
  const fijo = { conversaciones: D.meta.conversaciones, entrantes: s.entrantes, respondieron: s.entrantes - s.sinRespuesta, cualificados: s.cualificados,
    descalificados: s.descalificados, agendas: s.agendas, ventas: s.ventas, sinrespuesta: s.sinRespuesta, conversando: s.conversando, sinflujo: w.sinFlujo };
  if (id in fijo) return fijo[id];
  const [tipo, ...resto] = id.split('-'), k = resto.join('-');
  const c = CLAVES.find((x) => x.k === k);
  if (c) return { ent: c.entrantes, cal: c.cal, ag: c.agendas, v: c.ventas, gasto: null }[tipo];
  if (tipo === 'resp') return (RESPUESTAS.find((r) => r[0] === k) || [])[1];
  if (tipo === 'desc') return QUIEN[k];
  if (tipo === 'pais') return (PAISES.find((p) => p[0] === k) || [])[2];
  if (tipo === 'seg') return (SEGS.find((p) => p[0] === k) || [])[1];
  return null;
}
function lista(id) {
  if (id.startsWith('gasto')) return cuadre('gasto');
  const n = cuantos(id);
  const [tipo, ...resto] = id.split('-'), k = resto.join('-');
  const clave = CLAVES.find((x) => x.k === k);
  const titulo = { conversaciones: 'Conversaciones de Meta', sinflujo: 'Escribieron y no entraron a un flujo', ent: `Entrantes · ${k}`, cal: `Cualificados · ${k}`, ag: `Agendas · ${k}`, v: `Ventas · ${k}`,
    resp: `Respondieron «${k}»`, desc: k === 'apertura' ? 'Los descalificó la apertura' : 'Los descalificó el setter', pais: `Agendas de ${k}`, seg: `Agendas del segmento ${k}` }[tipo]
    || ({ respondieron: 'Respondieron la apertura', sinrespuesta: 'No respondieron la apertura', conversando: 'Siguen en conversación' }[id]) || id[0].toUpperCase() + id.slice(1);
  const est = ESTADO[id] || { cal: 'Cualificado', ag: 'Agendó', v: 'Compró', resp: 'Descalificado', desc: 'Descalificado' }[tipo];
  const sinflujo = id === 'sinflujo';
  const filas = PERSONAS.slice(0, Math.min(n || 8, 8)).map((p, i) => {
    const pal = clave && !clave.otras ? clave.k : CLAVES[i % 4].k;
    const primero = sinflujo ? ['OBTENER ACCESO 👇🏼', 'Darme acceso', '[imagen]', 'Es gratis?'][i % 4] : tipo === 'resp' ? `«${k === 'Estudiante' ? 'Soy estudiante de 5to año' : k}»` : pal;
    const e = sinflujo ? 'Ningún flujo' : est || ['Cualificado', 'Descalificado', 'Sin responder'][i % 3];
    return `<tr><td>${p}</td><td>0${2 + (i % 7)}/12 ${10 + i}:${String((i * 7) % 60).padStart(2, '0')}</td><td>${primero}</td><td>${e}</td><td>${SETTERS[i % 3]}</td><td>Abrir →</td></tr>`;
  }).join('');
  const como = sinflujo ? `Conversaciones nuevas cuyo primer mensaje no arrancó ningún flujo. ${D.work.manychat} tocaron «Obtener acceso» o «Darme acceso» en una tarjeta que todavía manda ManyChat: Meta las cuenta y ningún setter las ve.`
    : 'Cada persona una vez, con la misma regla con que se cuenta la cifra. Abrir lleva a la conversación en el Inbox.';
  abrirModal('Lista', titulo, n != null ? fm(n) : null, `${receta(como, 'Work', sinflujo ? 'ig_mensajes' : 'entradas de Setting')}
    <input class="buscar" placeholder="Buscar persona o mensaje">
    <div class="tw"><table class="tabla-lista"><thead><tr><th>Persona</th><th>Entró</th><th>${tipo === 'resp' ? 'Respondió' : 'Primer mensaje'}</th><th>Estado</th><th>Setter</th><th></th></tr></thead>
      <tbody>${filas}<tr class="suma"><td colspan="5">${n != null ? `${fm(n)} personas en la lista` : ''}</td><td>${n != null ? vSello('ok') : ''}</td></tr></tbody></table></div>
    <p class="ejemplo">Nombres de ejemplo. En la app se ven todas las filas y la suma se compara con la cifra.</p>`);
}

// --- Cuadres ---------------------------------------------------------------------------------------------------------
const fila = (izq, a, signo, b, der, v) => `<div class="cq ${v || ''}"><span>${izq}</span><b>${a}</b><i>${signo}</i><b>${b}</b><span>${der}</span></div>`;
const cabeza = (a, b) => `<div class="cq cq--cab"><span>${a}</span><span></span><span></span><span></span><span>${b}</span></div>`;
function cuadre(id) {
  const { meta, work, setting: s, setters } = D;
  if (id === 'conversaciones') {
    return abrirModal('¿Coincide con Meta?', 'Conversaciones', `${fm(meta.conversaciones)} · ${fm(work.conversaciones)}`, `
      ${receta('Meta cuenta una conversación cuando alguien escribe después de 7 días sin escribir, y se la da al anuncio que <b>tocó en los últimos 7 días</b> o que <b>vio ese día</b>. Work cuenta con la misma regla a toda persona que escribió.', 'Meta Ads · por clic y por vista', 'Work · ig_mensajes')}
      <div class="cuadre">${cabeza('Meta', 'Work')}
        ${fila('Tocaron un anuncio<small>y escribieron dentro de los 7 días</small>', fm(meta.clic), '≈', fm(work.sinHistoria), 'No vinieron de una historia<small>palabra de anuncio, botón, foto u otro texto</small>', 'ok')}
        ${fila('Vieron el anuncio sin tocarlo<small>y escribieron ese día</small>', fm(meta.vista), '≈', fm(work.historia), 'Escribieron una palabra de historia<small>GANAS 75 · RETENER 17 · otras 26</small>', 'ok')}
        ${fila('Anuncios a la web<small>workshop y landings</small>', fm(meta.web), '', '—', 'No son de Setting', 'gris')}
        ${fila('Sin repartir<small>Meta no dice de qué anuncio</small>', fm(meta.sinRepartir), '', '—', '', 'gris')}
        <div class="cq cq--tot"><span>Total</span><b>${fm(meta.conversaciones)}</b><i></i><b>${fm(work.conversaciones)}</b><span>${vSello('ok')}</span></div></div>
      <div class="lectura"><b>El total coincide porque dos diferencias se compensan.</b> Meta le da al anuncio a quien lo vio y después escribió desde una historia; Work se la da a la historia. Lo que Meta cuenta por clic y lo que llegó sin historia difieren en 17 (2%).</div>
      <div class="dos"><div><span class="tc-emb-nom">Las ${fm(work.sinHistoria)} que no vinieron de una historia</span>
        ${barras([['Palabra de anuncio', 821, 'var(--set)'], ['Botón de ManyChat', work.manychat, 'var(--warning)'], ['Otro texto', work.otroTexto, 'var(--idle)'], ['Solo foto o reel', work.foto, 'var(--idle)']], work.sinHistoria, 'conv')}</div>
        <div><span class="tc-emb-nom">Qué falta para cuadrar persona por persona</span><p class="s mut" style="margin:6px 0 0;line-height:1.55">Meta dice de qué anuncio viene solo 1 de cada 4 mensajes (cuando se escribe desde el botón del anuncio). Para el resto, el reparto por palabra clave es el de lo que escribieron.</p></div></div>`);
  }
  if (id === 'gasto') {
    const memory = CLAVES.find((c) => c.k === 'MEMORY');
    return abrirModal('¿Coincide con Meta?', 'Gasto', `${usd(meta.gasto)} · ${usd(s.gasto)}`, `
      ${receta('Meta: lo gastado en las campañas de Setting y en las landings de prueba. Work: el mismo gasto, repartido por la palabra clave de cada anuncio.', 'Meta Ads · por anuncio', 'Work · meta_gastos_diarios')}
      <div class="cuadre">${cabeza('Meta', 'Work')}
        ${['GUARDIA', 'CEREBRO', 'BOTELLA', 'APROBADO'].map((k) => { const c = CLAVES.find((x) => x.k === k); return fila(k, usd(c.gasto), '=', usd(c.gasto), k, 'ok'); }).join('')}
        ${fila('MEMORY · campaña Lead magnet US', usd(memory.gasto - memory.landings), '≠', usd(memory.gasto), 'MEMORY<small>suma US$ 68,60 de landings de prueba, que no traen DMs</small>', 'rev')}
        ${fila('TEST LANDINGS · USMLE', usd(memory.landings), '→', '', 'va a MEMORY', 'gris')}
        ${fila('COMPETENCIA', usd(11.27), '≠', '—', 'Sin palabra en Work<small>el anuncio no tiene palabra clave cargada</small>', 'mal')}
        <div class="cq cq--tot"><span>Total</span><b>${usd(meta.gasto)}</b><i></i><b>${usd(s.gasto)}</b><span>${vSello('ok')} faltan ${usd(meta.gasto - s.gasto)}</span></div></div>
      <div class="lectura"><b>Dos arreglos:</b> cargarle la palabra a COMPETENCIA y decidir si las landings de prueba de MEMORY cuentan como Setting. Hoy le suben a MEMORY el costo por cualificado de US$ 4,03 a US$ 6,32.</div>`);
  }
  if (id === 'cualificacion') {
    return abrirModal('¿Coincide con los setters?', '% cualificados', `${pct1(s.cualificados, s.entrantes)}% · ${pct1(setters.cualificados, setters.entrantes)}%`, `
      ${receta('Desde el 09/12 los dos usan la regla de Marketing para decidir quién está cualificado (ADR-W465). Lo que cambia es qué se cuenta como entrante.', 'Marketing · entradas de Setting', 'Reporte de setters · canal anuncios')}
      <div class="cuadre">${cabeza('Marketing', 'Reporte de setters')}
        ${fila('Entrantes<small>la primera vez que escribió cada palabra</small>', fm(s.entrantes), '≈', fm(setters.entrantes), 'Entrantes<small>contactos del día en el Inbox, canal anuncios</small>', 'rev')}
        ${fila('Cualificados', fm(s.cualificados), '≈', fm(setters.cualificados), 'Leads − no leads', 'rev')}
        <div class="cq cq--tot"><span>% cualificados</span><b>${pct1(s.cualificados, s.entrantes)}%</b><i>≈</i><b>${pct1(setters.cualificados, setters.entrantes)}%</b><span>${vSello('ok')}</span></div></div>
      <div class="lectura"><b>El % coincide; las cantidades no.</b> Los setters cuentan a la persona el día en que escribe al Inbox; Marketing, el día en que escribió la palabra. Quien escribe la palabra un día y contesta al siguiente cae en días distintos. En la app, cada cifra de los dos lados abre su lista y se marca quién está en una y no en la otra.</div>`);
  }
  if (id === 'claves' || id.startsWith('clave-')) {
    const k = id.startsWith('clave-') ? id.slice(6) : null;
    const filas = CLAVES.filter((c) => !c.otras && (!k || c.k === k));
    return abrirModal('¿Coincide con Meta?', k ? `Conversaciones · ${k}` : 'Por palabra clave', k ? fm(filas[0].clic + filas[0].vista) : null, `
      ${receta('Meta reparte por el anuncio que la persona tocó o vio. Work, por la palabra que escribió. Se compara lo que Meta cuenta por clic con las conversaciones nuevas que escribieron esa palabra.', 'Meta Ads · por clic y por vista', 'Work · flujos por palabra')}
      <div class="tw"><table><thead><tr><th>Palabra</th><th>Meta · clic</th><th>Meta · vista</th><th>Work · escribieron</th><th>Diferencia</th><th></th><th style="text-align:left">Por qué</th></tr></thead><tbody>
      ${filas.map((c) => { const v = veredicto(c.conv, c.clic); const d = c.clic - c.conv; return `<tr><td><b>${c.k}</b></td><td>${fm(c.clic)}</td><td>${fm(c.vista)}</td><td>${cel(`lista:ent-${c.k}`, fm(c.conv))}</td><td>${d > 0 ? cel('lista:sinflujo', `−${d}`) : d}</td><td>${vSello(v)}</td>
        <td style="text-align:left;white-space:normal;min-width:240px;color:var(--muted)">${v === 'ok' ? 'Coincide.' : c.sinPalabra ? 'Nadie escribió COMPETENCIA: revisar que el anuncio pida esa palabra.' : `${d} tocaron el anuncio y escribieron otra cosa: el botón de ManyChat, una foto u otro texto. Abrí la diferencia para ver los candidatos.`}</td></tr>`; }).join('')}
      </tbody></table></div>
      <p class="ejemplo">Por vista: personas que vieron el anuncio y escribieron igual, casi siempre desde una historia. No se comparan acá: están en el cuadre de conversaciones.</p>`);
  }
  if (id === 'dias') {
    const { fechas, meta: m, work: w } = D.dias, max = Math.max(...m, ...w);
    return abrirModal('¿Coincide con Meta?', 'Día por día', null, `
      ${receta('Meta anota cada conversación el día en que la persona <b>vio el anuncio</b>, que puede ser hasta 7 días antes. Work, el día en que llegó el mensaje. Por eso un día alto en Work suele tener días bajos antes: la semana cuadra aunque los días no.', 'Meta · día de la impresión', 'Work · día del mensaje')}
      <div class="tw"><table><thead><tr><th>Día</th><th>Meta</th><th>Work</th><th style="text-align:left">Comparación</th><th>Diferencia</th><th></th></tr></thead><tbody>
      ${fechas.map((f, i) => `<tr><td>${f}/12</td><td>${m[i]}</td><td>${cel('lista:conversaciones', w[i])}</td><td style="text-align:left;min-width:180px"><span class="pista" style="--c:var(--idle);margin-bottom:3px"><i style="width:${(100 * m[i]) / max}%"></i></span><span class="pista" style="--c:var(--set)"><i style="width:${(100 * w[i]) / max}%"></i></span></td>
        <td>${w[i] - m[i] > 0 ? '+' : ''}${w[i] - m[i]}</td><td>${vSello(veredicto(w[i], m[i]))}</td></tr>`).join('')}
      <tr class="suma"><td>Semana</td><td>${fm(m.reduce((a, b) => a + b))}</td><td>${fm(w.reduce((a, b) => a + b))}</td><td></td><td>−7</td><td>${vSello('ok')}</td></tr></tbody></table></div>`);
  }
  if (id === 'faltante') {
    return abrirModal('Dato que falta', 'Meta sin conversaciones el 01/12', null, `
      ${receta('Ese día se sincronizó antes de que Work empezara a guardar las conversaciones de Meta (08/12). El gasto sí está. Mientras falte, un período que incluya el 01/12 compara de menos.', 'meta_gastos_diarios.mensajes vacío')}
      <button class="pildora" style="justify-self:start">Pedírselo de nuevo a Meta</button>`);
  }
  return null;
}

// --- Ficha de la palabra clave ---------------------------------------------------------------------------------------
function ficha(k) {
  const c = CLAVES.find((x) => x.k === k);
  const v = veredicto(c.conv, c.clic);
  abrirModal(c.pausada ? 'Pausada' : `${c.activos} anuncios activos`, k, null, `
    <div class="copy"><span class="mini"></span><div><span class="tc-emb-nom">El copy · lo marcado es a quién le habla</span><p>${marcar(COPY[k] || '')}</p></div></div>
    ${fichas([{ rot: 'Entrantes', ico: 'msg', valor: fm(c.entrantes), color: 'var(--idle)', abre: `lista:ent-${k}` },
    { rot: 'Cualificados', ico: 'user', valor: `${pct(c.cal, c.entrantes)}% · ${usd(c.gasto / c.cal)}`, pct: pct(c.cal, c.entrantes), color: 'var(--success)', abre: `lista:cal-${k}` },
    { rot: 'Agendas', ico: 'cal', valor: c.agendas ? `${c.agendas} · ${usd(c.gasto / c.agendas)}` : '0', pct: pct(c.agendas, c.cal), color: 'var(--info)', abre: `lista:ag-${k}` },
    { rot: 'Ventas', ico: 'trend', valor: c.ventas ? `${c.ventas} · ${usd(c.gasto / c.ventas)}` : '0', color: 'var(--brand)', abre: `lista:v-${k}` }], true)}
    <div class="dos"><div><span class="tc-emb-nom">Por qué no califican</span>${c.resp.length ? barras(c.resp, c.desc, 'resp') : '<p class="s mut">Sin descalificados.</p>'}</div>
      <div><span class="tc-emb-nom">De dónde son sus agendas</span>${c.paises.length ? barras(c.paises.map(([p, n]) => [p, n, 'var(--set)']), c.agendas, 'pais') : '<p class="s mut">Sin agendas.</p>'}</div></div>
    <div class="vf"><button class="vf-fila ${v}" data-abre="cuadre:clave-${k}"><i>${v === 'ok' ? '✓' : '!'}</i><span class="vf-que"><b>Conversaciones contra Meta</b><small>Meta ${fm(c.clic)} por clic · Work ${fm(c.conv)} escribieron ${k}</small></span><span class="vf-par">${SELLO[v][1]}</span></button></div>
    <div><span class="tc-emb-nom">A quién le entregó Meta el anuncio <span class="tc-chip" style="--c:var(--brand)">Nuevo</span></span>
      <p class="ejemplo" style="margin:6px 0 8px">Hoy no se sincroniza: conversaciones por edad y por país de cada anuncio. Barras de ejemplo.</p>
      <div class="dos" style="opacity:.55"><div>${barras([['México', 210], ['Perú', 140], ['Colombia', 80], ['Otros', 63]], 493, 'x')}</div><div>${barras([['18-24', 120, 'var(--warning)'], ['25-34', 260, 'var(--success)'], ['35-44', 90, 'var(--info)'], ['45+', 23, 'var(--idle)']], 493, 'x')}</div></div></div>`);
}

document.addEventListener('click', (e) => {
  if (e.target === $('#velo') || e.target.closest('[data-cerrar]')) return cerrarModal();
  const el = e.target.closest('[data-abre]');
  if (!el) return;
  const [tipo, ...resto] = el.dataset.abre.split(':'), id = resto.join(':');
  if (tipo === 'lista' && !id.startsWith('x-') && !id.startsWith('conv-')) lista(id);
  else if (tipo === 'cuadre') cuadre(id);
  else if (tipo === 'ficha') ficha(id);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarModal(); });
