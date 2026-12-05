// Qué lista abre cada cifra: título, la cuenta que la arma y las pestañas con sus columnas.
(function () {
  const L = window.LISTAS, D = window.DATOS;
  const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const $ = (n) => '$' + miles(n);
  const $2 = (n) => '$' + n.toFixed(2).replace('.', ',');
  const pct = (a, b) => (b ? ((a / b) * 100).toFixed(1).replace('.', ',') : '0') + '%';
  const suma = (filas, k) => filas.reduce((t, f) => t + (f[k] || 0), 0);

  const C = {
    fecha: { k: 'fecha', l: 'Fecha', t: 'fecha' },
    venta: [{ k: 'fecha', l: 'Fecha', t: 'fecha' }, { k: 'cliente', l: 'Cliente', t: 'nombre' }, { k: 'fuente', l: 'Fuente', t: 'fuente' },
      { k: 'origen', l: 'Palabra / taller' }, { k: 'programa', l: 'Programa' }, { k: 'tipo', l: 'Tipo' }, { k: 'closer', l: 'Closer' },
      { k: 'monto', l: 'Neto', t: '$', suma: true }],
    agenda: [{ k: 'fecha', l: 'Alta', t: 'fecha' }, { k: 'lead', l: 'Lead', t: 'nombre' }, { k: 'fuente', l: 'Fuente', t: 'fuente' },
      { k: 'origen', l: 'Palabra / taller' }, { k: 'setter', l: 'Setter' }, { k: 'closer', l: 'Closer' }, { k: 'estado', l: 'Estado', t: 'estado' },
      { k: 'venta', l: 'Venta', t: '$', suma: true }],
    lead: [{ k: 'fecha', l: 'Primera interacción', t: 'fecha' }, { k: 'nombre', l: 'Lead', t: 'nombre' }, { k: 'palabra', l: 'Palabra' },
      { k: 'calificado', l: 'Calificado', t: 'sino' }, { k: 'estado', l: 'Estado', t: 'estado' }],
    clic: [{ k: 'fecha', l: 'Clic', t: 'fecha' }, { k: 'persona', l: 'Persona', t: 'nombre' }, { k: 'telefono', l: 'Teléfono' },
      { k: 'conjunto', l: 'Conjunto' }, { k: 'entro', l: 'Entró al grupo', t: 'sino' }],
    cobro: [{ k: 'fecha', l: 'Fecha', t: 'fecha' }, { k: 'cliente', l: 'Cliente', t: 'nombre' }, { k: 'concepto', l: 'Concepto' },
      { k: 'fuente', l: 'Fuente', t: 'fuente' }, { k: 'programa', l: 'Programa' }, { k: 'monto', l: 'Neto', t: '$', suma: true }],
    cliente: [{ k: 'cliente', l: 'Cliente', t: 'nombre' }, { k: 'primera', l: 'Primera compra', t: 'fecha' }, { k: 'fuente', l: 'Fuente', t: 'fuente' },
      { k: 'programa', l: 'Programa' }, { k: 'cobrado', l: 'Cobrado a hoy', t: '$', suma: true }],
    dia: [{ k: 'fecha', l: 'Día', t: 'fecha' }, { k: 'gasto', l: 'Gasto en Meta', t: '$', suma: true },
      { k: 'resultados', l: 'Resultados', t: 'n', suma: true }, { k: 'costo', l: 'Costo por resultado', t: '$2' }],
    sena: [{ k: 'fecha', l: 'Seña', t: 'fecha' }, { k: 'cliente', l: 'Cliente', t: 'nombre' }, { k: 'sena', l: 'Dejó', t: '$' },
      { k: 'closer', l: 'Closer' }, { k: 'falta', l: 'Falta cobrar', t: '$', suma: true }],
  };
  const tab = (nombre, filas, cols) => ({ nombre, filas, cols });

  const presentes = L.agendas.filter((a) => a.estado === 'Se presentó');
  const conResultado = L.agendas.filter((a) => L.CON_RESULTADO.includes(a.estado));
  const agendasF = (f) => L.agendas.filter((a) => a.fuente === f);
  const ventasF = (f) => L.ventas.filter((v) => v.fuente === f);
  const totalNC = suma(L.ventas, 'monto');
  const presCol = [...C.agenda.slice(0, 7), { k: 'venta', l: 'Compró', t: '$', suma: true }];

  const kpis = {
    close: { titulo: 'Close rate', valor: pct(L.ventas.length, presentes.length),
      formula: `${L.ventas.length} compraron ÷ ${presentes.length} se presentaron`,
      tabs: [tab('Se presentaron', presentes, presCol), tab('Compraron', L.ventas, C.venta)] },
    newcash: { titulo: 'New Cash', valor: $(totalNC), formula: `suma de ${L.ventas.length} ventas nuevas, en neto`,
      tabs: [tab('Ventas nuevas', L.ventas, C.venta)] },
    cac: { titulo: 'CAC', valor: $(4400 / 38), formula: '$4.400 de gasto (Setting $3.420 + Workshop $980) ÷ 38 compradores',
      tabs: [tab('Compradores', L.ventas, C.venta), tab('Gasto por día', L.dias, C.dia)] },
    cpr: { titulo: 'Costo por resultado', valor: $2(4400 / 4490), formula: '$4.400 de gasto ÷ 4.490 conversaciones iniciadas',
      tabs: [tab('Por día', L.dias, C.dia)] },
    ltv: { titulo: 'LTV', valor: $(suma(L.clientes, 'cobrado') / L.clientes.length),
      formula: `${$(suma(L.clientes, 'cobrado'))} cobrado a hoy ÷ ${L.clientes.length} clientes`, tabs: [tab('Clientes', L.clientes, C.cliente)] },
  };

  function embudo(fuente, i) {
    const e = D.embudos[fuente], p = e.pasos[i];
    const ag = agendasF(fuente === 'setting' ? 'Setting' : 'Workshop');
    const listas = fuente === 'setting'
      ? [tab('Leads', L.leads, C.lead), tab('Calificados', L.leads.filter((l) => l.calificado === 'Sí'), C.lead),
        tab('Agendas', ag, C.agenda), tab('Presentes', ag.filter((a) => a.estado === 'Se presentó'), presCol), tab('Ventas', ventasF('Setting'), C.venta)]
      : [tab('Clics', L.clics, C.clic), tab('Entraron', L.clics.filter((c) => c.entro === 'Sí'), C.clic),
        tab('Agendas', ag, C.agenda), tab('Presentes', ag.filter((a) => a.estado === 'Se presentó'), presCol), tab('Ventas', ventasF('Workshop'), C.venta)];
    return { titulo: `${e.titulo} › ${p.l}`, valor: miles(p.n),
      formula: `costo de cada uno = ${$(e.gasto)} de gasto ÷ ${miles(p.n)} = ${$2(e.gasto / p.n)}`, tabs: listas, inicial: i };
  }

  function clave(k) {
    const c = D.claves.find((x) => x.k === k);
    const v = L.ventas.filter((x) => x.origen === k), nc = suma(v, 'monto');
    return { titulo: `Palabra clave ${k}`, valor: `${String(c.roas).replace('.', ',')}x`,
      formula: `ROAS = ${$(nc)} New Cash ÷ ${$(nc / c.roas)} de gasto · ${$2(c.cAgenda)} por agenda`,
      tabs: [tab('Agendas', L.agendas.filter((a) => a.origen === k), C.agenda), tab('Ventas', v, C.venta),
        tab('Leads', L.leads.filter((l) => l.palabra === k), C.lead)] };
  }

  function tipoTaller(t) {
    const d = D.frioCaliente[t === 'frio' ? 0 : 1];
    const v = L.ventas.filter((x) => x.tipoTaller === t), ag = L.agendas.filter((a) => a.tipoTaller === t);
    return { titulo: `Talleres ${d.l.toLowerCase()}`, valor: `${String(d.roas).replace('.', ',')}x`,
      formula: `ROAS = ${$(suma(v, 'monto'))} ÷ ${$(d.inv)} de inversión · show ${pct(ag.filter((a) => a.estado === 'Se presentó').length, ag.length)}`,
      tabs: [tab('Agendas', ag, C.agenda), tab('Ventas', v, C.venta)] };
  }

  function conjunto(i) {
    const c = D.conjuntos[i];
    const ent = Array.from({ length: c.entraron }, () => ({ fecha: L.dia(10, 18), persona: L.persona(), telefono: '+57 ••• ' + (1000 + i * 37),
      conjunto: c.c, entro: 'Sí' }));
    const ag = ent.slice(0, c.agendas).map((p, j) => ({ fecha: p.fecha, lead: p.persona, fuente: 'Workshop', origen: 'Taller 21/11 · frío',
      setter: '—', closer: L.pick(L.CLOSERS), estado: j < c.ventas ? 'Se presentó' : L.pick(['Se presentó', 'No show', 'Canceló']), venta: null }));
    const montos = L.reparto(c.ventas, c.ventas * 760);
    ag.slice(0, c.ventas).forEach((a, j) => { a.venta = montos[j]; });
    return { titulo: c.c, valor: `${c.entraron} adentro`, formula: c.cAgenda ? `$ por agenda = gasto del conjunto ÷ ${c.agendas} agendas = ${$(c.cAgenda)}` : 'sin gasto propio: entraron por el grupo general',
      tabs: [tab('Entraron al grupo', ent, C.clic), tab('Agendas', ag, C.agenda)] };
  }

  // Vista de hoy
  const cuotas = L.cobros.filter((c) => !c.concepto.startsWith('Venta nueva'));
  const hoy = {
    estado: (e) => ({ titulo: `Agendas › ${e}`, valor: String(L.agendas.filter((a) => a.estado === e).length), formula: 'agendas del período por fecha de alta',
      tabs: [tab(e, L.agendas.filter((a) => a.estado === e), C.agenda)] }),
    hemb: (i) => [
      { titulo: 'Agendas', valor: String(L.agendas.length), formula: 'todas las agendas del período', tabs: [tab('Agendas', L.agendas, C.agenda)] },
      { titulo: 'Con resultado', valor: String(conResultado.length), formula: 'se presentó, no show, canceló o reprogramó', tabs: [tab('Con resultado', conResultado, C.agenda)] },
      { titulo: 'Se presentó', valor: String(presentes.length), formula: 'agendas con estado Se presentó', tabs: [tab('Presentes', presentes, presCol)] },
      kpis.newcash][i],
    showup: { titulo: 'Show up', valor: pct(presentes.length, conResultado.length), formula: `${presentes.length} presentes ÷ ${conResultado.length} con resultado`,
      tabs: [tab('Con resultado', conResultado, C.agenda)] },
    canal: (f) => ({ titulo: `Close rate › ${f}`, valor: pct(ventasF(f).length, agendasF(f).filter((a) => a.estado === 'Se presentó').length),
      formula: `${ventasF(f).length} ventas ÷ ${agendasF(f).filter((a) => a.estado === 'Se presentó').length} presentes`,
      tabs: [tab('Presentes', agendasF(f).filter((a) => a.estado === 'Se presentó'), presCol), tab('Ventas', ventasF(f), C.venta)] }),
    cash: { titulo: 'Cash collected', valor: $(suma(L.cobros, 'monto')), formula: `${$(totalNC)} de ventas nuevas + ${$(suma(cuotas, 'monto'))} de cuotas, renovaciones y upsells`,
      tabs: [tab('Todos los cobros', L.cobros, C.cobro), tab('Ventas nuevas', L.cobros.filter((c) => c.concepto.startsWith('Venta nueva')), C.cobro), tab('Cuotas y otros', cuotas, C.cobro)] },
    ticket: { titulo: 'Ticket promedio', valor: $(totalNC / L.ventas.length), formula: `${$(totalNC)} ÷ ${L.ventas.length} ventas nuevas`, tabs: [tab('Ventas nuevas', L.ventas, C.venta)] },
    fuente: (f) => ({ titulo: `Ingresos › ${f}`, valor: $(suma(L.cobros.filter((c) => c.fuente === f), 'monto')), formula: 'todo lo cobrado del período de clientes de la fuente',
      tabs: [tab('Cobros', L.cobros.filter((c) => c.fuente === f), C.cobro), tab('Ventas nuevas', ventasF(f), C.venta)] }),
    ptype: (t) => { const f = t === 'Cuotas' ? cuotas : L.cobros.filter((c) => c.concepto === `Venta nueva · ${t.toLowerCase()}`);
      return { titulo: `Payment types › ${t}`, valor: $(suma(f, 'monto')), formula: `${f.length} pagos del período`, tabs: [tab(t, f, C.cobro)] }; },
    prog: (p) => { const v = L.ventas.filter((x) => x.programa === p);
      return { titulo: `Programa ${p}`, valor: $(suma(v, 'monto')), formula: `${v.length} ventas nuevas del programa`, tabs: [tab('Ventas', v, C.venta)] }; },
    senas: { titulo: 'Señas sin completar', valor: String(L.senas.length), formula: `${$(suma(L.senas, 'falta'))} por cobrar`, tabs: [tab('Señas', L.senas, C.sena)] },
  };

  // `clave` del data-ver: «kpi:cac», «emb:setting:2», «clave:ENARM», «hoy:canal:Setting»…
  window.CATALOGO = {
    ver(id) {
      const [a, b, c] = id.split(':');
      if (a === 'kpi') return kpis[b];
      if (a === 'emb') return embudo(b, +c);
      if (a === 'clave') return clave(b);
      if (a === 'tipo') return tipoTaller(b);
      if (a === 'conj') return conjunto(+b);
      if (a === 'hoy') { const h = hoy[b]; return typeof h === 'function' ? h(c === undefined ? c : isNaN(c) ? c : +c) : h; }
      return null;
    },
    programas: () => ['AL', 'RR', 'SI'].map((p) => { const v = L.ventas.filter((x) => x.programa === p); return [p, v.length, $(suma(v, 'monto'))]; }),
  };
})();
