// El lector en vivo del proceso: lee lo que el closer anota (y lo que Work ya sabía del lead) y saca dolores,
// alegrías, problemas, intentos y objeciones, con la etapa donde conviene repreguntar. Funciones puras sobre el
// estado del proceso (`st` = {c, f, nd, ia, cl}) y el contexto de Work (`ctx`, de `contexto.js`).
import { AYUDAS, AYUDA_RE, OBJECIONES, CLAVES_OBJECION, PALABRAS_CLAVE } from './catalogos';
import { DONDE_CLAVE, TITULO_ETAPA } from './guion';
import { DURACIONES, PALABRAS, clean, hash, low1, nrm, toVos } from './texto';

export const lista = (v) => String(v || '').split('|').filter(Boolean);
export const objSel = (st) => lista(st.f.obj_sel);
export const ayuSel = (st) => lista(st.f.ayuda_usado);

const ETIQUETA_DUR = { graduado: 'Años de médico general', tiempo: 'Hace cuánto lo siente', tiempo_prob: 'Hace cuánto vive estos problemas', tiempo_sol: 'Hace cuánto intenta solucionarlo' };
const SIN_LECTURA = /^(rfa_|validacion|puntaje|fx_|obj_sel|ayuda_usado|esp_sel|esp_elegida|pk_|acc_|aco_|int_n|int_modo|emo_foco|nofijo|fecha_anio|examen|nombre|problema_auto|nqo_)/;

/** Dónde vive una respuesta que no es de una frase fija (las de las piezas y las de las tarjetas). */
const dondeDinamica = (k) => {
  if (/^bt_(auto)/.test(k)) return { etapa: '0', pregunta: 'Autonomía' };
  if (/^bt_/.test(k)) return { etapa: '10', pregunta: 'Coraje' };
  if (/^int_w/.test(k)) return { etapa: '2', pregunta: '¿Por qué no pasó?' };
  if (/^(org|mot)_/.test(k)) return { etapa: '3', pregunta: 'Origen y motor' };
  if (/^nqa_/.test(k)) return { etapa: k.split('_')[2] || '4', pregunta: 'Repregunta' };
  if (/^acn_/.test(k)) return { etapa: (k.match(/^acn_e(\d+)/) || [])[1] || '6', pregunta: 'Lo que respondió' };
  return null;
};

/** Lo anotado hasta ahora, como [{n: etapa, q: pregunta, a: respuesta, k}], más lo que Work ya sabía (`n: 'ctx'`). */
export function fuentes(st, ctx = {}) {
  const out = [];
  DURACIONES.forEach((k) => {
    if (st.f[k]) out.push({ n: DONDE_CLAVE[k]?.etapa || '2', q: ETIQUETA_DUR[k], a: st.f[k], k });
  });
  Object.entries(st.f).forEach(([k, v]) => {
    if (typeof v !== 'string' || !v.trim() || DURACIONES.includes(k) || SIN_LECTURA.test(k)) return;
    const d = DONDE_CLAVE[k] || dondeDinamica(k);
    if (d) out.push({ n: d.etapa, q: d.pregunta, a: v.trim(), k });
  });
  (ctx.fuentes || []).forEach((x) => out.push({ ...x, n: 'ctx' }));
  return out;
}

const recorte = (txt, i, largo) => {
  const a = Math.max(0, i - 28);
  const b = Math.min(txt.length, i + largo + 40);
  let s = txt.slice(a, b).trim();
  if (a > 0) s = `…${s.replace(/^\S*\s/, '')}`;
  if (b < txt.length) s = `${s.replace(/\s\S*$/, '')}…`;
  return s;
};

