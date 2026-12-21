// Traducción de las respuestas del árbol al payload que espera el backend.
//
// Es el archivo que garantiza el «no se pierde nada»: acá se reproduce, campo por campo, lo que
// hoy viaja desde `CloserWorkflowPage.jsx`:
//   · `buildSalePayload()` (1601-1638) → bloque `venta`
//   · los `POST /closer/deck/<id>` encadenados en `handleRegisterSale` (1640-1804) → bloques
//     `acceso_academia`, `seguimiento_cobro`, `agenda`, `cuota_cobrada`, `plan_cuotas`, `liquidar`
//   · los `POST /closer/deck/<id>` de `follow` (3087-3099) y de `saveSeguimientoReport`
//     (2048-2162) → bloque `deck`
//   · los `POST /closer/appointments/<id>/process` de `handleConfirmReason` → bloque `process`
//   · los `PATCH /closer/appointments/<id>` de `second`/`reagSi`/`agendo` → bloque `reagenda`
//   · `POST /closer/deck/referrals/manual` (2057) → bloque `referidos`
// `respuestas` va crudo al final: si mañana aparece un campo nuevo, el backend lo tiene igual.

import {
  esVenta, esNueva, esCompleto, esCuota, esRenovacionOUpsell, pagadoAntes, saldoPrevio, quedaSaldo, armaPlan,
  cobraCuotaExistente, cantidadCuotas, fechasCuotas, montosCuotas, saldoVenta, fechaCorta,
} from './arbolResultado.venta';
import { PAGA_DESPUES, vaASegunda, decisorContradice, tipoDeMovida } from './arbolResultado.preguntas';
import { esTransferencia } from './transferencia';
import { esElite, ofertaElite } from './arbolResultado.elite';

const num = (v) => (v === '' || v === undefined || v === null ? undefined : parseFloat(v));
const sinArroba = (v) => (v ? String(v).replace(/@/g, '').trim() : '');
const sinMas = (v) => (v ? String(v).replace(/\+/g, '').trim() : '');

/**
 * `YYYY-MM-DD` + `HH:MM` locales → ISO UTC. Equivale a `localInputsToUtcIso` de
 * CloserWorkflowPage: las partes se leen como locales a propósito, porque `new Date('YYYY-MM-DD')`
 * las lee como medianoche UTC y en América eso es el día anterior.
 */
export function fechaHoraAIso(fecha, hora = '12:00') {
  if (!fecha) return null;
  const [y, m, d] = String(fecha).split('-').map(Number);
  const [hh, mm] = String(hora || '12:00').split(':').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, hh || 0, mm || 0, 0).toISOString();
}

/** `marca_temporal` de la venta: la fecha elegida con la hora actual, en `es-ES` local. */
function marcaTemporal(fecha, ahora) {
  const [y, m, d] = String(fecha || '').split('-').map(Number);
  const base = y && m && d
    ? new Date(y, m - 1, d, ahora.getHours(), ahora.getMinutes(), ahora.getSeconds())
    : ahora;
  return base.toLocaleString('es-ES');
}

/**
 * La nota que se guarda como `closer_notes`, con el prefijo de modalidad y el sufijo de referidos.
 * Se reproduce tal cual está hoy en `saveSeguimientoReport` (2070-2087) porque es el texto que el
 * equipo lee en la bitácora.
 */
export function notaFinal(r = {}) {
  const prefijo = (r.modalidad || []).length ? `[Modalidad: ${r.modalidad.join(', ')}] ` : '';
  let refs = '';
  if (r.refs_ask === 'si') {
    const filas = r.refs_rows || [];
    const conContacto = filas.filter((f) => f.nombre?.trim() && f.contacto?.trim());
    const sinContacto = filas.filter((f) => f.nombre?.trim() && !f.contacto?.trim());
    const partes = [];
    if (conContacto.length) partes.push(`${conContacto.length} referido(s) con datos → agenda creada`);
    if (sinContacto.length) partes.push(`Referido(s) sin datos: ${sinContacto.map((f) => f.nombre.trim()).join(', ')}`);
    if (partes.length) refs = ` | Referidos: ${partes.join('; ')}`;
  } else if (r.refs_ask === 'no') {
    refs = ' | Se pidieron referidos, no dejó.';
  } else if (r.refs_ask === 'no_pedido') {
    refs = ' | No se pidieron referidos.';
  }
  // «No va a pagar» del cobro cierra el seguimiento con su propio motivo, como hacía el mazo.
  const motivo = r.contacto_result === 'no_paga' ? 'No va a pagar'
    : (r.sig_action === 'close' && r.cierre_motivo) || null;
  const cierre = motivo ? ` | Motivo de cierre: ${motivo}` : '';
  // Sin texto libre la nota empezaba con el separador («| Se pidieron referidos…»).
  return `${prefijo}${r.notes || ''}${cierre}${refs}`.trim().replace(/^\|\s*/, '');
}

