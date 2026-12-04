// Lo que Work ya sabe del lead antes de la llamada, sacado del payload de la ficha (`GET /ficha/lead`): el
// formulario de origen, la nota del triage, lo que anotó el setter (notas y citas del Inbox, en Comunicación) y
// la confirmación. Con eso el proceso arranca personalizado: nombre, examen, especialidad, autonomía, y pistas
// de «ya lo dijo antes» al lado de las preguntas que el lead ya contestó en otro lado.
import { decisorDeRespuestas } from '../../../utils/decisorFormulario';
import { ESPECIALIDADES, PAIS_EXAMEN, examenDelGuion } from './catalogos';
import { nrm } from './texto';

// Rótulos cortos del formulario (los mismos de la pestaña Formulario) y a qué respuesta del guion apuntan.
const ROTULOS = [
  [/apoyo|decisi|decid/i, 'Decisor', null],
  [/presupuesto|inversi/i, 'Presupuesto', null],
  [/examen/i, 'Examen', null],
  [/etapa|formaci/i, 'Etapa', 'objetivo'],
  [/trabajando|empleo/i, 'Duración trabajo', 'graduado'],
  [/raz[oó]n principal|especialista|motiva/i, 'Motivación', 'emocional'],
  [/problema|cambio que deseas/i, 'Principal problema', 'problema'],
  [/puntaje|calificaci/i, 'Puntaje', 'puntaje_actual'],
];
const OCULTAS = /^(e-?)?mail$|correo|tel[eé]fono|instagram|nombre/i;

const rotuloDe = (r) => ROTULOS.find(([re]) => re.test(`${r.clave || ''} ${r.pregunta || ''}`)) || null;
const primerNombre = (nombre) => String(nombre || '').trim().split(/\s+/)[0] || '';
const corto = (t, n = 220) => { const s = String(t || '').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

/** Las especialidades que aparecen nombradas en un texto. */
export function especialidadesEn(texto) {
  const t = nrm(texto);
  return ESPECIALIDADES.filter((e) => {
    const base = nrm(e).split(' y ')[0];
    return base.length > 4 && t.includes(base);
  });
}

/** El contexto del proceso armado con la ficha. Nunca lanza: lo que falta queda vacío. */
export function contextoDe(ficha) {
  const id = ficha?.identidad || {};
  const respuestas = ficha?.formulario?.respuestas || [];
  const formulario = respuestas
    .filter((r) => !OCULTAS.test(`${r.clave} ${r.pregunta}`) && String(r.respuesta ?? '').trim())
    .map((r) => {
      const rot = rotuloDe(r);
      return { rotulo: rot?.[1] || r.pregunta, pregunta: r.pregunta, respuesta: String(r.respuesta), clave: rot?.[2] || null };
    });

  const notas = ficha?.comunicacion?.notas || [];
  const setting = notas.filter((x) => x.rol === 'setter' && String(x.texto || '').trim()).slice(-6);
  const equipo = notas.filter((x) => x.rol !== 'setter' && x.rol !== 'system' && String(x.texto || '').trim()).slice(-4);
  const triage = ficha?.triage?.viene_de_triage || null;
  const conf = ficha?.confirmacion || {};
  const confirmacion = {
    comoViene: conf.como_viene?.clave && conf.como_viene.clave !== 'pendiente' ? conf.como_viene.label : null,
    dolores: (conf.dolores || []).map((d) => d.label).filter(Boolean),
    nota: conf.nota || null,
    mensaje: conf.mensaje?.texto || null,
  };

  // Lo que lee el lector en vivo, con de dónde salió («Lo dijo en el formulario»).
  const fuentes = [
    ...formulario.map((r) => ({ q: r.rotulo, a: r.respuesta, origen: 'el formulario' })),
    ...setting.map((x) => ({ q: 'Setting', a: x.texto, origen: 'el setting' })),
    ...(triage?.nota ? [{ q: 'Triage', a: triage.nota, origen: 'el triage' }] : []),
    ...(confirmacion.dolores.length ? [{ q: 'Dolores', a: confirmacion.dolores.join(', '), origen: 'la confirmación' }] : []),
    ...(confirmacion.nota ? [{ q: 'Confirmación', a: confirmacion.nota, origen: 'la confirmación' }] : []),
  ];

  // Pistas: al lado de la pregunta, lo que ya contestó en otro lado, para no volver a preguntarlo.
  const pistas = {};
  const pista = (clave, origen, texto) => { if (texto) (pistas[clave] = pistas[clave] || []).push({ origen, texto: corto(texto) }); };
  formulario.forEach((r) => r.clave && pista(r.clave, 'Formulario', r.respuesta));
  if (confirmacion.dolores.length) pista('problema', 'Confirmación', confirmacion.dolores.join(', '));

  const examenTexto = id.examen || formulario.find((r) => r.rotulo === 'Examen')?.respuesta || '';
  const examen = examenDelGuion(examenTexto);
  const textoTodo = [...formulario.map((r) => r.respuesta), ...setting.map((x) => x.texto), triage?.nota || ''].join(' ');

  return {
    nombre: id.nombre || '',
    primerNombre: primerNombre(id.nombre),
    examen,
    examenTexto,
    pais: PAIS_EXAMEN[examen] || null,
    setter: id.setter?.nombre || null,
    segmento: id.segmento || null,
    formulario,
    setting,
    equipo,
    triage,
    confirmacion,
    fuentes,
    pistas,
    decisor: decisorDeRespuestas(respuestas),
    especialidades: especialidadesEn(textoTodo),
  };
}

/**
 * El estado con el que arranca un proceso nuevo: lo que ya se sabe viene puesto y, si contesta una pregunta del
 * guion, la pregunta queda «ya lo dijo antes» (`c[id] = 'auto'`): se ve tildada, colapsada y se puede editar.
 */
export function estadoInicial(ctx) {
  const c = {};
  const f = { nombre: ctx.primerNombre, examen: ctx.examen };
  if (ctx.especialidades.length) {
    f.esp_sel = ctx.especialidades.slice(0, 3).join('|');
    f.especialidad = ctx.especialidades.slice(0, 3).join(', ');
    if (ctx.especialidades.length === 1) f.esp_elegida = ctx.especialidades[0];
    c.qesp = 'auto';
  }
  if (ctx.decisor?.solo === true) {
    c.bt_auto = 'solo';
    c.qbt_auto = 'auto';
  } else if (ctx.decisor?.solo === false) {
    c.bt_auto = 'apoyo';
    c.qbt_auto = 'auto';
    f.bt_auto_apoyo = ctx.decisor.texto;
  }
  return { v: 1, c, f, nd: {}, ia: [], cl: {}, ses: null, etapa: '0' };
}
