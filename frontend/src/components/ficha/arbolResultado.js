// El árbol de reporte de la llamada, como función pura: sin React, sin `useState`, sin HTTP.
//
// Dado el objeto de respuestas devuelve la pregunta actual, sus opciones, los hitos del stepper
// y qué falta para poder avanzar. El componente (`tabs/TabResultado.jsx`) solo guarda el objeto
// de respuestas y pinta lo que este módulo dice.
//
// El inventario de preguntas y de dónde salió cada rama está en `arbolResultado.preguntas.js`.

import { PREGUNTAS, PAGA_DESPUES, vaASegunda } from './arbolResultado.preguntas';
import { esVenta, esPago, esCompleto, quedaSaldo, fechaCorta } from './arbolResultado.venta';

export * from './arbolResultado.preguntas';
export * from './arbolResultado.venta';
export * from './arbolResultado.revision';
export { construirPayload, notaFinal, fechaHoraAIso } from './arbolResultado.payload';

// Clave interna donde se anotan los pasos de formulario ya confirmados. Los pasos de opciones no
// la necesitan: se consideran contestados cuando su campo tiene valor.
const PASOS = '_pasos';
// Lo que tenía una pregunta de opciones antes de que «Corregir» la reabriera: si se vuelve a
// elegir lo mismo, el resto del camino sigue valiendo y no hay que contestarlo de nuevo.
const ANTES = '_antes';

// Las preguntas fijas (`fija: true`) arrancan contestadas: no son pantalla, se corrigen en la revisión.
export const estadoInicial = () => ({ [PASOS]: PREGUNTAS.filter((q) => q.fija).map((q) => q.clave) });
export const reiniciar = () => estadoInicial();

const indiceDe = (clave) => PREGUNTAS.findIndex((q) => q.clave === clave);
const resolver = (valor, r, c) => (typeof valor === 'function' ? valor(r, c) : valor);

/** Opciones y campos de una pregunta, ya resueltos (pueden ser funciones de las respuestas). */
export function normalizar(pregunta, respuestas, contexto = {}) {
  if (!pregunta) return null;
  return {
    ...pregunta,
    opciones: resolver(pregunta.opciones, respuestas, contexto) || [],
    campos: resolver(pregunta.campos, respuestas, contexto) || [],
    enunciado: resolver(pregunta.enunciado, respuestas, contexto),
    ayuda: resolver(pregunta.ayuda, respuestas, contexto) || null,
  };
}

const contestada = (q, r) => (q.tipo === 'formulario'
  ? (r[PASOS] || []).includes(q.clave)
  : r[q.campo] !== undefined && r[q.campo] !== null);

const aplicable = (q, r, c) => (typeof q.cuando === 'function' ? !!q.cuando(r, c) : true);

/** Las preguntas que el camino recorrido vuelve aplicables, en orden. */
export function caminoActivo(respuestas = {}, contexto = {}) {
  return PREGUNTAS.filter((q) => aplicable(q, respuestas, contexto));
}

/** La pregunta que toca contestar, o `null` si el árbol está completo. */
export function preguntaActual(respuestas = {}, contexto = {}) {
  const pendiente = caminoActivo(respuestas, contexto).find((q) => !contestada(q, respuestas));
  return normalizar(pendiente, respuestas, contexto);
}

/** ¿Ya se eligió la primera opción? Antes de eso se muestran las 4 tarjetas grandes. */
export const arrancado = (respuestas = {}) => respuestas.res !== undefined
  || respuestas.contacto_result !== undefined || respuestas.venta_directa === true;

/**
 * Entra directo a la venta, sin reportar la llamada: una renovación, un upsell, una cuota o una
 * venta cerrada por fuera. Es lo que hacía «Registrar venta / pago» del historial del cliente, que
 * abría el wizard aparte; acá es la misma rama de venta del árbol, dentro de la ficha.
 */
export const ventaDirecta = (respuestas = {}) => ({ ...respuestas, venta_directa: true });

/** El árbol está completo cuando arrancó y no queda ninguna pregunta aplicable sin contestar. */
export const completo = (respuestas = {}, contexto = {}) => arrancado(respuestas)
  && preguntaActual(respuestas, contexto) === null;

// --- validación ---------------------------------------------------------------------------

const vacio = (v) => v === undefined || v === null || v === ''
  || (Array.isArray(v) && v.length === 0);