// La nota cuando el closer no escribió nada: la misma que ponía el mazo en cada rama, para que la
// bitácora diga qué pasó y no un «Reporte de llamada» genérico.
function notaPorDefecto(r) {
  if (vaASegunda(r)) return 'Agendó 2ª llamada';
  if (r.reag_dejo_fecha === true) return `Reagendado por: ${motivoDeRama(r) || 'Sin especificar'}`;
  if (r.cierre === PAGA_DESPUES) return seguimientoDeRama(r).sub;
  if (seguimientoDeRama(r)) return 'Programó seguimiento';
  return 'Reporte de llamada';
}

const bloqueReferidos = (r) => ({
  // `no_pedido` es el `null` de hoy (`refs_ask: null` = «no se lo pedí»), explícito para no
  // confundir «no se preguntó» con «se preguntó y no dejó».
  pedido: r.refs_ask ?? null,
  filas: (r.refs_rows || []).filter((f) => (f.nombre || '').trim()),
  // Mismas claves que usa hoy el wizard de venta, para no perder ninguna de las dos grafías.
  referralAsked: r.refs_ask === 'si' ? 'got' : r.refs_ask === 'no' ? 'asked' : 'no',
  referralCount: (r.refs_rows || []).filter((f) => (f.nombre || '').trim()).length,
});

// El motivo escrito de lo que el closer marcó a mano (ADR-W066). Cada rama tiene su campo, así el
// texto de una rama que se abandonó con «Anterior» no viaja en la nueva.
const MOTIVO_ESTADO = { no_asistio: 'motivo_noshow', cancelo: 'motivo_cancelo', reagenda: 'motivo_reagenda' };
const motivoEstado = (r) => (MOTIVO_ESTADO[r.res] ? String(r[MOTIVO_ESTADO[r.res]] || '').trim() || null : null);

// Motivo de la rama recorrida: el mismo texto que escribió el closer (ya no hay opciones fijas).
const motivoDeRama = motivoEstado;

// `seguimiento_sub` es String(255) en la base: un motivo largo lo rompería y el closer no podría guardar.
const enSub = (texto) => {
  const t = String(texto || '').replace(/\s+/g, ' ').trim() || 'Sin especificar';
  return t.length > 180 ? `${t.slice(0, 177)}...` : t;
};

// Tipo y subestado del seguimiento, tal como los arma hoy cada rama antes de llegar a `follow`.
function seguimientoDeRama(r, contexto = {}) {
  if (r.cierre === PAGA_DESPUES) return { tipo: 'tomada', sub: `Aceptó · paga el ${fechaCorta(r.fecha_seguimiento)}` };
  if (r.nocierre_next === 'seguimiento') {
    return {
      tipo: 'tomada',
      sub: contexto.esMomentum || contexto.momentum ? 'Momentum · oferta presentada'
        : r.with_decision_maker ? 'Decisión pendiente · con decisor' : 'Sin decisor · oferta presentada',
    };
  }
  if (r.nopres_next === 'seguimiento') return { tipo: 'tomada', sub: 'Falta agendar 2ª llamada' };
  if (r.noshow_next === 'seguimiento') return { tipo: 'no_tomada', sub: `No show: ${enSub(motivoDeRama(r))}` };
  if (r.cancel_next === 'seguimiento') return { tipo: 'no_tomada', sub: `Cancelación: ${enSub(motivoDeRama(r))}` };
  if (r.reag_dejo_fecha === false) return { tipo: 'no_tomada', sub: 'Reprogramó sin fecha' };
  return null;
}

// El resultado de la llamada que deja el primer seguimiento. Una reagenda sin fecha es una
// reprogramación y una cancelación es una cancelación: antes las dos se guardaban «No Show» y el
// lead contaba como no show en la ficha y en Mis datos (26/10/2026). Para todos desde el 16/11/2026.
function resultadoDeSeguimiento(r, seg) {
  if (seg.tipo === 'tomada') return 'Show up';
  if (r.reag_dejo_fecha === false) return 'Reagendado';
  if (r.cancel_next === 'seguimiento') return 'Cancelado';
  return 'No Show';
}

