// Vistas quietas: el tablero del equipo y el editor. Los números de «Antes» son de producción (22 al 26/12); lo
// demás es de ejemplo y la pantalla lo dice.
(function () {
  const c = (tono, t, sub = '') => `<td><span class="cel ${tono}">${t}${sub ? `<small>${sub}</small>` : ''}</span></td>`;
  const raya = '<td><span class="cel no">–</span></td>';
  window.EQUIPO = () => `
  <section class="hoja">
    <header class="hoja-cab"><div><h1>Guías · Equipo</h1><p>Quién sabe hacerlo y si lo está haciendo.</p></div><span class="ej">Avance de ejemplo</span></header>
    <div class="tabla"><table>
      <thead><tr><th>Persona</th><th class="on">Confirmá tus llamadas<small>Crítica · con práctica</small></th><th>Seguimientos<small>Normal · con práctica</small></th><th>El chat del equipo<small>Normal · narrada</small></th></tr></thead>
      <tbody>
        <tr><th>Dari<small>Triage</small></th>${c('ok', 'Aprobada', '2.º intento')}${raya}${c('ok', 'Vista')}</tr>
        <tr><th>Pau<small>Setter</small></th>${raya}${c('ok', 'Aprobada', 'a la primera')}${c('ok', 'Vista')}</tr>
        <tr><th>Eli<small>Setter</small></th>${raya}${c('curso', 'Practicando 2 de 5')}${c('ok', 'Vista')}</tr>
        <tr><th>Andy<small>Closer</small></th>${raya}${raya}${c('mal', 'Sin abrir', 'vencida')}</tr>
      </tbody></table></div>
    <h2>Confirmá tus llamadas desde el Inbox</h2>
    <div class="tres">
      <article><h3>¿Cambió algo?</h3>
        <p class="que">Llamadas en las que se le escribió al lead desde Work</p>
        <div class="barra"><span>Antes</span><i><b style="width:0%"></b></i><em>0 de 42</em></div>
        <div class="barra"><span>Después</span><i class="meta"><b class="ok" style="width:57%"></b></i><em>24 de 42</em></div>
        <p class="pie">La marca es la meta, 70 %. «Antes» es real, del 22 al 26/12. «Después» es de ejemplo.</p></article>
      <article><h3>¿La entendieron?</h3>
        <ul class="lis"><li><b>Aprobada</b><span>1 de 1</span></li><li><b>Intentos</b><span>2</span></li><li><b>Pistas usadas</b><span>1</span></li></ul>
        <p class="pie">Falló una vez en «Reprogramar».</p></article>
      <article><h3>¿Dónde se traban?</h3>
        ${L.MISIONES.map((m, i) => `<div class="barra fina"><span>${m}</span><i><b class="${i === 3 ? 'mal' : ''}" style="width:${[14, 38, 45, 86, 30][i]}%"></b></i><em>${['0:20', '1:10', '1:25', '2:50', '0:55'][i]}</em></div>`).join('')}
        <p class="pie">Tiempo por misión.</p></article>
    </div>
  </section>`;

  window.EDITOR = () => `
  <section class="hoja angosta">
    <header class="hoja-cab"><div><h1>Editar guía</h1><p>Confirmá tus llamadas desde el Inbox</p></div></header>
    <h2>Importancia</h2>
    <div class="dos" role="radiogroup" aria-label="Importancia">
      <button class="op on" role="radio" aria-checked="true"><b>Crítica</b><span>3 días. Al vencer se abre sola y hay que terminarla.</span></button>
      <button class="op" role="radio" aria-checked="false"><b>Normal</b><span>7 días. Avisa y figura vencida, pero nunca tapa la pantalla.</span></button>
    </div>
    <h2>Un paso</h2>
    <div class="form">
      <label>Misión<input value="Si algo cambió"></label>
      <label>Título<input value="Tocá Reprogramar"></label>
      <label class="todo">Lo que dice la voz<textarea rows="2">Cuando pide otra hora se reprograma. No se cancela.</textarea></label>
      <label>Resaltar<input value="Reprogramar"></label>
      <label>Avanza cuando<select><option>Toca lo resaltado</option><option>Guarda la reprogramación</option><option>Termina la voz (como hoy)</option></select></label>
    </div>
    <h2>Al guardar</h2>
    <label class="chk"><input type="checkbox"> Volver a pedírsela a quien ya la aprobó</label>
    <p class="pie">Apagado, un retoque de texto no molesta a nadie. Hoy cualquier cambio la vuelve a exigir a todos.</p>
  </section>`;
})();
