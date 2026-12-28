// Totales reales de producción, 01 al 27/12/2026 (leídos el 28/12). Personas, reportes y casos: inventados.
const FUENTES = [
  { n: 'Setting', gasto: 3429, leads: 3649, agendas: 104, ventas: 15, cash: 9738, roas: 2.84 },
  { n: 'Workshop', gasto: 1160, leads: 972, agendas: 70, ventas: 11, cash: 7840, roas: 6.76 },
];
const PROGRAMAS = [
  { n: 'Residency Roadmap', ventas: 21, nc: 13711, ct: 17055, ticket: 774, ltv: 864, ltvTip: '$322.277 cobrado ÷ 373 clientes', pct: 39.9, pctTip: '$16.245 cobrado ÷ $40.700 acordado' },
  { n: 'Ace Learners', ventas: 2, nc: 909, ct: 1244, ticket: 475, ltv: 355, ltvTip: '$68.480 cobrado ÷ 193 clientes', pct: 50, pctTip: '$500 cobrado ÷ $1.000 acordado' },
  { n: 'Specialist Initiative', ventas: 0, nc: 0, ct: 0, ticket: null, ltv: 1470, ltvTip: '$17.634 cobrado ÷ 12 clientes', pct: null },
  { n: 'Otros y sin programa', ventas: 4, nc: 1719, ct: 1719, ticket: 449, ltv: null, pct: null },
];
const PROGRAMAS_TOTAL = { n: 'Total', ventas: 27, nc: 16339, ct: 20017, ticket: 701, ltv: null, pct: null };
const SEGMENTOS = [
  { n: 'A', c: '--ln-success', agendas: 34, pct: 32.7, gasto: 1121, leads: 24, ventas: 10, nc: 6953, comp: 9, cac: 125, roas: 6.2 },
  { n: 'B', c: '--ln-info', agendas: 25, pct: 24, gasto: 824, leads: 15, ventas: 2, nc: 993, comp: 2, cac: 412, roas: 1.2 },
  { n: 'C', c: '--ln-warning', agendas: 17, pct: 16.3, gasto: 561, leads: 14, ventas: 0, nc: 0, comp: 0, cac: null, roas: 0 },
  { n: 'D', c: '--ln-danger', agendas: 28, pct: 26.9, gasto: 923, leads: 27, ventas: 3, nc: 858, comp: 3, cac: 308, roas: 0.93 },
];
const SEGMENTOS_TOTAL = { n: 'Total de Setting', agendas: 104, gasto: 3429, leads: 3649, ventas: 15, nc: 8804, comp: 14, cac: 245, roas: 2.57 };
const DEMORA = { conDato: 78, agendas: 104, mediana: '2,5 días', ventana: 64, tramos: [['Mismo día o al otro', 29], ['2 a 3 días', 19], ['4 a 7 días', 16], ['8 a 14 días', 13], ['Más de 14 días', 1]] };

const REPORTES = [
  { id: 1, dia: 'Domingo 27 de diciembre', p: 'Tomás Vega', rol: 'closer', res: [['llamadas', 5], ['se presentaron', 4], ['ventas', 1], ['cobrado', '$650']], det: [['Cupos', 6], ['Confirmaciones', 5], ['No show', 1], ['Reagendadas', 0], ['Seguimientos', 9]], txt: 'Dos llamadas quedaron para definir el martes.' },
  { id: 2, dia: 'Domingo 27 de diciembre', p: 'Lucía Mora', rol: 'setter', res: [['conversaciones', 48], ['calificados', 6], ['agendas', 4]], det: [['Anuncios', 31], ['Inbound', 12], ['Seguimiento', 5], ['Segunda agenda', 1]], txt: 'Mucho lead sin título todavía; lo pasé a seguimiento.' },
  { id: 3, dia: 'Domingo 27 de diciembre', p: 'Bruno Díaz', rol: 'closer', falta: true },
  { id: 4, dia: 'Sábado 26 de diciembre', p: 'Bruno Díaz', rol: 'closer', tarde: 'Llegó el 27/12', res: [['llamadas', 4], ['se presentaron', 2], ['ventas', 0], ['cobrado', '$0']], det: [['Cupos', 5], ['Confirmaciones', 4], ['No show', 2], ['Reagendadas', 1], ['Seguimientos', 6]], txt: 'Los dos no show eran de workshop.' },
  { id: 5, dia: 'Sábado 26 de diciembre', p: 'Lucía Mora', rol: 'setter', res: [['conversaciones', 39], ['calificados', 5], ['agendas', 3]], det: [['Anuncios', 26], ['Inbound', 9], ['Seguimiento', 4], ['Segunda agenda', 0]], txt: '' },
];
const CLIENTES = [
  { n: 'Camila Ortega', prog: 'Residency Roadmap', closer: 'Tomás Vega', dia: '27/12', pagado: 650, tip: 'Seña $150 · 22/12\nPrimer pago $500 · 27/12', acordado: 1500, cuota: '$425 · 27/01', nuevo: true },
  { n: 'Julián Paredes', prog: 'Residency Roadmap', closer: 'Bruno Díaz', dia: '23/12', pagado: 1200, tip: 'Pago completo $1.200 · 23/12', acordado: 1200, cuota: null, nuevo: true },
  { n: 'Renata Solís', prog: 'English Lab', closer: 'Tomás Vega', dia: '18/12', pagado: 300, tip: 'Primer pago $300 · 18/12', acordado: 900, cuota: '$300 · 18/01', nuevo: true },
  { n: 'Diego Fuentes', prog: 'Ace Learners', closer: 'Bruno Díaz', dia: '09/12', pagado: 500, tip: 'Primer pago $500 · 09/12', acordado: 1000, cuota: '$500 · 09/01', nuevo: true },
  { n: 'Valeria Núñez', prog: 'Residency Roadmap', closer: 'Tomás Vega', dia: '14/10', pagado: 900, tip: 'Primer pago $500 · 14/10\nCuota $400 · 14/11', acordado: 1300, cuota: '$400 · 14/12', vencida: true },
];
const CASOS = [
  { id: 1, tipo: 'anuncio', p: 'Camila Ortega', que: 'Venta sin anuncio', de: 'Primer pago 27/12 · Tomás Vega', monto: 650, pistas: [['ROADMAP', 'Escribió esta palabra el 12/12'], ['RESIDENCIA', 'Escribió esta palabra el 03/11']] },
  { id: 2, tipo: 'anuncio', p: 'Mateo Ríos', que: 'Agenda sin anuncio', de: 'Agendó el 26/12 · Lucía Mora', monto: null, pistas: [['MATCH', 'Escribió esta palabra el 24/12']] },
  { id: 3, tipo: 'anuncio', p: 'Paola Quiroga', que: 'Agenda sin anuncio', de: 'Agendó el 22/12 · Lucía Mora', monto: null, pistas: [] },
  { id: 4, tipo: 'pago', p: 'Valeria Núñez', que: 'Cuota vencida sin respuesta', de: 'Vencía el 14/12 · Tomás Vega', monto: 400 },
  { id: 5, tipo: 'pago', p: 'Ignacio Leal', que: 'Cobro sin venta', de: 'Pago del 11/12', monto: 300 },
];
