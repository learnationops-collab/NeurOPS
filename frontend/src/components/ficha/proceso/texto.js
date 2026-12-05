// Texto del guion: normalizar, unir, pasar a voseo y llenar los [huecos] con lo que el lead ya dijo.
// Un valor que sale de lo que dijo va marcado (`M`) para que la vista lo resalte.

export const nrm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const clean = (t) => String(t || '').trim().replace(/[.\s]+$/, '');
export const low1 = (t) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t);
export const joinY = (a) => (a.length < 2 ? (a[0] || '') : `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}`);

const INI = '\u0001';
const FIN = '\u0002';
/** Marca un valor que sale de lo que dijo el lead. */
export const M = (v) => `${INI}${v}${FIN}`;
/** El texto partido en trozos `{t, marca}` para dibujarlo. */
export const trozos = (texto) => String(texto || '').split(/(\u0001[^\u0002]*\u0002)/).filter(Boolean)
  .map((p) => (p.charCodeAt(0) === 1 ? { t: p.slice(1, -1), marca: true } : { t: p, marca: false }));
export const sinMarcas = (texto) => String(texto || '').replace(/[\u0001\u0002]/g, '');

const VOS = [[/\bquiero\b/g, 'querés'], [/\bquisiera\b/g, 'quisieras'], [/\bmis\b/g, 'tus'], [/\bmi\b/g, 'tu'], [/\bme\b/g, 'te'],
  [/\bestoy\b/g, 'estás'], [/\btengo\b/g, 'tenés'], [/\bpuedo\b/g, 'podés'], [/\bsoy\b/g, 'sos'], [/\bnecesito\b/g, 'necesitás'],
  [/\bvoy\b/g, 'vas'], [/\bconmigo\b/g, 'con vos'], [/\byo\b/g, 'vos'], [/\bhago\b/g, 'hacés'], [/\bsiento\b/g, 'sentís'],
  [/\bbusco\b/g, 'buscás'], [/\bveo\b/g, 'ves']];
/** Lo que dijo en primera persona, dicho de vuelta en voseo («quiero estar con mi familia» → «querés estar con tu familia»). */
export const toVos = (t) => {
  let x = clean(t);
  x = x.charAt(0).toLowerCase() + x.slice(1);
  VOS.forEach(([r, v]) => { x = x.replace(r, v); });
  return x;
};
export const nucleo = (t) => toVos(t).replace(/^(y |pero )/, '').replace(/^(querés|quisieras|te gustaría|buscás)\s+/, '');

export const hash = (t) => {
  let h = 5381;
  for (let i = 0; i < t.length; i += 1) h = ((h << 5) + h + t.charCodeAt(i)) | 0; // eslint-disable-line no-bitwise
  return (h >>> 0).toString(36); // eslint-disable-line no-bitwise
};

// --- Números: duraciones, horas, minutos, días y veces ------------------------------------------

export const NUMEROS = {
  dur: { u: [['m', 'mes', 'meses'], ['a', 'año', 'años']], d: 'a', q: [[6, 'm'], [1, 'a'], [2, 'a'], [3, 'a'], [5, 'a']], max: 60 },
  hrs: { u: [['d', 'hora por día', 'horas por día'], ['s', 'hora por semana', 'horas por semana']], d: 'd', q: [[1, 'd'], [2, 'd'], [3, 'd'], [4, 'd'], [6, 'd']], max: 80 },
  min: { u: [['n', 'minuto', 'minutos'], ['h', 'hora', 'horas']], d: 'n', q: [[15, 'n'], [30, 'n'], [45, 'n'], [1, 'h'], [2, 'h']], max: 300 },
  dias: { u: [['d', 'día por semana', 'días por semana']], d: 'd', q: [[1, 'd'], [2, 'd'], [3, 'd'], [5, 'd'], [7, 'd']], max: 7 },
  veces: { u: [['v', 'vez', 'veces']], d: 'v', q: [[1, 'v'], [2, 'v'], [3, 'v'], [5, 'v']], max: 50 },
};

