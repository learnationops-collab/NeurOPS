// Las frases que se rearman con lo que el lead ya dijo (artifact: renderCN, renderCB, renderAyu, renderDQ…).
// Cada una recibe `d` (de `derivados()`) y devuelve {texto, elegir?}: `elegir` es la fila de chips con la que el
// closer decide qué meter en la frase («Elegí qué alegría usar»). Los valores van marcados con `M`.
import { OBJ_EN_CAMBIO, OBJ_EN_FRASE, OBJECIONES } from './catalogos';
import {
  alegrias, ayudasConocidas, ayudasNuevas, ayudasTodas, objSel, objecionesOrdenadas, problemas,
  textoAyuda, todasLasNotas,
} from './lector';
import { M, clean, joinY, low1, nrm, nucleo } from './texto';

/** Lo que se elige en una fila de chips: lo guardado (`pk_<id>`) o, sin elegir todavía, lo de `porDefecto`. */
export const elegidos = (st, id, cands, porDefecto) => {
  const v = st.f[`pk_${id}`];
  if (v == null) return porDefecto.filter((x) => cands.includes(x));
  return String(v).split('|').filter((x) => cands.includes(x));
};
const fila = (st, id, cands, porDefecto, rotulo) => {
  const sel = elegidos(st, id, cands, porDefecto);
  return { sel, elegir: cands.length > 1 ? { id, rotulo, cands, sel } : null };
};
const desde = (t) => (/^(desde|hace)/.test(t) ? t : `hace ${t}`);

/** Lo que todas las frases comparten, calculado una vez por render. */
export function derivados(st, ctx) {
  const notas = todasLasNotas(st, ctx);
  const probs = problemas(st, ctx);
  const durV = (k) => { const v = clean(st.f[k]); const x = clean(st.f[`${k}_x`]); return v && x ? `${v}, ${x}` : v; };
  let puntaje = clean(st.f.puntaje);
  if (/^\d+$/.test(puntaje)) puntaje += '%';
  return {
    st, ctx, notas, probs, durV, puntaje,
    esp: clean(st.f.especialidad),
    examen: st.f.examen || ctx.examen || '',
    nombre: clean(st.f.nombre || ctx.primerNombre),
    ayudas: ayudasTodas(st, ctx),
    obs: (conNombre = OBJ_EN_FRASE, tope = 2) => objecionesOrdenadas(st, ctx, conNombre).slice(0, tope),
    metodo: probs.find((x) => /resum|rele|subray|metodo|método|pasiv/.test(nrm(x.p))) || null,
  };
}

const conObjeciones = (d, defecto) => { const o = d.obs().map((k) => M(OBJ_EN_FRASE[k])); return o.length ? joinY(o) : defecto; };
const meta = (d, sel) => [d.esp ? `entrar a ${M(d.esp)}` : '', ...sel.map(M)].filter(Boolean);

