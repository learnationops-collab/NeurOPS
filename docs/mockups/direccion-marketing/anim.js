// Motion del mockup: entradas escalonadas, cifras que suben, barras que se llenan, orden animado (FLIP),
// cursor sobre la serie y el resumen de Discord que se escribe. Respeta prefers-reduced-motion.
(function () {
  const reducido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const D = window.DATOS;

  // Número con puntos de miles y coma decimal, sin depender del locale.
  function formato(v, dec) {
    const [ent, fr] = Math.abs(v).toFixed(dec).split('.');
    return (v < 0 ? '−' : '') + ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (fr ? ',' + fr : '');
  }

  // Sube el primer texto de cada elemento desde 0 hasta su cifra («$28.950», «20,2%», «4,9x»).
  function contar(el, retardo) {
    const nodo = [...el.childNodes].find((n) => n.nodeType === 3 && /\d/.test(n.textContent));
    if (!nodo) return;
    const orig = nodo.__orig || (nodo.__orig = nodo.textContent);
    const m = orig.match(/^(\D*?)([\d.,]+)(.*)$/s);
    if (!m) return;
    const [, pre, num, suf] = m;
    const dec = num.includes(',') ? num.split(',')[1].length : 0;
    const fin = parseFloat(num.replace(/\./g, '').replace(',', '.'));
    if (reducido()) { nodo.textContent = orig; return; }
    nodo.textContent = pre + formato(0, dec) + suf;
    const dur = 1000, t0 = performance.now() + retardo;
    const paso = (t) => {
      const p = Math.max(0, Math.min(1, (t - t0) / dur)), e = 1 - Math.pow(1 - p, 4);
      nodo.textContent = pre + formato(fin * e, dec) + suf;
      if (p < 1) requestAnimationFrame(paso); else nodo.textContent = orig;
    };
    requestAnimationFrame(paso);
  }

  let timers = [];
  function animar(vista) {
    if (!vista) return;
    timers.forEach(clearTimeout); timers = [];
    vista.querySelectorAll('#claves .fila').forEach((f) => { f.style.animation = ''; f.style.opacity = ''; });
    vista.classList.remove('vivo'); void vista.offsetWidth; vista.classList.add('vivo');
    vista.querySelectorAll('.panel, .base, .aviso-hoy').forEach((el, i) => el.style.setProperty('--i', i));
    vista.querySelectorAll('.chip, .kpi, .fila, .conj, .bfila, .cifra, .tf, .resto span, .cambios li')
      .forEach((el, i) => el.style.setProperty('--j', i % 12));
    vista.querySelectorAll('.embudo').forEach((emb) =>
      emb.querySelectorAll('.paso, .conv').forEach((el, i) => el.style.setProperty('--j', i)));
    const panelDe = (el) => +(el.closest('.panel')?.style.getPropertyValue('--i') || 0);
    vista.querySelectorAll('.kpi b, .pbar span, .pc, .big, .cifra b, .riel b, .fila .roas, .fila span:nth-child(5), .fila span:nth-child(7)')
      .forEach((el) => contar(el, 150 + panelDe(el) * 90));
    if (vista.id === 'v-propuesta') discord(vista.querySelector('.discord'));
  }
  window.animar = animar;

  // El resumen diario llega como un mensaje: «escribiendo…» y después cada línea.
  function discord(caja) {
    if (!caja) return;
    const lineas = [...caja.querySelectorAll('p')];
    caja.querySelector('.escribe')?.remove();
    if (reducido()) { lineas.forEach((p) => p.classList.add('ve')); return; }
    lineas.forEach((p) => p.classList.remove('ve'));
    const esc = document.createElement('div');
    esc.className = 'escribe'; esc.innerHTML = 'Work está escribiendo <i></i><i></i><i></i>';
    caja.appendChild(esc);
    timers.push(setTimeout(() => {
      esc.remove();
      lineas.forEach((p, i) => timers.push(setTimeout(() => p.classList.add('ve'), i * 380)));
    }, 1700));
  }

  // Palabras clave: reordenar con FLIP y marcar la columna que ordena.
  const COL = { roas: 8, cagenda: 5, calif: 3 };
  function ordenar(clave) {
    const tabla = document.getElementById('claves');
    const filas = [...tabla.querySelectorAll('.fila:not(.h)')];
    // La animación de entrada fija el transform: se apaga para que el FLIP se vea.
    filas.forEach((f) => {
      f.style.opacity = 1;
      f.style.animation = f.classList.contains('pierde') ? 'alerta 2.6s ease-in-out infinite' : 'none';
    });
    const antes = new Map(filas.map((f) => [f, f.getBoundingClientRect().top]));
    const asc = clave === 'cagenda';
    filas.sort((a, b) => (asc ? 1 : -1) * (+a.dataset[clave] - +b.dataset[clave])).forEach((f) => tabla.appendChild(f));
    tabla.dataset.col = COL[clave];
    if (reducido()) return;
    filas.forEach((f) => {
      const dy = antes.get(f) - f.getBoundingClientRect().top;
      if (!dy) return;
      f.style.transition = 'none'; f.style.transform = `translateY(${dy}px)`;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        f.style.transition = 'transform .6s cubic-bezier(.2,.8,.2,1)'; f.style.transform = '';
      }));
    });
  }

  function pills(id, alElegir) {
    const caja = document.getElementById(id);
    if (!caja) return;
    caja.querySelectorAll('span').forEach((s) => s.addEventListener('click', () => {
      caja.querySelectorAll('span').forEach((o) => o.classList.toggle('on', o === s));
      alElegir(s.dataset);
    }));
  }
  pills('orden-claves', (d) => ordenar(d.o));
  pills('modo-embudo', (d) => document.querySelectorAll('.conv').forEach((c, i) => {
    const s = c.querySelector('span');
    s.classList.remove('cambia'); void s.offsetWidth;
    s.style.setProperty('--j', i); s.classList.add('cambia');
    s.textContent = d.m === 'abs' ? c.dataset.abs : c.dataset.pct;
  }));
  document.getElementById('claves').dataset.col = COL.roas;

  // Cursor sobre la serie: línea vertical, dos puntos y el valor del día.
  const serie = document.getElementById('serie');
  const svg = serie.querySelector('svg'), globo = serie.querySelector('.globo');
  const G = window.SERIE_GEO, n = D.serie.setting.length;
  const fecha = (i) => { const d = new Date(2026, 10, 3 + i); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
  svg.addEventListener('mousemove', (e) => {
    const r = svg.getBoundingClientRect();
    const i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1))));
    const cx = G.x(i, n);
    svg.querySelector('.cruz').setAttribute('x1', cx); svg.querySelector('.cruz').setAttribute('x2', cx);
    const m1 = svg.querySelector('.m1'), m2 = svg.querySelector('.m2');
    m1.setAttribute('cx', cx); m1.setAttribute('cy', G.y(D.serie.setting[i]));
    m2.setAttribute('cx', cx); m2.setAttribute('cy', G.y(D.serie.workshop[i]));
    globo.hidden = false;
    globo.style.left = `${(cx / G.W) * 100}%`;
    globo.innerHTML = `<b>${fecha(i)}</b><span class="g1">Setting $${formato(D.serie.setting[i], 2)}</span><span class="g2">Workshop $${formato(D.serie.workshop[i], 2)}</span>`;
    serie.classList.add('apunta');
  });
  svg.addEventListener('mouseleave', () => { globo.hidden = true; serie.classList.remove('apunta'); });

  animar(document.querySelector('.vista:not([hidden])'));
})();