// `process` = las acciones que hoy pasan por `POST /closer/appointments/<id>/process`.
function bloqueProcess(r, contexto = {}) {
  const descarte = { perdido: 'Lead Perdido', descartar: 'Lead Perdido', no_lead: 'No Lead' };
  const elegido = [r.nocierre_next, r.nopres_next, r.noshow_next, r.cancel_next]
    .find((v) => v && descarte[v]);
  // Cerrar la cadencia de venta es perder el lead: no queda en seguimiento sin fin (13/11/2026).
  if (!elegido && r.sig_action === 'close' && contexto.seguimientoTipo !== 'cerrada') {
    return { status: 'Lead Perdido', role: 'closer', note: r.cierre_motivo || 'Seguimiento cerrado',
      with_decision_maker: r.with_decision_maker ?? null, offer_presented: r.offer_presented ?? null };
  }
  if (!elegido) return null;
  return {
    status: descarte[elegido],
    role: 'closer',
    // Como en el mazo: en el no show, el motivo escrito va delante del comentario libre en vez de perderse.
    note: r.noshow_next === 'descartar' && motivoDeRama(r) && r.motivo_descarte
      ? `${motivoDeRama(r)}. ${r.motivo_descarte}`
      : (r.motivo_descarte || motivoDeRama(r) || null),
    with_decision_maker: r.with_decision_maker ?? null,
    offer_presented: r.offer_presented ?? null,
  };
}

// `reagenda` = los `PATCH /closer/appointments/<id>` con `start_time` nuevo.
function bloqueReagenda(r) {
  const iso = fechaHoraAIso(r.nueva_fecha_agenda, r.nueva_hora_agenda);
  if (!iso) return null;
  const modo = vaASegunda(r) ? 'segunda_llamada'
    : r.contacto_result === 'agendo' ? 'seguimiento_agendo' : 'reagenda';
  if (modo !== 'segunda_llamada') return { start_time: iso, modo };
  // Lo que se eligió al agendarla (ADR-W339). Solo viaja lo que se marcó: sin nada, el pedido es el de siempre.
  const mensaje = r.mensaje_dari_on === true ? String(r.mensaje_dari || '').trim() : '';
  return {
    start_time: iso, modo,
    // Solo para la hora que se revisó: si después se cambió en la revisión, el servidor la vuelve a revisar.
    ...(r.horario_estado === 'ocupado' && r.horario_forzado === true && r.horario_iso === iso ? { forzar: true } : {}),
    ...(r.crear_evento === false ? { sin_evento: true } : {}),
    ...(r.avisar_discord === false ? { sin_discord: true } : {}),
    ...(mensaje ? { mensaje } : {}),
  };
}