/** Las notas por palabra clave: cada regla que aparece en lo dicho, con la primera cita y de dónde salió. */
export function notasClave(src) {
  const reglas = PALABRAS_CLAVE.concat(CLAVES_OBJECION.map((k) => ({
    id: `o_${k}`, ok: k, t: 'objecion', l: OBJECIONES[k].l, re: OBJECIONES[k].re, e: 5, qs: [],
  })));
  const res = [];
  reglas.forEach((r) => {
    let cita = null;
    const de = new Set();
    const origenes = new Set();
    src.forEach((x) => {
      const m = nrm(x.a).match(r.re);
      if (!m) return;
      de.add(x.n);
      if (x.origen) origenes.add(x.origen);
      if (!cita) cita = recorte(x.a, m.index, m[0].length);
    });
    if (cita) res.push({ id: `k_${r.id}`, ok: r.ok, ob: r.ob, src: 'kw', t: r.t, l: r.l, p: r.p, x: cita, from: [...de], origenes: [...origenes], e: r.e, qs: r.qs });
  });
  return res;
}

/** Todas las notas vivas: las de palabras clave y las de Learnito, menos las descartadas. */
export function todasLasNotas(st, ctx) {
  const ia = (Array.isArray(st.ia) ? st.ia : []).map((x) => ({ ...x, src: 'ia' }));
  const nd = st.nd || {};
  return [...notasClave(fuentes(st, ctx)), ...ia].filter((x) => !nd[x.id]);
}

/** Los problemas de estudio nombrados, sin repetir: [{l, p}] (`p`: cómo se dice en una frase). */
export function problemas(st, ctx) {
  const out = [];
  const vistos = new Set();
  todasLasNotas(st, ctx).filter((x) => x.t === 'problema').forEach((x) => {
    const p = (x.p || x.l || '').toLowerCase();
    if (p && !vistos.has(p)) { vistos.add(p); out.push({ l: x.l, p }); }
  });
  return out;
}

/** Lo que dijo en el objetivo emocional, en renglones. */
export const itemsEmocionales = (st) => String(st.f.emocional || '').split(/\n|;|•|(?:^|\s)-\s/)
  .map((x) => x.trim().replace(/[.\s]+$/, '')).filter(Boolean);

/** En qué capa está una respuesta: 1 profesional, 2 personal de cualquiera, 3 propia con escena. */
export function capaDe(t) {
  const x = nrm(t);
  if (!x) return 0;
  if (/bebe|embaraz|mis? hij|mi pareja|mi espos|casarme|boda|mudarme|consultorio propio|mi consultorio|mi casa|a las corridas|\bmis? (consultorio|hij|casa|pareja|espos|viej|perr)|elegir (mis )?horario|viaj|no terminar|como mis jefes|fin(es)? de semana|cada (dia|noche|manana)|poder (estar|ver|llevar|pasar|comprar)|\d+ (anos|hijos)/.test(x)) return 3;
  if (/famil|calidad de vida|estabilidad|valor|reconoc|tiempo libre|tiempo|plata|dinero|econ|sueldo|estilo de vida|tranquilidad|independ|libertad/.test(x)) return 2;
  return 1;
}

/** El renglón emocional en el que se está bajando: el elegido o, si no, el de capa más alta. */
export function focoEmocional(st) {
  const it = itemsEmocionales(st);
  if (!it.length) return '';
  let i = parseInt(st.f.emo_foco, 10);
  if (Number.isNaN(i) || i >= it.length) {
    i = it.reduce((mejor, x, j) => (capaDe(x) > capaDe(it[mejor]) ? j : mejor), 0);
  }
  return it[i];
}

/** «Sus palabras» hasta una respuesta: la última de las del objetivo emocional que ya tiene valor. */
export function palabrasHasta(st, clave) {
  const hasta = PALABRAS.includes(clave) ? PALABRAS.indexOf(clave) : PALABRAS.length;
  let ultima = '';
  PALABRAS.slice(0, hasta).forEach((k) => {
    const v = String(st.f[k] || '').trim();
    if (v) ultima = k === 'emocional' ? (focoEmocional(st) || v) : v;
  });
  return clean(ultima);
}