/** Qué tipo de número pide la pregunta, o null si es de texto. */
export const tipoNumero = (pregunta) => {
  const x = nrm(sinMarcas(pregunta));
  if (/cuantas horas|horas reales|horas por (dia|semana)|horas al dia/.test(x)) return 'hrs';
  if (/tiempo seguido|cuantos minutos/.test(x)) return 'min';
  if (/cuantos dias|dias (por|a la) semana/.test(x)) return 'dias';
  if (/cuantas veces/.test(x)) return 'veces';
  if (/hace cuanto|cuanto tiempo|cuantos (meses|anos)/.test(x)) return 'dur';
  return null;
};
export const textoNumero = (n, u, tipo = 'dur') => {
  const K = NUMEROS[tipo];
  const x = K.u.find((z) => z[0] === u) || K.u[0];
  return `${n} ${n === 1 ? x[1] : x[2]}`;
};
export const leerNumero = (valor, tipo = 'dur') => {
  const K = NUMEROS[tipo];
  const m = String(valor || '').match(/^(\d+)\s+(.+)$/);
  if (!m) return null;
  const x = K.u.find((z) => m[2].trim() === z[1] || m[2].trim() === z[2]);
  return x ? { n: +m[1], u: x[0] } : null;
};

// --- Los [huecos] del guion ------------------------------------------------------------------

// Rótulo del hueco → la respuesta que lo llena.
export const MAPA_HUECOS = {
  'tiempo intentando': 'tiempo_sol', 'tiempo con el problema': 'tiempo_prob', nombre: 'nombre', fecha: 'fecha_examen',
  'fecha de examen': 'fecha_examen', puntaje: 'puntaje', 'sus palabras': 'palabras', 'años de médico': 'graduado',
  validación: 'validacion', especialidad: 'especialidad', 'objetivo tangible': 'objetivo', objetivo: 'objetivo',
  'deseo o alegría': 'objetivo', 'objetivo emocional, en sus palabras': 'emocional', 'objetivo emocional': 'emocional',
  'lo que dijo': 'emocional', objeción: 'objecion', tiempo: 'tiempo', problema: 'problema', 'metas que marcó': 'problema',
  'lo que nombró': 'metodo', 'lo que usó': 'ayuda', 'lo que más le pesa': 'pesa', 'lo de placer futuro': 'placer',
};
export const DURACIONES = ['graduado', 'tiempo', 'tiempo_prob', 'tiempo_sol'];
// Las respuestas que se leen como «sus palabras», en el orden del guion.
export const PALABRAS = ['emocional', 'a_aclarar', 'a_concretar', 'a_origen', 'a_motor'];

/**
 * Llena los [huecos] de un texto. `valorDe(clave, pieza)` da {v, adivinado} o null. Los que no se saben quedan
 * con el corchete (la vista los pinta como hueco). Devuelve el texto con los valores marcados.
 */
export function llenarHuecos(texto, valorDe, pieza) {
  return String(texto || '').replace(/\[([^\]]+)\]/g, (todo, rotulo) => {
    const clave = MAPA_HUECOS[rotulo.trim().toLowerCase()];
    const r = clave ? valorDe(clave, pieza) : null;
    if (!r?.v) return `\u0003${rotulo}\u0004`;
    let v = clean(r.v);
    if (['problema', 'objecion', 'metodo'].includes(clave) && !/^[A-ZÁÉÍÓÚ]{2}/.test(v)) v = low1(v);
    return r.adivinado ? `\u0005${v}\u0006` : M(v);
  });
}

/** Los trozos de un texto ya llenado: `marca` (lo dijo), `hueco` (falta) o `adivinado` (sugerido). */
export const trozosConHuecos = (texto) => String(texto || '')
  .split(/(\u0001[^\u0002]*\u0002|\u0003[^\u0004]*\u0004|\u0005[^\u0006]*\u0006)/).filter(Boolean)
  .map((p) => {
    const c = p.charCodeAt(0);
    if (c === 1) return { t: p.slice(1, -1), tipo: 'marca' };
    if (c === 3) return { t: p.slice(1, -1), tipo: 'hueco' };
    if (c === 5) return { t: p.slice(1, -1), tipo: 'adivinado' };
    return { t: p, tipo: 'texto' };
  });
export const textoPlano = (texto) => String(texto || '').replace(/\u0003([^\u0004]*)\u0004/g, '[$1]')
  .replace(/[\u0001\u0002\u0005\u0006]/g, '');