/** El `POST /closer/deck/<appt>` que corresponde al camino recorrido. */
function bloqueDeck(r, contexto) {
  const notas = notaFinal(r) || notaPorDefecto(r);
  const base = {
    closer_notes: notas,
    with_decision_maker: r.with_decision_maker ?? null,
    offer_presented: r.offer_presented ?? null,
  };
  // Segunda llamada o reagenda con fecha: vuelve a confirmaciones.
  if (vaASegunda(r) || r.reag_dejo_fecha === true || r.noshow_next === 'reagendar') {
    return { ...base, confirm_status: 'por_confirmar', result: 'Pendiente' };
  }
  // Cadencia de seguimiento: el lead contestó y dejó fecha nueva.
  if (r.contacto_result === 'agendo') {
    return {
      ...base, confirm_status: 'por_confirmar', result: 'Pendiente', contact_result: r.contacto_result,
      seguimiento_realizado: true, fecha_seguimiento: null,
    };
  }
  // Seguimiento de cobro: el cliente avisó que no va a pagar y sale de la cola.
  if (contexto.modo === 'cobro' && r.contacto_result === 'no_paga') {
    return { ...base, contact_result: r.contacto_result, seguimiento_realizado: true, fecha_seguimiento: null };
  }
  // Seguimiento de cobro: no respondió o siguen conversando. Sigue vivo en la cola de cobros con la
  // fecha del próximo intento, que el mazo guardaba también como fecha de cobro.
  if (contexto.modo === 'cobro' && ['no_resp', 'contesto'].includes(r.contacto_result)) {
    return {
      ...base,
      contact_result: r.contacto_result,
      seguimiento_realizado: false,
      seguimiento_intento: Math.min(4, (contexto.intento || 1) + 1),
      fecha_seguimiento: r.fecha_seguimiento || null,
      fecha_seguimiento_cobro: r.fecha_seguimiento || null,
      seguimiento_tipo: 'cerrada',
      followup_reminder_enabled: !!r.followup_reminder_enabled,
      followup_reminder_time: r.followup_reminder_time || null,
    };
  }
  // Cadencia de seguimiento: se cierra.
  if (r.sig_action === 'close') {
    return { ...base, contact_result: r.contacto_result, seguimiento_realizado: true, fecha_seguimiento: null };
  }
  // Cadencia de seguimiento: sigue vivo, se incrementa el intento.
  if (r.sig_action === 'next') {
    return {
      ...base,
      contact_result: r.contacto_result,
      seguimiento_realizado: false,
      seguimiento_intento: Math.min(3, (contexto.intento || 1) + 1),
      fecha_seguimiento: r.fecha_seguimiento || null,
      seguimiento_tipo: contexto.seguimientoTipo || (r.contacto_result === 'contesto' ? 'tomada' : 'no_tomada'),
      followup_reminder_enabled: !!r.followup_reminder_enabled,
      followup_reminder_time: r.followup_reminder_time || null,
    };
  }
  // Primer seguimiento programado desde el reporte de la llamada.
  const seg = seguimientoDeRama(r, contexto);
  if (seg) {
    return {
      ...base,
      result: resultadoDeSeguimiento(r, seg),
      fecha_seguimiento: r.fecha_seguimiento || null,
      seguimiento_tipo: seg.tipo,
      seguimiento_sub: seg.sub,
      seguimiento_intento: 1,
      seguimiento_realizado: false,
      followup_reminder_enabled: !!r.followup_reminder_enabled,
      followup_reminder_time: r.followup_reminder_time || null,
    };
  }
  // Descarte: el estado lo pone `process`, el deck solo deja la nota.
  if (bloqueProcess(r, contexto)) return base;
  // No asistió / canceló sin siguiente paso elegido: se reporta el resultado crudo.
  if (r.res === 'no_asistio') return { ...base, result: 'No Show' };
  if (r.res === 'cancelo') return { ...base, result: 'Cancelado' };
  if (r.res === 'asistio') return { ...base, result: 'Show up' };
  return base;
}

/**
 * El bloque `venta`: exactamente lo que hoy arma `buildSalePayload()`, más `vendedor_id` (el closer
 * elegido en la lista; el backend lo traduce a `email_vendedor`, que es lo que lee la comisión).
 */
function bloqueVenta(r, contexto) {
  const ahora = contexto.ahora || new Date();
  return {
    ...(r.vendedor_id ? { vendedor_id: r.vendedor_id } : {}),
    email_vendedor: r.email_vendedor || '',
    nombre_cliente: r.nombre_cliente || '',
    telefono: sinMas(r.telefono),
    mail_cliente: r.mail_cliente || '',
    tipo_pago: `${r.programa} - ${r.tipo_pago_simple}`,
    monto: num(r.monto) ?? 0,
    // En un pago completo el precio ES lo cobrado (así lo toma `post_to_sheets`): mandar el precio
    // de lista que se precarga haría que un PIF con descuento quedara debiendo la diferencia.
    precio_total: esCompleto(r) ? undefined : num(r.precio_total),
    segundo_pago: r.segundo_pago || '',
    metodo_pago: r.metodo_pago || '',
    // A quién del equipo se le hizo la transferencia: solo si el medio que quedó lo es (una
    // respuesta vieja, de antes de «Corregir» el medio, no viaja). El backend la pide.
    transferido_a: esTransferencia(r.metodo_pago) ? (r.transferido_a || null) : null,
    examen: `${r.examen_lead || ''}${r.notas ? ` | ${r.notas}` : ''}`,
    instagram: sinArroba(r.instagram),
    estado: r.estado || 'Completada',
    setter: r.setter || '',
    documento_identidad: r.documento_identidad || '',
    appointment_id: contexto.appointmentId ?? undefined,
    marca_temporal: marcaTemporal(r.date, ahora),
    enviar_webhook: r.enviar_webhook !== false,
    enviar_mensaje: r.enviar_webhook !== false,
    sold_in_call: r.sold_in_call !== false,
    ...(r.tipo_pago_simple === 'Renovacion' && [1, 4].includes(r.meses_renovacion)
      ? { meses_renovacion: r.meses_renovacion } : {}),
    ...(esNueva(r) && r.inicio_acceso ? { inicio_acceso: r.inicio_acceso } : {}),
    // Lo ofrecido en Elite Learners (ADR-W584): el backend lo guarda en la venta y no lo manda a Sheets.
    ...(esNueva(r) && esElite(r) ? { oferta_elite: ofertaElite(r) } : {}),
  };
}