export const FRASES = {
  auto: (d) => ({ texto: `Y antes de arrancar, una cosa muy importante, por una cuestión ética: para tomar decisiones sobre tu preparación para ${d.examen && d.examen !== 'Otro' ? `el ${M(d.examen)}` : 'el examen'}, ¿necesitás algún tipo de apoyo, ya sea emocional, logístico o económico, o es una decisión que tomás 100% por tu cuenta? Te lo pregunto para tenerlo claro.` }),
  q0: (d) => {
    const tp = d.durV('tiempo_prob');
    const pp = d.probs.slice(0, 2).map((x) => M(x.p));
    return { texto: `Me dijiste que venís con ${pp.length ? joinY(pp) : 'esto'} ${tp ? M(desde(tp)) : 'hace un tiempo'}, ¿no?` };
  },
  q1: (d) => {
    const pre = 'Por eso te consulto: una cosa es cuánto tiempo tenés el problema y otra, desde cuándo lo querés solucionar. ';
    const y = d.st.c.yayu;
    if (y === 'N') return { texto: `${pre}En tu caso, ¿desde hace cuánto querés solucionarlo de verdad?` };
    return { texto: `${pre}En tu caso, ¿desde hace cuánto venís intentando solucionarlo${y === 'Y' && d.ayudas.length ? ` con ${joinY(d.ayudas.map(M))}` : ''}?` };
  },
  q2: (d) => {
    const { st } = d;
    const cands = [...(d.metodo ? [d.metodo.p] : []), ...d.ayudas];
    const { sel, elegir } = fila(st, 'cn2', cands, d.ayudas.length ? d.ayudas.slice(0, 2) : cands.slice(0, 1), 'Elegí qué nombrar');
    const on = objecionesOrdenadas(st, d.ctx, OBJ_EN_FRASE).map((k) => OBJ_EN_FRASE[k]);
    const y = st.c.yayu;
    let X = 'lo que venís haciendo';
    if (sel.length) X = `seguir con ${joinY(sel.map(M))} de la misma forma`;
    else if (y === 'N' && on.length) X = `seguir dejando que ${joinY(on.map(M))} te ${on.length > 1 ? 'frenen' : 'frene'}`;
    else if (y === 'N') X = 'no hacer nada';
    return { texto: `No quiero asumir, pero me imagino que si estás acá es porque te diste cuenta de que ${X} no te va a llevar a ${d.esp ? `entrar a ${M(d.esp)}` : 'lo que buscás'}, y que hay que hacer cambios, ¿no?`, elegir };
  },
  q3: (d) => {
    const g = clean(d.st.f.graduado);
    return { texto: `Quiero que entiendas algo. No es que seas más o menos capaz: medicina es de las carreras más difíciles, y capacidad tenés. Si no, no estarías donde estás parado hoy${g ? `, siendo médico hace ${M(g)}` : ''}.` };
  },
  q4: (d) => {
    const H = d.probs.length ? ` que te ayuden con ${joinY(d.probs.slice(0, 2).map((x) => M(x.p)))}` : '';
    const ex = d.examen && d.examen !== 'Otro' ? d.examen : 'el examen';
    if (d.puntaje) return { texto: `Preguntate esto: si estudiaras con buenas herramientas${H}, ¿creés que estarías más cerca o más lejos de sacar ese ${M(d.puntaje)} que necesitás ${d.esp ? `para entrar a ${M(d.esp)}` : `en ${M(ex)}`}? …` };
    return { texto: `Preguntate esto: si estudiaras con buenas herramientas${H}, ¿creés que sacarías más o menos puntaje en ${M(ex)}? …` };
  },
  q5: (d) => {
    const cands = [...(d.metodo ? [d.metodo.p] : []), ...d.ayudas];
    const { sel, elegir } = fila(d.st, 'cn5', cands, cands.slice(0, 1), 'Elegí qué nombrar');
    if (sel.length) return { texto: `Entonces no se trata de que seas bueno o malo, sino de que ${joinY(sel.map(M))} no ${sel.length > 1 ? 'son' : 'es'} la forma más eficiente de estudiar. Y eso se soluciona.`, elegir };
    return { texto: 'Entonces no se trata de que seas bueno o malo, sino de que las herramientas que venís usando no son las más eficientes. Y eso se soluciona.', elegir };
  },
  u1: (d) => {
    const ts = d.durV('tiempo_sol');
    return { texto: ts ? `Me dijiste que ${M(desde(ts))} decidiste intentar solucionarlo. ¿Qué pasó en ese momento? ¿Qué cambió para que dijeras: ahora sí tengo que solucionar esto?` : '¿Por qué ahora? ¿Qué pasó el último tiempo que dijiste: ahora sí tengo que solucionar esto?' };
  },
  c1: (d) => {
    const al = alegrias(d.st, d.ctx);
    return { texto: `Bien${d.nombre ? `, ${M(d.nombre)}` : ''}. Te hago una pregunta y quiero que me respondas con total honestidad. Si la respuesta es no, no pasa nada, ¿está bien?\n\nPor todo lo que estuvimos hablando, ¿realmente sentís que estás en un punto de compromiso para romper con ${conObjeciones(d, 'lo que te viene frenando')} y lograr ${al.length ? joinY(al.map(M)) : 'lo que realmente te importa'}? Y no te hablo de nosotros, te hablo de vos. ¿Estás en ese punto o todavía no?` };
  },
  p0: (d) => { const o = d.obs(OBJ_EN_FRASE, 2).map((k) => M(OBJ_EN_FRASE[k])); return { texto: `Hagamos un ejercicio que siento que te va a ayudar mucho con ${o.length ? joinY(o) : 'esto'}. ¿Dale?` }; },
  p1: (d) => {
    const ca = alegrias(d.st, d.ctx, 6);
    const { sel, elegir } = fila(d.st, 'pf1', ca, ca.slice(0, 1), 'Elegí qué alegría usar');
    const verbo = (x) => { const v = x.replace(/^(poder|podés)\s+/, ''); return `${/^[a-záéíóúñ]+(ar|er|ir)(se|te|le|lo|la)?\b/i.test(v) ? 'puedas' : 'tengas'} ${M(v)}`; };
    return { texto: `Suponete que te decidís a hacer los cambios y arrancamos a trabajar juntos. Cuando con el equipo implementemos los sistemas y te llevemos a que el año que viene entres a ${d.esp ? M(d.esp) : 'la residencia'}${sel.length ? ` y ${joinY(sel.map(verbo))}` : ''}, ¿cómo se va a sentir eso?`, elegir };
  },
  p3a: (d) => ({ texto: `Falta mucho, lo sé. Pero suponete que te mirás al espejo y ves a ${version(d)}. ¿Qué pensarías de esa versión tuya?` }),
  p3b: (d) => {
    const todo = `${d.st.f.emocional || ''} ${d.notas.map((x) => x.x || '').join(' ')}`;
    const PR = [['tu familia', /mi familia/i], ['tu pareja', /mi (pareja|espos[oa]|novi[oa])/i], ['tu mamá', /mi (mam[aá]|madre)/i], ['tu papá', /mi (pap[aá]|padre)/i], ['tus hijos', /mis hijos/i], ['tu hija', /mi hija/i], ['tu hijo', /mi hijo\b/i], ['tu bebé', /mi beb[eé]/i]];
    const pc = PR.filter(([, r]) => r.test(todo)).map(([l]) => l);
    const { sel, elegir } = fila(d.st, 'pf3', pc, pc.slice(0, 1), '¿Quién?');
    return { texto: `¿Qué pensaría${sel.length ? ` ${joinY(sel.map(M))}` : 'n las personas que más te importan'} de ${version(d)}?`, elegir };
  },
  c3: (d) => {
    const DP = { k_ans: 'con esa ansiedad', k_cans: 'con ese cansancio', k_frus: 'con esa frustración', k_pres: 'con esa presión encima' };
    const dc = [...new Set(d.notas.filter((x) => x.t === 'dolor').map((x) => DP[x.id] || `con ${low1(x.l || '')}`))];
    const { sel, elegir } = fila(d.st, 'cs3', dc, dc.slice(0, 1), 'Lo que más le pesa');
    const ca = alegrias(d.st, d.ctx, 6);
    const goal = meta(d, elegidos(d.st, 'pf1', ca, ca.slice(0, 1)));
    const ob = d.obs();
    return { texto: `¿Qué pasa si ${ob.length ? joinY(ob.map((k) => M(OBJ_EN_FRASE[k]))) : 'esto'} te ${ob.length > 1 ? 'siguen' : 'sigue'} ganando la partida, no hacés un cambio y te quedás dos o tres años más ${sel.length ? joinY(sel.map(M)) : 'así'}, sin llegar a ${goal.length ? joinY(goal) : 'lo que querés'}?`, elegir };
  },
  resp: (d) => {
    const ca = alegrias(d.st, d.ctx, 6);
    const goal = meta(d, elegidos(d.st, 'pf1', ca, ca.slice(0, 1)));
    return { texto: `Claro, porque al final, ¿quién es el único responsable de romper con ${conObjeciones(d, 'lo que te frena')} y llegar a ${goal.length ? joinY(goal) : 'lo que querés'}?` };
  },
  aclarar: (d) => {
    const ks = d.obs(OBJ_EN_FRASE, 9);
    const xs = ks.map((k) => M(OBJ_EN_FRASE[k]));
    return { texto: xs.length ? `Che, contame un poquito: ${joinY(xs)} te ${xs.length > 1 ? 'vienen' : 'viene'} acompañando hace bastante, ¿no? ¿En qué aspectos? ¿A qué te referís?` : 'Contame un poquito de eso: ¿en qué aspectos? ¿A qué te referís?' };
  },
  vigente: (d) => {
    const xs = d.obs(OBJ_EN_FRASE, 9).map((k) => M(OBJ_EN_FRASE[k]));
    return { texto: xs.length ? `Eso te frenó antes. A día de hoy, ¿${joinY(xs)} te ${xs.length > 1 ? 'siguen' : 'sigue'} frenando o no?` : 'Eso te frenó antes. A día de hoy, ¿te sigue frenando o no?' };
  },
  cuello: (d) => ({ texto: d.probs.length ? `Escuché un par de cositas: ${joinY(d.probs.map((x) => M(x.p)))}. Desde tu perspectiva, de todo eso, ¿qué es lo que más se te complica al estudiar?` : 'Desde tu perspectiva, ¿cuáles son tus principales cuellos de botella? ¿Qué es lo que más se te complica al estudiar?' }),
  ayuda: (d) => {
    const kn = ayudasConocidas(d.st, d.ctx).map((l) => textoAyuda(d.st, l)).filter(Boolean);
    const pr = d.probs.map((x) => M(x.p));
    return { texto: kn.length ? `Y aparte de ${joinY(kn.map(M))}, ¿intentaste otras cosas para tratar de solucionar ${pr.length ? joinY(pr) : 'esto'}?` : `Anteriormente, ¿ya habías buscado ayuda o intentado otras cosas para tratar de solucionar ${pr.length ? joinY(pr) : 'estas áreas'}?` };
  },
  ayudaFalta: (d) => {
    const us = ayudasNuevas(d.st, d.ctx).map((l) => textoAyuda(d.st, l)).filter(Boolean);
    const a = (x) => { const t = (/^el /.test(x) ? `al ${x.slice(3)}` : `a ${x}`).replace(/ o el /g, ' o al '); const i = t.indexOf(' '); return t.slice(0, i + 1) + M(t.slice(i + 1)); };
    const pr = d.probs;
    return { texto: `Ok, ¿y qué sentís que le faltó ${us.length ? joinY(us.map(a)) : 'a eso'} para resolver ${pr.length > 1 ? 'todos estos problemas que me contaste' : pr.length ? M(pr[0].p) : 'lo que me contaste'}?` };
  },
  ayudaCambio: (d) => {
    const src = d.st.f.ayuda_freno || '';
    const t = nrm(src);
    let ks = Object.keys(OBJECIONES).filter((k) => OBJECIONES[k].re.test(t));
    if (!ks.length) ks = objSel(d.st).filter((k) => OBJ_EN_CAMBIO[k]);
    const xs = [...new Set(ks.map((k) => (k === 'tiempo' && /trabaj|guardia|laburo/.test(t) ? 'el trabajo' : OBJ_EN_CAMBIO[k])).filter(Boolean))];
    return { texto: xs.length ? `¿Y qué cambió ahora? ¿Por qué ya no dejar que ${joinY(xs.map(M))} te gane y hacer algo diferente ahora mismo?` : '¿Y qué cambió ahora? ¿Por qué hacer algo diferente ahora mismo?' };
  },
};

