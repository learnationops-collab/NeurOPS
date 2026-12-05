// Registros inventados de los que salen todas las cifras del mockup: cada lista suma exacto su cifra.
// Semilla fija, así cada vez que se abre el mockup salen los mismos nombres.
(function () {
  const D = window.DATOS;
  let s = 20261203;
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const mezclar = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const NOM = ['Camila', 'Andrés', 'Sofía', 'Mateo', 'Valeria', 'Diego', 'Daniela', 'Sebastián', 'Mariana', 'Felipe', 'Gabriela', 'Nicolás',
    'Paula', 'Julián', 'Carolina', 'Esteban', 'Laura', 'Rodrigo', 'Natalia', 'Iván', 'Juliana', 'Hernán', 'Ximena', 'Óscar', 'Lorena', 'Bruno'];
  const APE = ['Restrepo', 'Paredes', 'Salinas', 'Montoya', 'Cárdenas', 'Villalba', 'Ortega', 'Benítez', 'Aguilar', 'Duarte', 'Peralta',
    'Navarro', 'Zambrano', 'Rincón', 'Escobar', 'Figueroa', 'Toledo', 'Medina', 'Arce', 'Quintana', 'Leiva', 'Pacheco'];
  const persona = () => `${pick(NOM)} ${pick(APE)}`;
  const SETTERS = ['Lucía Varela', 'Tomás Ibarra', 'Renata Quiroga'];
  const CLOSERS = ['Joaquín Ferrer', 'Valentina Ríos', 'Martín Sosa'];
  const dia = (desde = 0, hasta = 29) => new Date(2026, 10, 3 + desde + Math.floor(rnd() * (hasta - desde + 1)));
  const programa = () => { const r = rnd(); return r < 0.62 ? 'AL' : r < 0.86 ? 'RR' : 'SI'; };

  // n montos enteros que suman exacto `total`.
  function reparto(n, total) {
    if (!n) return [];
    const w = Array.from({ length: n }, () => 0.55 + rnd());
    const sw = w.reduce((a, b) => a + b, 0);
    const m = w.map((x) => Math.round((total * x) / sw));
    m[n - 1] += total - m.reduce((a, b) => a + b, 0);
    return m;
  }
  // Reparte etiquetas según sus cantidades y las mezcla.
  const bolsa = (pares) => mezclar(pares.flatMap(([k, n]) => Array(n).fill(k)));

  // ---- Ventas nuevas (38): por fuente y tipo de pago, como Payment types e Ingresos por fuente.
  const TALLERES = { frio: ['Taller 07/11 · frío', 'Taller 21/11 · frío'], caliente: ['Taller 14/11 · caliente'] };
  const palabras = bolsa(D.claves.map((c) => [c.k, c.ventas]));
  const tiposW = bolsa([['frio', 4], ['caliente', 5]]);
  const ventas = [];
  [['Setting', 'Pago completo', 16, 15200], ['Setting', 'Pago parcial', 13, 6340],
    ['Workshop', 'Pago completo', 6, 4600], ['Workshop', 'Pago parcial', 3, 2810]].forEach(([fuente, tipo, n, total]) =>
    reparto(n, total).forEach((monto) => {
      const t = fuente === 'Workshop' ? tiposW.pop() : null;
      ventas.push({ fecha: dia(), cliente: persona(), fuente, tipo, monto, programa: programa(), closer: pick(CLOSERS),
        origen: fuente === 'Setting' ? palabras.pop() : pick(TALLERES[t]), tipoTaller: t,
        setter: fuente === 'Setting' ? pick(SETTERS) : '—' });
    }));

  // ---- Agendas (338): las de cada venta, presentes; después el resto con su estado.
  const agendas = [];
  const deVenta = (v) => ({ fecha: new Date(v.fecha - 86400000 * (1 + Math.floor(rnd() * 4))), lead: v.cliente, fuente: v.fuente,
    origen: v.origen, tipoTaller: v.tipoTaller, setter: v.setter, closer: v.closer, estado: 'Se presentó', venta: v.monto });
  const nueva = (fuente, origen, tipoTaller) => ({ fecha: dia(), lead: persona(), fuente, origen, tipoTaller,
    setter: fuente === 'Setting' ? pick(SETTERS) : '—', closer: pick(CLOSERS), estado: null, venta: null });
  D.claves.forEach((c) => {
    ventas.filter((v) => v.origen === c.k).forEach((v) => agendas.push(deVenta(v)));
    for (let i = c.ventas; i < c.agendas; i++) agendas.push(nueva('Setting', c.k));
  });
  [['frio', 34, 22], ['caliente', 27, 22]].forEach(([t, n, presentes]) => {
    const propias = ventas.filter((v) => v.tipoTaller === t).map(deVenta);
    const resto = Array.from({ length: n - propias.length }, () => nueva('Workshop', pick(TALLERES[t]), t));
    resto.slice(0, presentes - propias.length).forEach((a) => { a.estado = 'Se presentó'; });
    agendas.push(...propias, ...resto);
  });
  mezclar(agendas.filter((a) => a.fuente === 'Setting' && !a.estado)).slice(0, 115).forEach((a) => { a.estado = 'Se presentó'; });
  for (let i = 0; i < 65; i++) agendas.push(nueva('Otras', pick(['VSL', 'Referido', 'Momentum', 'Directa'])));
  const estados = bolsa([['No show', 52], ['Canceló', 21], ['Reprogramó', 17], ['Aún no ocurren', 34], ['Sin reportar', 9],
    ['Descalificadas', 11], ['En espera', 6]]);
  agendas.filter((a) => !a.estado).forEach((a) => { a.estado = estados.pop(); });
  agendas.sort((a, b) => b.fecha - a.fecha);
  const CON_RESULTADO = ['Se presentó', 'No show', 'Canceló', 'Reprogramó'];

  // ---- Leads de Setting (2.180) y clics de Workshop (410).
  const leads = [];
  let califTotal = 0;
  const califs = D.claves.map((c) => Math.round((c.leads * c.calif) / 100));
  califs[califs.length - 1] += 894 - califs.reduce((a, b) => a + b, 0);
  D.claves.forEach((c, ci) => {
    const conAgenda = agendas.filter((a) => a.origen === c.k);
    for (let i = 0; i < c.leads; i++) {
      const ag = conAgenda[i];
      const calif = i < califs[ci];
      leads.push({ fecha: ag ? ag.fecha : dia(), nombre: ag ? ag.lead : persona(), palabra: c.k, calificado: calif ? 'Sí' : 'No',
        estado: ag ? 'Agendó' : calif ? 'Calificado, sin agenda' : pick(['No calificado', 'Sin respuesta', 'En conversación']) });
    }
    califTotal += califs[ci];
  });
  leads.sort((a, b) => b.fecha - a.fecha);
  const CONJ = ['CG1 · Procrastinación', 'CG2 · Retención', 'CG3 · Trabajo y estudio'];
  const clics = Array.from({ length: 410 }, (_, i) => ({ fecha: dia(), persona: i < 287 ? persona() : 'Anónimo (no entró)',
    conjunto: pick(CONJ), entro: i < 287 ? 'Sí' : 'No', telefono: i < 287 ? `+57 ••• ${1000 + Math.floor(rnd() * 8999)}` : '—' }))
    .sort((a, b) => b.fecha - a.fecha);

  // ---- Cobros (41.380): ventas nuevas + cuotas, renovaciones y upsells.
  const cobros = ventas.map((v) => ({ fecha: v.fecha, cliente: v.cliente, concepto: `Venta nueva · ${v.tipo.toLowerCase()}`,
    fuente: v.fuente, programa: v.programa, monto: v.monto }));
  [['Setting', 14, 8330], ['Workshop', 3, 1710], ['Otras', 5, 2390]].forEach(([fuente, n, total]) =>
    reparto(n, total).forEach((monto) => cobros.push({ fecha: dia(), cliente: persona(), fuente, programa: programa(), monto,
      concepto: pick(fuente === 'Otras' ? ['Renovación', 'Upsell', 'Cuota'] : ['Cuota 2 de 3', 'Cuota 3 de 3', 'Cuota 2 de 4']) })));
  cobros.sort((a, b) => b.fecha - a.fecha);

  // ---- Lo demás: LTV, costo por resultado por día, señas, conjuntos del taller 21/11.
  const extras = reparto(38, 47120 - 28950);
  const clientes = ventas.map((v, i) => ({ cliente: v.cliente, primera: v.fecha, fuente: v.fuente, programa: v.programa,
    cobrado: v.monto + extras[i] })).sort((a, b) => b.cobrado - a.cobrado);
  const gastoDia = reparto(30, 4400), resDia = reparto(30, 4490);
  const dias = gastoDia.map((g, i) => ({ fecha: new Date(2026, 10, 3 + i), gasto: g, resultados: resDia[i], costo: g / resDia[i] })).reverse();
  const senas = reparto(7, 2100).map((falta) => ({ fecha: dia(), cliente: persona(), sena: 100 + Math.round(rnd() * 3) * 50, falta,
    closer: pick(CLOSERS) }));

  window.LISTAS = { ventas, agendas, leads, clics, cobros, clientes, dias, senas, CON_RESULTADO, califTotal, persona, pick, reparto, dia, CLOSERS };
})();
