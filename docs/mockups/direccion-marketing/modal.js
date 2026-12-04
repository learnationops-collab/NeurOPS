// Modal «De dónde sale»: tocar una cifra abre la lista que la compone (pestañas, búsqueda, suma y CSV).
(function () {
  const PASO = 100;
  const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dd = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  const TONO = { 'Se presentó': 'si', 'Agendó': 'si', 'Sí': 'si', 'No show': 'no', 'Canceló': 'no', 'No': 'no', 'No calificado': 'no',
    'Reprogramó': 'warn', 'Sin reportar': 'warn', 'En espera': 'warn', 'Calificado, sin agenda': 'info' };
  const FUENTE = { Setting: 'var(--c1)', Workshop: 'var(--c2)', Otras: 'var(--faint)' };

  function celda(f, c) {
    const v = f[c.k];
    if (v == null || v === '') return '<span class="faint">—</span>';
    switch (c.t) {
      case 'fecha': return dd(v);
      case '$': return '$' + miles(v);
      case '$2': return '$' + v.toFixed(2).replace('.', ',');
      case 'n': return miles(v);
      case 'estado': case 'sino': return `<span class="badge ${TONO[v] || ''}">${v}</span>`;
      case 'fuente': return `<span class="punto" style="--c:${FUENTE[v]}"></span>${v}`;
      case 'nombre': return `<b>${v}</b>`;
      default: return v;
    }
  }
  const texto = (f, c) => (c.t === 'fecha' ? dd(f[c.k]) : String(f[c.k] ?? ''));

  const fondo = document.createElement('div');
  fondo.className = 'mfondo';
  fondo.hidden = true;
  fondo.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
    <div class="mcab">
      <div><small class="faint">De dónde sale</small><h2 id="m-tit"></h2></div>
      <div class="mval" id="m-val"></div>
      <button class="mx" id="m-x" aria-label="Cerrar">×</button>
    </div>
    <div class="mform" id="m-form"></div>
    <div class="mtabs" id="m-tabs"></div>
    <div class="mbarra"><input id="m-q" placeholder="Buscar en la lista…"><button id="m-csv">Exportar CSV</button></div>
    <div class="mtabla" id="m-tabla"></div>
    <div class="mpie" id="m-pie"></div>
  </div>`;
  document.body.appendChild(fondo);
  const $ = (id) => document.getElementById(id);

  let def = null, t = 0, q = '', limite = PASO;

  function filtradas() {
    const tab = def.tabs[t];
    if (!q) return tab.filas;
    const s = q.toLowerCase();
    return tab.filas.filter((f) => tab.cols.some((c) => texto(f, c).toLowerCase().includes(s)));
  }

  function pintar(animar) {
    const tab = def.tabs[t], filas = filtradas(), vis = filas.slice(0, limite);
    $('m-tabs').innerHTML = def.tabs.map((x, i) => `<button data-t="${i}" class="${i === t ? 'on' : ''}">${x.nombre} <em>${miles(x.filas.length)}</em></button>`).join('');
    $('m-tabla').innerHTML = `<table><thead><tr>${tab.cols.map((c) => `<th class="${c.t && c.t[0] === '$' || c.t === 'n' ? 'num' : ''}">${c.l}</th>`).join('')}</tr></thead>
      <tbody>${vis.map((f, i) => `<tr data-i="${i}" style="--j:${animar ? Math.min(i, 24) : 0}" class="${animar ? 'entra' : ''}">
        ${tab.cols.map((c) => `<td class="${c.t && c.t[0] === '$' || c.t === 'n' ? 'num' : ''}">${celda(f, c)}</td>`).join('')}</tr>`).join('')}</tbody>
      ${tab.cols.some((c) => c.suma) ? `<tfoot><tr>${tab.cols.map((c, i) => `<td class="${c.suma ? 'num' : ''}">${c.suma
    ? (c.t === 'n' ? miles(filas.reduce((s, f) => s + (f[c.k] || 0), 0)) : '$' + miles(filas.reduce((s, f) => s + (f[c.k] || 0), 0))) : i === 0 ? 'Suma' : ''}</td>`).join('')}</tr></tfoot>` : ''}
    </table>${filas.length ? '' : '<p class="vacio">Nada coincide con la búsqueda.</p>'}`;
    const cuadra = !q && t === (def.inicial ?? 0);
    $('m-pie').innerHTML = `<span>Mostrando <b>${miles(vis.length)}</b> de <b>${miles(filas.length)}</b>${q ? ` (filtrado de ${miles(tab.filas.length)})` : ''}</span>
      ${filas.length > limite ? `<button id="m-mas">Ver ${Math.min(PASO, filas.length - limite)} más</button>` : ''}
      ${cuadra ? '<span class="cuadra">✓ La cifra sale exacto de esta lista</span>' : ''}
      <span class="aviso" id="m-aviso"></span>`;
  }

  function abrir(id) {
    def = window.CATALOGO.ver(id);
    if (!def) return;
    t = def.inicial ?? 0; q = ''; limite = PASO;
    $('m-tit').textContent = def.titulo;
    $('m-val').textContent = def.valor;
    $('m-form').innerHTML = `<span>=</span> ${def.formula}`;
    $('m-q').value = '';
    pintar(true);
    fondo.hidden = false;
    document.body.classList.add('con-modal');
    requestAnimationFrame(() => fondo.classList.add('abierto'));
    $('m-q').focus({ preventScroll: true });
  }
  function cerrar() {
    fondo.classList.remove('abierto');
    document.body.classList.remove('con-modal');
    setTimeout(() => { fondo.hidden = true; }, 220);
  }

  function csv() {
    const tab = def.tabs[t];
    const esc = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const lineas = [tab.cols.map((c) => esc(c.l)).join(','), ...filtradas().map((f) => tab.cols.map((c) => esc(texto(f, c))).join(','))];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lineas.join('\n')], { type: 'text/csv' }));
    a.download = `${def.titulo} - ${tab.nombre}.csv`.replace(/[›/]/g, '-');
    a.click();
  }

  document.addEventListener('click', (e) => {
    const disparo = e.target.closest('[data-ver]');
    if (disparo && !fondo.contains(disparo)) { abrir(disparo.dataset.ver); return; }
    if (e.target === fondo || e.target.id === 'm-x') cerrar();
    const b = e.target.closest('#m-tabs button');
    if (b) { t = +b.dataset.t; limite = PASO; pintar(true); }
    if (e.target.id === 'm-mas') { limite += PASO; pintar(false); }
    if (e.target.id === 'm-csv') csv();
    const tr = e.target.closest('#m-tabla tbody tr');
    if (tr) {
      fondo.querySelectorAll('tr.sel').forEach((x) => x.classList.remove('sel'));
      tr.classList.add('sel');
      const nombre = tr.querySelector('b')?.textContent || 'este registro';
      const av = $('m-aviso'); av.textContent = `En Work abre la ficha de ${nombre}`;
      av.classList.remove('ve'); void av.offsetWidth; av.classList.add('ve');
    }
  });
  $('m-q').addEventListener('input', (e) => { q = e.target.value.trim(); limite = PASO; pintar(false); });
  document.addEventListener('keydown', (e) => {
    if (!fondo.hidden && e.key === 'Escape') cerrar();
    if (!fondo.hidden && e.key.toLowerCase() === 'v') e.stopImmediatePropagation();
  }, true);
})();
