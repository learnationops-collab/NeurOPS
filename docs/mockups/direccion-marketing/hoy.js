// La versión de hoy de Analizar › Dashboard (los mismos registros inventados) y el interruptor Hoy / Propuesta.
// Cada cifra lleva data-ver: al tocarla, modal.js abre la lista que la compone.
(function () {
  const L = window.LISTAS;
  const panel = (titulo, cuerpo) => `
    <section class="panel hoy"><div class="pcab"><h2>${titulo}</h2><span class="tip">?</span></div>${cuerpo}</section>`;
  const tabla = (cab, filas) => `<div class="tsimple">
    <div class="tf h">${cab.map((c) => `<span>${c}</span>`).join('')}</div>
    ${filas.map(([ver, ...f]) => `<div class="tf" data-ver="${ver}">${f.map((c) => `<span>${c}</span>`).join('')}</div>`).join('')}</div>`;
  const cifras = (lista) => `<div class="cifras">${lista.map(([l, v, s, ver]) =>
    `<div class="cifra"${ver ? ` data-ver="${ver}"` : ''}><small>${l}</small><b>${v}</b>${s ? `<small class="faint">${s}</small>` : ''}</div>`).join('')}</div>`;
  const barras = (filas, max) => `<div class="barras">${filas.map(([l, n, ver]) => `
    <div class="bfila" data-ver="${ver}"><span>${l}</span><span class="riel"><i style="width:${(n / max) * 100}%"></i><b>${n}</b></span></div>`).join('')}</div>`;
  const cuenta = (e) => L.agendas.filter((a) => a.estado === e).length;

  const estados = ['Se presentó', 'No show', 'Canceló', 'Reprogramó', 'Aún no ocurren', 'Sin reportar', 'Descalificadas', 'En espera'];
  const html = `
    <div class="aviso-hoy">Así se ve hoy. El marketing (leads, gasto, costo por paso, palabras clave, talleres)
      no está en esta pantalla: vive en <b>Marketing › Todos</b>, <b>Setting</b> y <b>Workshop</b>, en tablas.</div>

    ${panel('Agendas del período', barras(estados.map((e) => [e, cuenta(e), `hoy:estado:${e}`]), cuenta('Se presentó')))}

    <div class="dos">
      ${panel('Embudo', barras([['Agendas', 338, 'hoy:hemb:0'], ['Con resultado', 278, 'hoy:hemb:1'], ['Se presentó', 188, 'hoy:hemb:2'],
        ['Venta', 38, 'hoy:hemb:3']], 338))}
      ${panel('Cierre', cifras([['Close rate real', '20,2%', '38 de 188', 'kpi:close'], ['Show up', '67,6%', '188 de 278', 'hoy:showup'],
        ['Por llamada', '1ª 17,9% · 2ª 31,0%']]) + tabla(['Close rate por canal', 'Present.', 'Ventas', '%'],
        [['hoy:canal:Setting', 'Setting', 144, 29, '20,1%'], ['hoy:canal:Workshop', 'Workshop', 44, 9, '20,5%']]))}
    </div>

    <div class="dos">
      ${panel('Cash', cifras([['Cash collected', '$41.380', 'neto', 'hoy:cash'], ['Ticket promedio', '$762', '', 'hoy:ticket'], ['CAC', '$116', '', 'kpi:cac']]))}
      ${panel('Ingresos por fuente', tabla(['Fuente', 'Ventas', 'New Cash', 'Total'],
        [['hoy:fuente:Setting', 'Setting', 29, '$21.540', '$29.870'], ['hoy:fuente:Workshop', 'Workshop', 9, '$7.410', '$9.120'],
          ['hoy:fuente:Otras', 'Otras', 0, '$0', '$2.390']]))}
    </div>

    ${panel('Por qué compran', '<p class="faint">Respuestas del formulario contra la tasa de cierre (sin cambios).</p>')}

    <div class="dos">
      ${panel('Payment types', tabla(['Tipo', 'Pagos', 'Neto'], [['hoy:ptype:Pago completo', 'Pago completo', 22, '$19.800'],
        ['hoy:ptype:Pago parcial', 'Pago parcial', 16, '$9.150'], ['hoy:ptype:Cuotas', 'Cuotas', 22, '$12.430']]))}
      ${panel('Programas', tabla(['Programa', 'Ventas', 'New Cash'], window.CATALOGO.programas().map((p) => [`hoy:prog:${p[0]}`, ...p])))}
    </div>
    ${panel('Señas', cifras([['Señas sin completar', '7', '$2.100 por cobrar', 'hoy:senas']]))}`;

  document.getElementById('v-hoy').innerHTML = html;

  const vistas = { hoy: document.getElementById('v-hoy'), propuesta: document.getElementById('v-propuesta') };
  const botones = document.querySelectorAll('#version span');
  function mostrar(v) {
    Object.entries(vistas).forEach(([k, el]) => { el.hidden = k !== v; });
    botones.forEach((b) => b.classList.toggle('on', b.dataset.v === v));
    history.replaceState(null, '', '#' + v);
    if (window.animar) window.animar(vistas[v]);
  }
  botones.forEach((b) => b.addEventListener('click', () => mostrar(b.dataset.v)));
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input')) return;
    if (e.key.toLowerCase() === 'v') mostrar(vistas.hoy.hidden ? 'hoy' : 'propuesta');
  });
  mostrar(location.hash === '#hoy' ? 'hoy' : 'propuesta');
})();