export function faltaDelCampo(campo, respuestas) {
  const valor = respuestas[campo.campo];
  if (campo.minimoTexto) {
    const largo = String(valor || '').trim().length;
    if (largo < campo.minimoTexto) {
      return campo.falta
        || `${campo.label} (mínimo ${campo.minimoTexto} caracteres, llevás ${largo})`;
    }
    return null;
  }
  if (campo.tipo === 'monto') {
    const n = parseFloat(valor);
    const minimo = campo.minimo ?? 0;
    if (Number.isNaN(n) || n < minimo) return campo.falta || `Cargá ${campo.label}`;
    return null;
  }
  if (vacio(valor)) return campo.falta || `Completá ${campo.label}`;
  return null;
}

/**
 * Qué falta para poder confirmar el paso actual, en palabras. La lista es la fuente de verdad:
 * `puedeAvanzar` se deriva de ella y no al revés, para que el closer nunca vea un botón gris sin
 * saber por qué (misma decisión que el `faltantes[]` de CloserWorkflowPage 3134-3145).
 */
export function faltantes(respuestas = {}, contexto = {}) {
  return faltantesDe(preguntaActual(respuestas, contexto), respuestas, contexto);
}

/** Lo mismo que `faltantes`, pero para una pregunta dada (la revisión edita una ya contestada). */
export function faltantesDe(q, respuestas = {}, contexto = {}) {
  if (!q) return [];
  if (q.tipo !== 'formulario') return ['Elegí una de las opciones'];
  const lista = q.campos
    .filter((campo) => campo.requerido)
    .map((campo) => faltaDelCampo(campo, respuestas))
    .filter(Boolean);
  const extra = typeof q.validar === 'function' ? q.validar(respuestas, contexto) || [] : [];
  return [...lista, ...extra];
}

export const puedeAvanzar = (respuestas = {}, contexto = {}) => faltantes(respuestas, contexto).length === 0;

// --- transiciones ------------------------------------------------------------------------

/**
 * Contesta un paso: mezcla los valores y lo marca como hecho.
 *
 * Una pregunta de opciones que CAMBIA de respuesta borra lo que quedaba aguas abajo, antes de
 * mezclar: la rama vieja no puede quedar colgada (cambiar «Asistió» por «Canceló» dejaba el
 * decisor puesto). Si la respuesta es la misma que tenía —el closer tocó «Corregir» y eligió lo
 * mismo— o el paso es un formulario, el resto del camino sigue valiendo: es el «Guardar y volver»
 * del wizard de venta, que corregía un dato sin obligar a rehacer los veinte pasos que siguen.
 * Lo que un dato corregido vuelve aplicable (más saldo → cronograma) se pregunta igual, porque
 * `preguntaActual` busca el primer paso aplicable sin contestar.
 */
export function responder(respuestas = {}, clave, valores = {}) {
  const idx = indiceDe(clave);
  if (idx < 0) return respuestas;
  const q = PREGUNTAS[idx];
  const { [ANTES]: antes = {}, ...limpio } = respuestas;
  const previo = q.tipo === 'formulario' ? undefined
    : (Object.prototype.hasOwnProperty.call(antes, q.campo) ? antes[q.campo] : respuestas[q.campo]);
  const cambiaLaRama = q.tipo !== 'formulario' && previo !== undefined && previo !== null
    && previo !== valores[q.campo];

  let pasos = respuestas[PASOS] || [];
  if (cambiaLaRama) {
    pasos = pasos.filter((p) => {
      const i = indiceDe(p);
      return i >= 0 && i <= idx;
    });
    PREGUNTAS.slice(idx + 1).forEach((siguiente) => {
      // Solo se limpian los campos de las preguntas de opciones: son de una sola pregunta cada
      // una. Los campos de formulario se comparten a propósito entre pasos (hoy `notes` es el
      // mismo textarea en «qué pasó» y en «ángulo del seguimiento»).
      if (siguiente.tipo !== 'formulario') delete limpio[siguiente.campo];
    });
  }
  const restantes = Object.fromEntries(Object.entries(antes).filter(([k]) => k !== q.campo));
  return {
    ...limpio,
    ...valores,
    ...(Object.keys(restantes).length && !cambiaLaRama ? { [ANTES]: restantes } : {}),
    [PASOS]: [...new Set([...pasos, clave])],
  };
}

/** Edición de campos sin confirmar el paso (lo que se tipea mientras el formulario está abierto). */
export const actualizar = (respuestas = {}, parche = {}) => ({ ...respuestas, ...parche });

