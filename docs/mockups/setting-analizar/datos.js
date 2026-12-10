// Mockup · Setting › Analizar. Cifras reales del 02 al 08/12/2026 (Work en producción y Meta Ads); segmentos del 25/10 al 08/12.
const D = {
  meta: { conversaciones: 1096, clic: 954, vista: 129, web: 11, sinRepartir: 2, gasto: 1073.76 },
  work: { conversaciones: 1089, sinHistoria: 971, historia: 118, sinFlujo: 150, manychat: 84, foto: 22, otroTexto: 44 },
  setting: { entrantes: 849, sinRespuesta: 185, conversando: 36, cualificados: 317, descalificados: 311, agendas: 34, ventas: 3,
    gasto: 1062.47, newCash: 1567.53 },
  setters: { entrantes: 793, cualificados: 293 },
  dias: { fechas: ['02', '03', '04', '05', '06', '07', '08'], meta: [133, 146, 164, 141, 177, 168, 167], work: [121, 123, 168, 131, 156, 165, 225] },
};

// Por palabra clave. clic/vista: lo que Meta le atribuye a sus anuncios; conv: conversaciones nuevas que escribieron la palabra.
const CLAVES = [
  { k: 'GUARDIA', activos: '5 de 6', clic: 435, vista: 58, conv: 346, entrantes: 361, cal: 147, desc: 140, agendas: 10, ventas: 1, gasto: 425.69, newCash: 454.81,
    resp: [['Estudiante', 95], ['Otra cosa', 19], ['No respondió', 11], ['Médico graduado', 8], ['Repitió la palabra', 7]], paises: [['Colombia', 4], ['México', 4], ['Ecuador', 2]] },
  { k: 'CEREBRO', activos: '2 de 7', clic: 321, vista: 37, conv: 292, entrantes: 300, cal: 100, desc: 113, agendas: 6, ventas: 1, gasto: 294.50, newCash: 682.21,
    resp: [['Estudiante', 85], ['Otra cosa', 21], ['Médico graduado', 4], ['No respondió', 3]], paises: [['México', 2], ['Ecuador', 2], ['Perú', 1], ['Colombia', 1]] },
  { k: 'BOTELLA', activos: '2 de 6', clic: 122, vista: 20, conv: 117, entrantes: 122, cal: 33, desc: 52, agendas: 6, ventas: 0, gasto: 142.12, newCash: 0,
    resp: [['Estudiante', 25], ['Otra cosa', 17], ['Repitió la palabra', 3], ['Médico graduado', 3], ['No respondió', 3], ['Otra carrera', 1]], paises: [['Ecuador', 2], ['Colombia', 2], ['México', 1], ['Otro', 1]] },
  { k: 'MEMORY', activos: '3 de 12', clic: 67, vista: 12, conv: 49, entrantes: 49, cal: 30, desc: 2, agendas: 7, ventas: 0, gasto: 189.63, landings: 68.60, newCash: 0,
    resp: [['Estudiante', 1], ['Médico graduado', 1]], paises: [['EE. UU.', 6], ['Ecuador', 1]] },
  { k: 'APROBADO', activos: '0 de 2', pausada: true, clic: 3, vista: 1, conv: 3, entrantes: 3, cal: 1, desc: 0, agendas: 0, ventas: 0, gasto: 10.53, newCash: 0, resp: [], paises: [] },
  { k: 'COMPETENCIA', activos: '1 de 1', sinPalabra: true, clic: 6, vista: 1, conv: 0, entrantes: 0, cal: 0, desc: 0, agendas: 0, ventas: 0, gasto: 0, gastoMeta: 11.27, newCash: 0, resp: [], paises: [] },
  { k: 'Otras, sin gasto', otras: true, detalle: 'CURSO GRATUITO, OBTENER GUIA, RETENER, OLVIDO, GANAS…', clic: 0, vista: 0, conv: 14, entrantes: 14, cal: 6, desc: 4, agendas: 5, ventas: 1, gasto: 0, newCash: 430.51, resp: [], paises: [] },
];

const RESPUESTAS = [['Estudiante', 208, 'var(--brand)'], ['Otra cosa', 59, 'var(--idle)'], ['No respondió', 17, 'var(--idle)'],
  ['Médico graduado', 16, 'var(--info)'], ['Repitió la palabra', 10, 'var(--idle)'], ['Otra carrera', 1, 'var(--warning)']];
const QUIEN = { apertura: 258, setter: 53 };

// Agendas de Setting por el prefijo del WhatsApp: [país, bandera, agendas, se presentaron, no show, canceladas].
const PAISES = [['Ecuador', '🇪🇨', 8, 5, 2, 1], ['Colombia', '🇨🇴', 7, 5, 0, 1], ['México', '🇲🇽', 7, 2, 3, 1], ['EE. UU.', '🇺🇸', 6, 4, 1, 0],
  ['Perú', '🇵🇪', 2, 1, 0, 0], ['Bolivia', '🇧🇴', 1, 1, 0, 0], ['Otro', '🌐', 3, 3, 0, 0]];

// Segmentos, todas las fuentes: [letra, agendas, se presentaron, ventas, color].
const SEGS = [['A', 88, 50, 11, 'var(--success)'], ['B', 77, 52, 2, 'var(--info)'], ['C', 32, 12, 1, 'var(--warning)'], ['D', 101, 51, 2, 'var(--brand)']];

const COPY = {
  GUARDIA: 'Si te faltan entre 4 y 12 meses para tu examen de residencia, resumir y resaltar no es la forma de retener lo que estudias.\n\nDoy una clase gratis para 100 médicos donde explico cómo estudiar con estrategias para retener arriba del 90% de lo que lees.\n\nEscribe GUARDIA o toca el botón y te paso el link por mensaje.',
  BOTELLA: 'Si estás preparando tu examen de residencia y sentís que lo que estudiás no se queda, el problema no son las horas, es cómo estudiás.\n\nResaltar, subrayar y resumir están entre las técnicas con peor resultado para retener.\n\nEscribí BOTELLA o tocá el botón y te cuento por mensaje qué cambiaría en tu forma de estudiar.',
  MEMORY: 'Si vas a rendir el Step 1 o el Step 2, resumir y resaltar no es la forma de retener lo que el Uworld.\n\nDa una clase gratis para 100 médicos donde se explica cómo estudiar con estrategias para retener arriba del 90% de todo lo que estudias.\n\nEscribe MEMORY o toca el botón y te paso el link por mensaje.',
};
COPY.CEREBRO = COPY.GUARDIA.replace('GUARDIA', 'CEREBRO');
COPY.APROBADO = COPY.BOTELLA.replace('BOTELLA', 'APROBADO');

const PERSONAS = ['Valentina R.', 'Diego M.', 'Camila S.', 'Andrés P.', 'Lucía G.', 'Mateo F.', 'Sofía L.', 'Julián C.'];
const SETTERS = ['Elias', 'Paula', 'Marlon'];
