// Pinta el mockup a partir de window.DATOS.
(function () {
  const D = window.DATOS;
  const $ = (id) => document.getElementById(id);
  const usd = (n) => n == null ? '—' : '$' + (n >= 100 ? Math.round(n).toLocaleString('es-AR') : n.toFixed(2).replace('.', ','));
  const pct = (a, b) => b ? Math.round((a / b) * 1000) / 10 : 0;
  const coma = (n) => String(n).replace('.', ',');

  const KPI_IDS = ['close', 'newcash', 'cac', 'cpr', 'ltv'];
  $('kpis').innerHTML = D.kpis.map((k, i) => `
    <div class="kpi" data-ver="kpi:${KPI_IDS[i]}">
      <small>${k.l}</small>
      <b>${k.v}</b>
      <span class="delta ${k.bien ? 'si' : 'no'}">${k.d} <em>vs mes anterior</em></span>
      <small class="faint">${k.s}</small>
    </div>`).join('');

  function embudo(clave) {
    const e = D.embudos[clave];
    const max = e.pasos[0].n;
    const filas = e.pasos.map((p, i) => {
      const prev = i ? e.pasos[i - 1].n : null;
      const paso = prev ? pct(p.n, prev) : 100;
      const ancho = Math.max(6, (p.n / max) * 100);
      return `
        ${i ? `<div class="conv" data-pct="${coma(paso)}%" data-abs="${p.n} de ${prev}"><span>${coma(paso)}%</span> pasan</div>` : ''}
        <div class="paso${p.nuevo ? ' nuevo' : ''}" data-ver="emb:${clave}:${i}">
          <div class="pl"><b>${p.l}</b>${p.nuevo ? '<span class="tag">nuevo</span>' : ''}</div>
          <div class="pbar"><i style="width:${ancho}%;background:${e.color}"></i><span>${p.n.toLocaleString('es-AR')}</span></div>
          <div class="pc">${usd(p.costo)} <small>c/u</small></div>
        </div>`;
    }).join('');
    return `<div class="ecab"><h3>${e.titulo}</h3><small class="faint">gasto ${usd(e.gasto)}</small></div>
      ${filas}<div class="epie">${e.pie}</div>`;
  }
  $('emb-setting').innerHTML = embudo('setting');
  $('emb-workshop').innerHTML = embudo('workshop');

  const semaforo = (r) => r >= 6 ? 'si' : r >= 3 ? 'warn' : 'no';
  $('claves').innerHTML = `
    <div class="fila h"><span>Palabra</span><span>Leads</span><span>% calificados</span><span>Agendas</span>
      <span>$ por agenda</span><span>Ventas</span><span>$ por venta</span><span>ROAS</span></div>
    ${D.claves.map((c) => `
    <div class="fila${c.roas < 1 ? ' pierde' : ''}" data-ver="clave:${c.k}" data-k="${c.k}" data-roas="${c.roas}" data-cagenda="${c.cAgenda}" data-calif="${c.calif}">
      <span class="k">${c.k}</span>
      <span>${c.leads}</span>
      <span class="riel"><i style="width:${c.calif}%"></i><b>${c.calif}%</b></span>
      <span>${c.agendas}</span>
      <span>${usd(c.cAgenda)}</span>
      <span>${c.ventas}</span>
      <span>${usd(c.cVenta)}</span>
      <span class="roas ${semaforo(c.roas)}">${coma(c.roas)}x</span>
    </div>`).join('')}`;

  const ganador = Math.max(...D.frioCaliente.map((t) => t.roas));
  $('frio-caliente').innerHTML = D.frioCaliente.map((t, i) => `
    <div class="lado${t.roas === ganador ? ' gana' : ''}" data-ver="tipo:${i ? 'caliente' : 'frio'}">
      <div><b>${t.l}</b> <small class="faint">${t.sub}</small></div>
      <div class="big roas ${semaforo(t.roas)}">${coma(t.roas)}x <small>ROAS</small></div>
      <div class="mini"><span>Inversión <b>${usd(t.inv)}</b></span><span>Agendas <b>${t.agendas}</b></span>
        <span>Show <b>${t.show}%</b></span><span>Ventas <b>${t.ventas}</b></span></div>
    </div>`).join('<div class="contra">vs</div>');

  const maxE = Math.max(...D.conjuntos.map((c) => c.entraron));
  $('conjuntos').innerHTML = D.conjuntos.map((c, i) => `
    <div class="conj" data-ver="conj:${i}">
      <span>${c.c}</span>
      <span class="riel c2"><i style="width:${(c.entraron / maxE) * 100}%"></i><b>${c.entraron}</b></span>
      <span>${c.agendas} ag.</span><span>${c.ventas} v.</span><span>${usd(c.cAgenda)}</span>
    </div>`).join('');

  // Serie diaria en SVG
  const W = 520, H = 150, pad = 6;
  const todos = [...D.serie.setting, ...D.serie.workshop];
  const top = Math.max(...todos) * 1.1;
  const x = (i, n) => pad + (i * (W - pad * 2)) / (n - 1);
  const y = (v) => H - pad - (v / top) * (H - pad * 2);
  const linea = (arr) => arr.map((v, i) => `${i ? 'L' : 'M'}${x(i, arr.length).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const prom = D.serie.setting.reduce((a, b) => a + b, 0) / D.serie.setting.length;
  $('serie').innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <defs><linearGradient id="ga1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93C5FD" stop-opacity=".28"/><stop offset="1" stop-color="#93C5FD" stop-opacity="0"/></linearGradient></defs>
      <line x1="${pad}" x2="${W - pad}" y1="${y(prom)}" y2="${y(prom)}" class="prom"/>
      <path d="${linea(D.serie.setting)} L${W - pad},${H} L${pad},${H} Z" class="area" fill="url(#ga1)"/>
      <path d="${linea(D.serie.workshop)}" class="s2" pathLength="1"/>
      <path d="${linea(D.serie.setting)}" class="s1" pathLength="1"/>
      <circle cx="${x(29, 30)}" cy="${y(D.serie.setting[29])}" r="4" class="p1"/>
      <line class="cruz" y1="0" y2="${H}" x1="-10" x2="-10"/>
      <circle class="m1" r="3.5" cx="-10" cy="-10"/><circle class="m2" r="3.5" cx="-10" cy="-10"/>
    </svg>
    <div class="globo" hidden></div>
    <div class="ejes"><span>03/11</span><span>17/11</span><span>02/12</span></div>`;
  window.SERIE_GEO = { W, x, y };
})();