/** Vuelve atrás: desmarca el paso y deja la pregunta lista para contestarse de nuevo. */
export function volverA(respuestas = {}, clave) {
  const idx = indiceDe(clave);
  if (idx < 0) return respuestas;
  const q = PREGUNTAS[idx];
  const limpio = { ...respuestas, [PASOS]: (respuestas[PASOS] || []).filter((p) => p !== clave) };
  if (q.tipo !== 'formulario') {
    // Se recuerda lo que tenía para saber, al contestar, si el closer cambió de rama o no.
    if (respuestas[q.campo] !== undefined) {
      limpio[ANTES] = { ...(respuestas[ANTES] || {}), [q.campo]: respuestas[q.campo] };
    }
    delete limpio[q.campo];
  }
  return limpio;
}

/**
 * La pregunta a la que lleva «Anterior»: la última ya contestada antes de la que toca, o antes de
 * la revisión si el árbol está completo. `null` si no hay ninguna.
 */
export function preguntaAnterior(respuestas = {}, contexto = {}) {
  const camino = caminoActivo(respuestas, contexto);
  const actual = preguntaActual(respuestas, contexto);
  const hasta = actual ? camino.findIndex((q) => q.clave === actual.clave) : camino.length;
  for (let i = hasta - 1; i >= 0; i -= 1) {
    if (!camino[i].fija && contestada(camino[i], respuestas)) return normalizar(camino[i], respuestas, contexto);
  }
  return null;
}

/**
 * «Anterior»: reabre la pregunta de antes, con lo que se había contestado todavía puesto. Si se
 * vuelve a contestar igual, el resto del camino sigue valiendo (ver `responder`). Desde la
 * primera pregunta de una venta directa vuelve a las cuatro tarjetas de la llamada. `null` si no
 * hay adónde volver.
 */
export function anterior(respuestas = {}, contexto = {}) {
  const previa = preguntaAnterior(respuestas, contexto);
  if (previa) return volverA(respuestas, previa.clave);
  if (respuestas.venta_directa === true) {
    const { venta_directa: _descartada, ...resto } = respuestas;
    return resto;
  }
  return null;
}

/** Lo elegido en una pregunta de opciones, aunque «Anterior» o «Corregir» la hayan reabierto. */
export const elegida = (respuestas = {}, campo) => (respuestas[campo] !== undefined
  ? respuestas[campo] : respuestas[ANTES]?.[campo]);

// --- hitos del stepper -------------------------------------------------------------------

const ETIQUETA_RES = {
  asistio: 'Asistió', no_asistio: 'No asistió', cancelo: 'Canceló', reagenda: 'Reagenda',
};

// Lo que ya dice que NO hay venta: no asistió, canceló o reagendó, no se presentó la oferta, no
// cerró, o el contacto de la cadencia terminó en algo que no es un cobro.
const SIN_VENTA_RES = ['no_asistio', 'cancelo', 'reagenda'];
const SIN_VENTA_CONTACTO = ['no_resp', 'contesto', 'agendo', 'no_paga'];
const sinVenta = (r) => SIN_VENTA_RES.includes(r.res) || r.offer_presented === false
  || r.cierre === false || r.cierre === PAGA_DESPUES || SIN_VENTA_CONTACTO.includes(r.contacto_result);

// El siguiente paso que se eligió en la rama sin venta, con la fecha si ya se puso. `null` mientras
// no se eligió ninguno. `malo` = el lead se pierde.
function siguientePaso(r, contexto) {
  const conFecha = (texto, fecha) => (fecha ? `${texto} · ${fechaCorta(fecha)}` : texto);
  const elegido = r.nocierre_next || r.nopres_next || r.noshow_next || r.cancel_next;
  if (vaASegunda(r)) return { sub: conFecha('2ª llamada', r.nueva_fecha_agenda) };
  if (r.cierre === PAGA_DESPUES) return r.fecha_seguimiento ? { sub: conFecha('Paga', r.fecha_seguimiento) } : null;
  if (r.cancel_next === 'reagendar' || r.noshow_next === 'reagendar' || r.reag_dejo_fecha === true
    || r.contacto_result === 'agendo') {
    if (r.reag_dejo_fecha === false) return { sub: conFecha('Seguimiento', r.fecha_seguimiento) };
    return { sub: conFecha('Nueva llamada', r.nueva_fecha_agenda) };
  }
  if (r.reag_dejo_fecha === false || elegido === 'seguimiento' || r.sig_action === 'next') {
    return { sub: conFecha('Seguimiento', r.fecha_seguimiento) };
  }
  if (r.sig_action === 'close') return { sub: 'Seguimiento cerrado', malo: true };
  if (r.contacto_result === 'no_paga') return { sub: 'Baja del cliente', malo: true };
  if (contexto.modo === 'cobro' && ['no_resp', 'contesto'].includes(r.contacto_result)) {
    return { sub: conFecha('Próximo cobro', r.fecha_seguimiento) };
  }
  if (elegido === 'no_lead') return { sub: 'No Lead', malo: true };
  if (elegido === 'cortar') return { sub: 'Acceso cortado', malo: true };
  if (['perdido', 'descartar'].includes(elegido)) return { sub: 'Lead descartado', malo: true };
  return null;
}