/** Lo que lo mueve (alegrías), en voseo, para meterlo en una frase. */
export function alegrias(st, ctx, tope = 2) {
  const out = [];
  String(st.f.emocional || '').split(/[.\n;•!?]+/).map((x) => x.trim().replace(/^(y|e|además|tambien|también)\s+/i, ''))
    .filter((x) => x && x.length <= 70 && x.split(' ').length >= 2)
    .forEach((x) => { const v = toVos(x); if (!out.includes(v)) out.push(v); });
  if (!out.length) {
    const L = { k_fam: 'tu familia', k_orgu: 'ese logro', k_esta: 'la estabilidad que buscás' };
    todasLasNotas(st, ctx).filter((x) => x.t === 'alegria' && L[x.id]).forEach((x) => { if (!out.includes(L[x.id])) out.push(L[x.id]); });
  }
  return out.slice(0, tope);
}

// --- Ayuda previa ------------------------------------------------------------------------------

/** Lo que ya probó según lo anotado en otras respuestas (no en las de ayuda). */
export function ayudasConocidas(st, ctx, texto = '') {
  const t = nrm(`${texto} ${fuentes(st, ctx).filter((x) => !/^ayuda_/.test(x.k || '')).map((x) => x.a).join(' ')}`);
  return AYUDA_RE.filter(([, r]) => r.test(t)).map(([l]) => l);
}
export const textoAyuda = (st, l) => (l === 'Otro' ? clean(st.f.ayuda_otro) : (AYUDAS.find((y) => y[0] === l) || [null, ''])[1]);
export const ayudasNuevas = (st, ctx) => { const k = ayudasConocidas(st, ctx); return ayuSel(st).filter((x) => !k.includes(x)); };
export const ayudasTodas = (st, ctx) => [...new Set([...ayudasConocidas(st, ctx), ...ayudasNuevas(st, ctx)])]
  .map((l) => textoAyuda(st, l)).filter(Boolean);

// --- Objeciones --------------------------------------------------------------------------------

/** Las objeciones que salieron en los «No entró» (cuántas veces cada una). */
export function objecionesDeIntentos(st) {
  const c = {};
  Object.keys(st.f).filter((k) => k.startsWith('aco_')).forEach((k) => lista(st.f[k]).forEach((o) => { c[o] = (c[o] || 0) + 1; }));
  return c;
}

/** Cuántas veces salió cada objeción en lo dicho y en los intentos. */
export function cuentaObjeciones(st, ctx) {
  const respuestas = fuentes(st, ctx).map((x) => nrm(x.a));
  const deIntentos = objecionesDeIntentos(st);
  return Object.fromEntries(CLAVES_OBJECION.map((k) => [k, respuestas.filter((a) => OBJECIONES[k].re.test(a)).length + (deIntentos[k] || 0)]));
}

/** Las objeciones marcadas para trabajar que tienen nombre en frase, de la que más salió a la que menos. */
export function objecionesOrdenadas(st, ctx, conNombre) {
  const cuenta = cuentaObjeciones(st, ctx);
  return objSel(st).filter((k) => conNombre[k]).sort((a, b) => cuenta[b] - cuenta[a]);
}

/** El texto de la objeción para el hueco [objeción] y para Resultado: las marcadas, por su nombre. */
export const textoObjecion = (st) => objSel(st).map((k) => (k === 'otra' ? clean(st.f.objecion_otra) : OBJECIONES[k]?.l))
  .filter(Boolean).join(' y ');

// --- «¿Entró?» y el termómetro ------------------------------------------------------------------

export const intentosAceptacion = (st, id) => String(st.f[`acc_${id}`] || '').split(',').filter(Boolean);

/** Cuánto acepta la estructura: entra al primer intento, después de reformular o no entra. */
export function termometro(st) {
  let puntos = 0; let total = 0; let primero = 0; let despues = 0; let no = 0;
  Object.keys(st.f).filter((k) => k.startsWith('acc_') && st.f[k]).forEach((k) => {
    const a = String(st.f[k]).split(',').filter(Boolean);
    if (!a.length) return;
    total += 1;
    if (a[a.length - 1] === 'Y') {
      if (a.length === 1) { primero += 1; puntos += 1; } else { despues += 1; puntos += a.length === 2 ? 0.6 : 0.35; }
    } else no += 1;
  });
  return total ? { total, primero, despues, no, p: Math.round((puntos / total) * 100) } : null;
}