/**
 * El plan de cuotas a crear. Se replica el criterio de hoy: «cobrado hoy» incluye todo lo que el
 * cliente ya había pagado antes (si no, el saldo se recalcula sobre el total completo y se le
 * cobra de más), y el plan solo se crea si queda saldo. Las fechas y los montos son los mismos
 * que el closer vio en el cronograma: antes, en modo mensual, viajaban vacías y el backend las
 * calculaba desde hoy, sin el día de pago que se había elegido.
 */
function bloquePlan(r, contexto) {
  if (!armaPlan(r, contexto)) return null;
  return {
    total: num(r.precio_total),
    cobrado_hoy: pagadoAntes(contexto) + (num(r.monto) || 0),
    num_cuotas: cantidadCuotas(r),
    fechas: fechasCuotas(r, contexto.ahora || new Date()),
    montos: montosCuotas(r, contexto),
    programa_code: r.programa,
  };
}

function payloadVenta(r, contexto) {
  const saldo = saldoPrevio(contexto);
  return {
    venta: bloqueVenta(r, contexto),
    // Renovación/Upsell con saldo: primero una Cuota que lo liquida, y solo si eso funciona
    // se registra la venta principal (mismo orden que hoy, handleRegisterSale 1650-1659).
    liquidar_saldo: esRenovacionOUpsell(r) && r.settleBalanceWithSale === true && saldo > 0
      ? { monto: saldo, tipo_pago: `${r.programa} - Cuota`, comentario: 'Liquidación de saldo previo a Renovación/Upsell' }
      : null,
    // El acceso sale de una venta nueva; un pago no lo crea ni lo renueva.
    // Siempre se da (ADR-W584): ya no hay interruptor en pantalla.
    acceso_academia: esNueva(r) && r.dar_acceso_academia !== false
      ? {
        programa_code: r.programa, tipo_venta: (r.tipo_pago_simple || '').toLowerCase(), email: r.mail_cliente,
        ...(r.acceso_hasta ? { expires_at: r.acceso_hasta } : {}),
      }
      : null,
    seguimiento_cobro: r.fecha_cobro && quedaSaldo(r, contexto) ? {
      fecha_seguimiento_cobro: r.fecha_cobro,
      fecha_seguimiento: r.fecha_cobro,
      seguimiento_tipo: 'cerrada',
      seguimiento_sub: 'Seguimiento de cobro',
      seguimiento_intento: 1,
      seguimiento_realizado: false,
    } : null,
    agenda: { with_decision_maker: r.with_decision_maker ?? null, offer_presented: r.offer_presented ?? null },
    ...(bloqueDecisorContra(r, contexto) ? { decisor_contradice: bloqueDecisorContra(r, contexto) } : {}),
    // No sale de la llamada de esta agenda: el backend no la marca como la agenda de la venta.
    ...(r.venta_directa === true ? { venta_directa: true } : {}),
    // Cuota de un plan que ya existía: se marca pagada en vez de recrear el cronograma (eso
    // borraba el historial de cuotas ya cobradas).
    cuota_cobrada: esCuota(r) && cobraCuotaExistente(r, contexto) && r.selectedCuotaId
      ? { cuota_id: r.selectedCuotaId, estado: 'pagado', monto: num(r.monto) ?? 0 }
      : null,
    plan_cuotas: bloquePlan(r, contexto),
    // La venta llegada desde la cadencia de seguimiento (o el cobro del seguimiento de un cliente)
    // cierra primero el seguimiento.
    deck: ['cerro', 'pago'].includes(r.contacto_result)
      ? { closer_notes: notaFinal(r), seguimiento_realizado: true, fecha_seguimiento: null, contact_result: r.contacto_result }
      : null,
    referidos: bloqueReferidos(r),
    respuestas: r,
  };
}