/**
 * Los hitos del resultado con su subtítulo en vivo. `estado` ∈ hecho | alerta | pendiente, el
 * contrato de `<StepperFicha>`: alcanzado va en verde, alcanzado-pero-malo en ámbar, el resto gris.
 *
 * El recorrido cambia con lo que se responde (pedido de Mario, 23/10/2026): Deuda y Upsell solo
 * existen si puede haber venta; cuando ya se sabe que no la hay, el último hito es el siguiente
 * paso (2ª llamada, seguimiento, descarte). Y si el lead no estuvo en la llamada tampoco hay Cierre.
 */
export function hitos(respuestas = {}, contexto = {}) {
  const r = respuestas;
  const conDecisor = r.with_decision_maker === undefined || r.with_decision_maker === null
    ? '' : (r.with_decision_maker ? ' · con decisor' : ' · sin decisor');
  const cerro = r.cierre === undefined || r.cierre === null
    ? (['cerro', 'pago'].includes(r.contacto_result) || r.venta_directa === true ? true : null) : r.cierre;

  // La deuda y el upsell no se preguntan aparte: salen del tipo de pago (Renovación y Upsell son
  // su propio hito) y de los montos. Se sabe si queda deuda cuando es un pago completo o cuando
  // ya se cargaron el precio y lo cobrado.
  const tipo = esVenta(r) ? r.tipo_pago_simple : undefined;
  const deudaSabida = !!tipo && (esCompleto(r)
    || ['venta_montos', 'pago_monto'].some((k) => (r[PASOS] || []).includes(k)));
  const deuda = deudaSabida ? quedaSaldo(r, contexto) : null;
  const up = !tipo ? null : ({ Renovacion: 'Renovación', Upsell: 'Upsell' }[tipo] || 'none');

  // En la cadencia de seguimiento la llamada ya se reportó: el hito «Resultado» muestra en qué
  // intento va, no «Sin reportar».
  const enCadencia = ['seguimiento', 'cobro'].includes(contexto.modo) || !!r.contacto_result;
  const subResultado = () => {
    if (r.venta_directa === true) return 'Venta directa';
    if (contexto.modo === 'cobro') return 'Seguimiento de cobro';
    if (enCadencia) return `Seguimiento ${contexto.intento || 1} de 4`;
    if (!r.res) return 'Sin reportar';
    return `${ETIQUETA_RES[r.res] || r.res}${conDecisor}`;
  };
  const subCierre = () => {
    if (cerro === null) return r.offer_presented === false ? 'Sin oferta' : 'Pendiente';
    if (cerro === PAGA_DESPUES) return 'Aceptó · paga después';
    if (!cerro) return 'No cerró';
    return esPago(r) ? 'Pago' : 'Venta cerrada';
  };
  const subUpsell = () => {
    if (up === null) return 'Renovación o upsell';
    return up === 'none' ? 'Ninguno' : up;
  };

  const definicion = [
    { clave: 'confirmado', label: 'Confirmado', sub: 'Agenda confirmada', alcanzado: true, malo: false },
    { clave: 'resultado', label: 'Resultado', sub: subResultado(), alcanzado: arrancado(r) || enCadencia, malo: (!!r.res && r.res !== 'asistio') || contexto.seguimientoTipo === 'no_tomada' },
  ];
  // Sin el lead en la llamada (o en un contacto de la cadencia que no fue un cobro) no hubo cierre.
  if (!SIN_VENTA_RES.includes(r.res) && !SIN_VENTA_CONTACTO.includes(r.contacto_result)) {
    // «Sin oferta» cuenta como hito alcanzado-pero-malo: es un desenlace definitivo de la
    // llamada, no un paso que todavía falte dar (el mockup lo dejaba en gris).
    definicion.push({ clave: 'cierre', label: 'Cierre', sub: subCierre(), alcanzado: cerro !== null || r.offer_presented === false, malo: cerro === false || r.offer_presented === false });
  }
  if (sinVenta(r)) {
    const paso = siguientePaso(r, contexto);
    definicion.push({ clave: 'siguiente', label: 'Siguiente paso', sub: paso?.sub || 'Por elegir', alcanzado: !!paso, malo: !!paso?.malo });
  } else {
    definicion.push(
      { clave: 'deuda', label: 'Deuda', sub: deuda === null ? 'Pendiente' : (deuda ? 'Con deuda' : 'Sin deuda'), alcanzado: deuda !== null, malo: deuda === true },
      { clave: 'upsell', label: 'Upsell', sub: subUpsell(), alcanzado: !!up && up !== 'none', malo: false },
    );
  }

  return definicion.map((h) => ({
    clave: h.clave,
    label: h.label,
    sub: h.sub,
    estado: h.alcanzado ? (h.malo ? 'alerta' : 'hecho') : 'pendiente',
  }));
}