export const nivelTermometro = (p) => (p >= 75 ? ['Entra bien', 'ok'] : p >= 45 ? ['Con fricción', 'mid'] : ['Resistente', 'bad']);

/** Las frases de validación armadas con lo que ya dijo (etapa 3). */
export function sugerenciasValidacion(st, ctx) {
  const f = st.f;
  const out = [];
  const v3 = (t) => toVos(t).replace(/\bsus\b/g, 'tus').replace(/\bsu\b/g, 'tu').replace(/\bestá(?![a-záéíóúñ])/g, 'estás')
    .replace(/\btiene\b/g, 'tenés').replace(/\bquiere\b/g, 'querés').replace(/\bpuede\b/g, 'podés');
  const esp = clean(f.esp_elegida || f.especialidad);
  if (esp) out.push(`tenés claro que querés entrar a ${esp}`);
  const ob = clean(f.objetivo);
  if (ob) out.push(`tu objetivo es ${v3(ob)}`);
  const t = parseInt(f.puntaje, 10);
  const a = parseInt(f.puntaje_actual, 10);
  if (!Number.isNaN(t) && !Number.isNaN(a) && f.puntaje_origen !== 'No lo midió') out.push(`sabés que estás en ${a}% y que tu número es ${t}%`);
  else if (!Number.isNaN(t)) out.push(`ya tenés un número claro: ${t}%`);
  const n = parseInt(f.int_n, 10);
  if (st.c.yint === 'Y' && n) out.push(n === 1 ? 'ya lo intentaste una vez y acá estás de nuevo' : `van ${n >= 5 ? '5 o más' : n} intentos y no te estás rindiendo`);
  if (st.c.yint === 'N') out.push('le estás buscando la vuelta con tiempo, cuando la mayoría espera a estar encima del examen');
  const g = clean(f.graduado);
  if (g) out.push(`llevás ${low1(g)} como médico general y seguís apostando por la especialidad`);
  const todo = nrm(fuentes(st, ctx).map((x) => x.a).join(' '));
  const gm = todo.match(/guardias?|trabaj\w*/);
  if (gm) out.push(`te estás preparando incluso con ${/guardia/.test(gm[0]) ? 'guardias' : 'el trabajo'}`);
  const ac = clean(f.ayuda);
  if (ac) out.push(`ya invertiste en ${low1(ac)} para llegar`);
  else {
    const am = todo.match(/academia|curso|qbank|q-bank|banco de preguntas/);
    if (am) out.push(`ya invertiste en ${am[0]} para llegar`);
  }
  return out;
}
export const VALIDACIONES_GENERALES = ['te diste cuenta de algo que muy pocos médicos ven: no es más material, es cómo estudiás', 'te estás preparando incluso con [guardias, trabajo]', 'ya invertiste en [academia] para llegar'];

/** «Lo dijo en …»: de qué etapas o de qué parte de Work salió una nota. */
export function deDonde(nota) {
  const etapas = (nota.from || []).filter((x) => TITULO_ETAPA[x]).map((x) => TITULO_ETAPA[x]);
  const work = nota.origenes || [];
  const partes = [...etapas, ...work];
  return `${nota.src === 'ia' ? 'Learnito' : 'Lo dijo'}${partes.length ? ` en ${partes.join(', ')}` : ''}`;
}

// --- Individual o para otros (artifact: clsOf, renderMulti) ------------------------------------

/** Las respuestas que se parten en renglones para marcar si cada cosa es para él o para otros. */
export const CLAVES_VARIAS = ['esp_porque', 'objetivo', 'a_aclarar', 'a_concretar', 'a_origen', 'a_motor', 'placer', 'a_significa', 'emocional2'];
const OTROS = /famil|hij|bebe|padres|mama|papa|pareja|espos|novi|pacientes|ayudar a|darle|darles|mis viejos|para ellos|comunidad|compartir con/;

/** Una respuesta en renglones (uno por línea, «;» o «•»). */
export const renglones = (v) => String(v || '').split(/\n|;|•/).map((x) => x.trim().replace(/[.\s]+$/, '')).filter(Boolean);
export const claveClase = (x) => hash(nrm(x));
/** 'yo' (individual) u 'otros': lo que marcó el closer o, si no marcó, lo que sugiere el texto. */
export const claseDe = (st, x) => (st.cl || {})[claveClase(x)] || (OTROS.test(nrm(x)) ? 'otros' : 'yo');