/**
 * El motivo de un «no cerró» para la base (`motivos_no_cierre` en el backend), en texto libre: con
 * la oferta presentada es la objeción; sin oferta, su propia pregunta. Solo el de la rama que quedó.
 */
function motivoNoCierre(r) {
  const texto = (v) => String(v || '').trim();
  if (r.cierre === false && texto(r.objecion)) return { texto: texto(r.objecion), oferta_presentada: true };
  if (r.offer_presented === false && texto(r.motivo_sin_oferta)) {
    return { texto: texto(r.motivo_sin_oferta), oferta_presentada: false };
  }
  return null;
}

// Qué pasó con el decisor cuando el formulario decía que decide solo (`decisor_contradice` en el backend).
function bloqueDecisorContra(r, contexto) {
  if (!decisorContradice(r, contexto) || !r.decisor_contra) return null;
  return {
    tipo: r.decisor_contra,
    comentario: String(r.decisor_contra_texto || '').trim() || null,
    formulario: contexto.decisorFormulario?.texto || null,
  };
}

/**
 * El payload final. Devuelve `{accion, datos}`: `accion` es el nombre que la pestaña le pasa a
 * `onAccion` (`registrar_venta` o `reportar_resultado`, las dos de `fichaApi.RUTAS`) y `datos` el
 * cuerpo. Se llamaba `venta`, un nombre que la ficha no conocía: registrar una venta desde esta
 * pestaña fallaba con «Acción de ficha desconocida» antes de salir del navegador.
 */
export function construirPayload(respuestas = {}, contexto = {}) {
  const r = respuestas;
  if (esVenta(r)) return { accion: 'registrar_venta', datos: payloadVenta(r, contexto) };
  // Solo un «No cerró» lleva objeción (el backend la exige ahí, desde el 09/10/2026). Si se escribió
  // y después «Anterior» cambió la rama (ej. «No se presentó»), el texto queda en las respuestas
  // pero no viaja como objeción.
  const noCerro = r.cierre === false;
  return {
    accion: 'reportar_resultado',
    datos: {
      resultado: r.res ?? null,
      contacto_result: r.contacto_result ?? null,
      cierre: r.cierre ?? null,
      objecion: noCerro ? (String(r.objecion || '').trim() || null) : null,
      objecion_tipo: noCerro ? (r.objecion_tipo || null) : null,
      motivo: motivoDeRama(r),
      motivo_estado: motivoEstado(r),
      motivo_no_cierre: motivoNoCierre(r),
      motivo_descarte: r.motivo_descarte || null,
      deck: bloqueDeck(r, contexto),
      process: bloqueProcess(r, contexto),
      reagenda: tipoDeMovida(r, contexto) ? null : bloqueReagenda(r),
      referidos: bloqueReferidos(r),
      momentum: bloqueMomentum(r, contexto),
      // Momentum · Cortar acceso (ADR-W276): el backend lo hace vencer hoy después de guardar el reporte.
      // Solo si hubo contradicción: sin ella la clave no viaja (el contrato con el backend no cambia).
      ...(bloqueDecisorContra(r, contexto) ? { decisor_contradice: bloqueDecisorContra(r, contexto) } : {}),
      cortar_acceso: [r.nocierre_next, r.noshow_next, r.cancel_next].includes('cortar')
        ? { motivo: String(r.motivo_corte || '').trim() } : null,
      // Agenda movida en Google (ADR-W382): reagenda o 2ª llamada, la fecha ya está en el calendario.
      ...(tipoDeMovida(r, contexto) ? { movida: tipoDeMovida(r, contexto) } : {}),
      respuestas: r,
    },
  };
}

/** La Momentum que sigue con plan y hoy no paga: el plan del saldo, que se arma con el reporte (ADR-W129). */
function bloqueMomentum(r, contexto) {
  if (r.sigue !== 'plan') return null;
  return {
    plan: {
      programa_code: r.programa || null,
      total: parseFloat(r.precio_total) || 0,
      cobrado_hoy: pagadoAntes(contexto),
      saldo: saldoVenta(r, contexto),
      num_cuotas: cantidadCuotas(r),
      fechas: fechasCuotas(r),
      montos: montosCuotas(r, contexto),
    },
  };
}