// --- resumen para la pantalla de revisión ------------------------------------------------

const etiquetaOpcion = (q, valor) => {
  const encontrada = (q.opciones || []).flatMap((o) => [o, ...(o.hijos || [])]).find((o) => o.valor === valor);
  return encontrada ? encontrada.label : String(valor);
};

/**
 * Todo lo recolectado, en filas `rótulo / valor`, para que el closer lo revise antes de guardar.
 * Solo se listan los pasos efectivamente contestados: el resumen es la prueba de que nada quedó
 * a medias.
 */
export function resumen(respuestas = {}, contexto = {}) {
  const filas = [];
  caminoActivo(respuestas, contexto).forEach((cruda) => {
    if (!contestada(cruda, respuestas)) return;
    const q = normalizar(cruda, respuestas, contexto);
    if (q.tipo !== 'formulario') {
      filas.push({ clave: q.clave, label: q.enunciado, valor: etiquetaOpcion(q, respuestas[q.campo]) });
      return;
    }
    q.campos.forEach((campo) => {
      const crudo = respuestas[campo.campo];
      // `resumir` es para lo que en crudo no se lee (un id de cuota, un mapa de montos): el
      // campo dice cómo contarse. Puede devolver null para no ocupar una fila.
      if (campo.enResumen === false || (vacio(crudo) && !campo.resumir)) return;
      let valor;
      if (campo.resumir) valor = campo.resumir(crudo, respuestas, contexto);
      else if (campo.etiquetas && campo.etiquetas[String(crudo)]) valor = campo.etiquetas[String(crudo)];
      else valor = formatoValor(crudo);
      if (valor === null || valor === undefined || valor === '') return;
      filas.push({ clave: `${q.clave}.${campo.campo}`, paso: q.clave, label: campo.label, valor });
    });
  });
  return filas;
}

function formatoValor(valor) {
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  if (Array.isArray(valor)) {
    return valor.map((v) => (typeof v === 'object' && v !== null
      ? Object.values(v).filter(Boolean).join(' · ') : String(v))).filter(Boolean).join(', ');
  }
  if (valor && typeof valor === 'object') {
    return Object.entries(valor).map(([k, v]) => `${k}: ${v}`).join(' · ');
  }
  return String(valor);
}

/** ¿Quedó deuda? Decide si al guardar el modal ofrece seguir en la pestaña «Acciones». */
export const quedaDeuda = (respuestas = {}, contexto = {}) => esVenta(respuestas)
  && !esCompleto(respuestas) && quedaSaldo(respuestas, contexto);

// Desde dónde cuenta el progreso de la venta: la primera pregunta de su rama (la venta directa
// arranca eligiendo qué registra; el pago del seguimiento de cobro, eligiendo qué paga).
const PRIMERAS_DE_LA_VENTA = ['que_registra', 'venta_datos', 'pago_que'];

/**
 * «Paso 3 de 17» de la venta, como el contador del wizard. El total cambia mientras se contesta
 * (si queda saldo aparece el cronograma): se cuenta el camino que HOY es aplicable.
 */
export function progresoVenta(respuestas = {}, contexto = {}) {
  if (!esVenta(respuestas)) return null;
  const camino = caminoActivo(respuestas, contexto);
  const desde = camino.findIndex((q) => PRIMERAS_DE_LA_VENTA.includes(q.clave));
  if (desde < 0) return null;
  const tramo = camino.slice(desde);
  const actual = preguntaActual(respuestas, contexto);
  const pasos = tramo.map((q) => q.clave);
  if (!actual) return { paso: tramo.length, total: tramo.length, listo: true, pasos };
  const paso = tramo.findIndex((q) => q.clave === actual.clave);
  if (paso < 0) return null;
  return { paso: paso + 1, total: tramo.length, listo: false, pasos };
}