/** Lo que lo mueve, con de quién es: [{v (en voseo), clase}]. */
export function alegriasConClase(st, ctx, tope = 2) {
  const vistos = new Set();
  const out = [];
  String(st.f.emocional || '').split(/[.\n;•!?]+/).map((x) => x.trim().replace(/^(y|e|además|tambien|también)\s+/i, ''))
    .filter((x) => x && x.length <= 70 && x.split(' ').length >= 2)
    .forEach((x) => { const v = toVos(x); if (!vistos.has(v)) { vistos.add(v); out.push({ v, clase: claseDe(st, x) }); } });
  if (!out.length) alegrias(st, ctx, tope).forEach((v) => out.push({ v, clase: v === 'tu familia' ? 'otros' : 'yo' }));
  return out.slice(0, tope);
}

// --- Capas (etapa 3) ---------------------------------------------------------------------------

const RECHAZO = /no quiero|no me gusta|cansad|harto|no me veo|para siempre|no aguanto|a las corridas|podrid|sin tiempo|no doy mas/;
/** La pregunta que conviene después, por capa: la que se marca «Sugerida». */
export const PREGUNTA_CAPA = { Aclarar: 'a_aclarar', Concretar: 'a_concretar', Origen: 'a_origen', Motor: 'a_motor' };
const SIGUE_CAPA = [null, 'Aclarar', 'Concretar', 'Motor'];

/** Lo último que dijo en el objetivo emocional, en qué capa está y qué preguntar después. */
export function capaActual(st) {
  let ultima = '';
  let clave = '';
  PALABRAS.forEach((k) => {
    const v = String(st.f[k] || '').trim();
    if (v) { ultima = k === 'emocional' ? (focoEmocional(st) || v) : v; clave = k; }
  });
  const capa = capaDe(ultima);
  const sigue = !capa ? '' : capa === 3 ? 'Motor' : RECHAZO.test(nrm(ultima)) ? 'Origen' : SIGUE_CAPA[capa];
  return { ultima, clave, capa, sigue, sugerida: sigue && !String(st.f[PREGUNTA_CAPA[sigue]] || '').trim() ? PREGUNTA_CAPA[sigue] : '' };
}

// --- Las tarjetas «Profundizar lo que ya dijo» (artifact: renderNotes, card) ------------------

/** Las notas que se repreguntan en una etapa: no las objeciones (van en Intentos pasados), ni los intentos si ya
 *  contó que buscó ayuda, ni lo que dijo en esta misma etapa. Primero las que tocan una objeción. */
export function notasDeEtapa(st, notas, etapa) {
  return notas
    .filter((x) => x.t !== 'objecion' && !(x.t === 'intento' && st.c.yayu === 'Y') && String(x.e) === String(etapa)
      && !((x.from || []).length && x.from.every((f) => f === String(etapa))))
    .sort((a, b) => (b.ob || b.t === 'objecion' ? 1 : 0) - (a.ob || a.t === 'objecion' ? 1 : 0));
}

/** Qué ayudas nombra una nota (y lo dicho), como en el chip de Intentos pasados. `sinAyuda`: sin las respuestas de ayuda. */
export function ayudasDeNota(st, ctx, nota, sinAyuda = false) {
  const t = nrm(`${nota.x || ''} ${fuentes(st, ctx).filter((x) => !sinAyuda || !/^ayuda_/.test(x.k || '')).map((x) => x.a).join(' ')}`);
  return AYUDA_RE.filter(([, r]) => r.test(t)).map(([l]) => l);
}

/** Las objeciones que suenan en lo dicho (para marcarlas como sugeridas). */
export function objecionesSugeridas(st, ctx) {
  const t = nrm(fuentes(st, ctx).map((x) => x.a).join(' | '));
  return t ? CLAVES_OBJECION.filter((k) => OBJECIONES[k].re.test(t)) : [];
}