function version(d) {
  const ca = alegrias(d.st, d.ctx, 6);
  const sel = elegidos(d.st, 'pf1', ca, ca.slice(0, 1));
  const vt = (x) => { const v = x.replace(/^(poder|podés)\s+/, ''); return `${/^[a-záéíóúñ]+(ar|er|ir)(se|te|le|lo|la)?\b/i.test(v) ? 'ya puede' : 'ya tiene'} ${M(v)}`; };
  return `la versión de vos que ya entró a ${d.esp ? M(d.esp) : 'la residencia'}${sel.length ? ` y que ${joinY(sel.map(vt))}` : ''}`;
}

// --- Origen y motor (etapa 3) -----------------------------------------------------------------

export function preguntaOrigen(x) {
  const v = nucleo(x);
  const m = v.match(/no (querés|te gusta|quiero)\s+(.*)/);
  if (m) return `¿Cómo llegaste a la conclusión de que no ${m[1] === 'te gusta' ? 'te gusta' : 'querés'} ${M(m[2])}?`;
  return /^\w+(ar|er|ir)\b/.test(v) ? `¿Cómo llegaste a la conclusión de que hoy no estás pudiendo ${M(v)} como te gustaría?` : `¿Cómo llegaste a la conclusión de que hoy te falta ${M(v)}?`;
}
export function preguntaMotor(x) {
  const v = nucleo(x);
  const m = v.match(/^no (querés|te gusta)\s+(.*)/);
  if (m) return `¿Y qué es lo que te mueve a dejar de ${M(m[2])}?`;
  return /^(estás|tenés|sos|vas)\b/.test(v) || /,/.test(v) ? `Cuando decís que ${M(v)}, ¿qué es lo que te mueve a buscar eso?` : `¿Y qué es lo que te mueve a buscar ${M(v)}?`;
}

// Los reframes que se reescriben con lo que dijo (problemas, especialidad, alegrías, trabajo).
export function textoReframe(d, k, i, base) {
  const np = d.probs.filter((x) => !/tiempo|organiz/.test(x.p)).slice(0, 2).map((x) => x.p);
  const al = alegrias(d.st, d.ctx);
  const trab = /trabaj|guardia|laburo/.test(nrm(d.notas.map((x) => x.x || '').join(' ') + Object.values(d.st.f).join(' ')));
  const P = {
    procrastinacion_2: () => (al.length ? `¿Cuánto tiempo más estás dispuesto a dejar que esa forma de decidir te siga frenando de ${joinY(al.map(M))}?` : null),
    prioridad_2: () => (al.length ? `Si sigue sin ser central, ¿qué pasa con ${joinY(al.map(M))}?` : null),
    tiempo_0: () => `Pensalo un segundo: el hecho de que hoy no te den los horarios${trab ? ` por ${M('el trabajo')}` : ''}, ¿es el síntoma o el problema de raíz?`,
    tiempo_1: () => `Si ya tuvieras las habilidades para entrar a ${d.esp ? M(d.esp) : 'la residencia'}${np.length ? `, sin que ${joinY(np.map(M))} te ${np.length > 1 ? 'frenen' : 'frene'}` : ''}, ¿estarías hoy con este mismo problema de tiempo${al.length ? `, o ya estarías más cerca de ${joinY(al.map(M))}` : ''}?`,
    tiempo_2: () => (np.length ? `Ok, entonces nos dimos cuenta de que no tener tiempo es el síntoma, y que el problema de raíz es que todavía no tenés las habilidades para resolver ${joinY(np.map(M))}, ¿correcto?` : null),
    capaz_2: () => (np.length ? `Preguntate esto: si estudiaras con buenas herramientas, que te ayuden con ${joinY(np.map(M))}, ¿creés que sacarías más o menos puntaje en el examen?` : null),
  };
  return P[`${k}_${i}`]?.() || base;
}

