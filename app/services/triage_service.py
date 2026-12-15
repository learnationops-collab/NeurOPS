"""La llamada de triage: reporte, pase al closer, lo que muestra la ficha y las métricas.

El triage trabaja con la misma vista del closer (mazo, ficha, confirmación, seguimientos). Lo único
propio es cómo se reporta la llamada, y por eso vive acá y no en el árbol del closer:

  · asistió, no se presentó o canceló: lo mismo que reporta el closer (`ficha_acciones_service.resultado`);
  · reagenda: la misma agenda pasa a la hora nueva y vuelve a confirmarse; sin fecha, espera en «Seguir»;
  · si asistió, calificación económica: **calificado** (puede invertir más de 500 USD) pasa al closer
    con una agenda nueva y una nota; **descalificado** cierra con el low ticket de 100 USD;
  · **lo va a pensar** (seguimiento): asistió y podría calificar, pero no decidió; queda con fecha de
    seguimiento en «Seguir» y, cuando decide, se vuelve a reportar como calificado o descalificado;
  · del low ticket se registra si se pitcheó y cómo quedó: cerró, no cerró, seguimiento o descartado.
    «Cerró» trae la venta (monto y medio de pago): se registra como `LT - completo` a nombre del triage
    y se le da el acceso en la Academia (`_vender_low_ticket`, academy ADR-199).

Una agenda es de triage cuando su `closer_id` es una cuenta con el rol `triage`.
"""
import logging
from datetime import date, datetime

import pytz

from app import db
from app.models import Appointment, User
from app.services import triage_filas, triage_motivos, triage_pases
from app.services.user_time_service import zona_del_negocio

CALIFICACIONES = ('calificado', 'descalificado', 'seguimiento')
logger = logging.getLogger(__name__)

PROGRAMA_LOW_TICKET = 'LT'
LOW_TICKET = ('no_pitch', 'cerrado', 'no_cerrado', 'seguimiento', 'descartado')
PITCHEADO = ('cerrado', 'no_cerrado', 'seguimiento', 'descartado')
ASISTENCIAS = ('asistio', 'no_show', 'cancelo')
# Lo que no es «asistió» es un estado marcado a mano: pide su motivo en la nota (ADR-W066).
_ESTADO_DE_ASISTENCIA = {'no_show': 'No Show', 'cancelo': 'Cancelado', 'reagenda': 'Reagendado'}
# El lead que califica en el triage sube de segmento en su agenda de closing (la del triage guarda el original).
_SUBE_AL_PASAR = {'C': 'A', 'D': 'B'}
_LOW_TICKET_TEXTO = {'no_pitch': 'no se le pitcheó el low ticket', 'cerrado': 'cerró el low ticket',
                     'no_cerrado': 'no cerró el low ticket', 'seguimiento': 'low ticket en seguimiento',
                     'descartado': 'lead perdido'}


def es_de_triage(appt):
    return bool(appt and appt.closer and appt.closer.tiene_rol('triage'))


def nombres_de_triage():
    """Los usernames con rol triage (activos o no: sus agendas viejas siguen siendo de triage)."""
    from app.models import User
    return {u.username for u in User.query.all() if u.tiene_rol('triage')}


def _error(mensaje, campo=None):
    from app.services.ficha_acciones_service import ErrorDeAccion
    return ErrorDeAccion(mensaje, campo)


def _log(appt, usuario, texto):
    from app.services.booking_service import BookingService
    BookingService.log_lead_event(appt.id, usuario.id, 'triage', texto)


def _fecha_seguimiento(datos):
    valor = (datos.get('fecha_seguimiento') or '').strip()
    try:
        return date.fromisoformat(valor[:10]).isoformat()
    except ValueError:
        raise _error('Elegí la fecha del seguimiento.', 'fecha_seguimiento') from None


def _dejar_en_seguimiento(appt, fecha):
    # El mismo seguimiento del closer: cae en su pestaña «Seguir».
    appt.fecha_seguimiento = fecha
    appt.seguimiento_tipo = 'tomada'
    appt.seguimiento_realizado = False


def _aplicar_low_ticket(appt, estado, datos):
    if estado not in LOW_TICKET:
        raise _error('Elegí qué pasó con el low ticket.', 'low_ticket')
    fecha = _fecha_seguimiento(datos) if estado == 'seguimiento' else None
    appt.triage_low_ticket = estado
    if fecha:
        _dejar_en_seguimiento(appt, fecha)
    elif appt.fecha_seguimiento:
        appt.seguimiento_realizado = True


def _venta_low_ticket(datos):
    """El monto y el medio de la venta del low ticket, validados antes de reportar nada."""
    venta = datos.get('venta') if isinstance(datos.get('venta'), dict) else {}
    try:
        monto = float(venta.get('monto') or 0)
    except (TypeError, ValueError):
        monto = 0
    if monto <= 0:
        raise _error('Escribí cuánto pagó.', 'monto')
    if not venta.get('metodo_pago'):
        raise _error('Elegí el medio de pago.', 'metodo_pago')
    return {'monto': monto, 'metodo_pago': venta['metodo_pago'], 'transferido_a': venta.get('transferido_a')}


def _vender_low_ticket(appt, venta, usuario):
    """Registra la venta del low ticket por el camino de toda venta (`ficha_acciones_service._declarar`:
    FinancialSale, suscripción de un mes y aviso a n8n) y le da el acceso en la Academia. Si el acceso
    falla, la venta queda y vuelve el aviso: declararla de nuevo la duplicaría."""
    from app.services import ficha_acciones_service as acciones

    resultado = acciones._declarar(appt, {'tipo_pago': f'{PROGRAMA_LOW_TICKET} - completo', **venta}, usuario)
    avisos = [resultado['warning']] if resultado.get('warning') else []
    acciones._despues_de_la_venta(avisos, 'Acceso a la Academia', lambda: acciones._dar_acceso_a_la_academia(
        appt.client_id, {'programa_code': PROGRAMA_LOW_TICKET, 'tipo_venta': 'completo'}, usuario))
    return avisos


def _validar(appt, datos):
    asistencia = datos.get('asistencia')
    if asistencia not in ASISTENCIAS + ('reagenda',):
        raise _error('Elegí si el lead se presentó.', 'asistencia')
    if asistencia != 'asistio':
        from app.services.ficha_acciones_service import _motivo_de

        _motivo_de(_ESTADO_DE_ASISTENCIA[asistencia], datos.get('nota'), 'nota')
        return
    calificacion = datos.get('calificacion')
    if calificacion not in CALIFICACIONES:
        raise _error('Elegí si el lead calificó económicamente.', 'calificacion')
    if calificacion == 'calificado':
        if not (datos.get('nota_para_closer') or '').strip():
            raise _error('Dejale una nota al closer.', 'nota_para_closer')
        if not datos.get('closer_id') or not datos.get('fecha'):
            raise _error('Elegí el closer y el horario de la llamada.', 'fecha')
    elif calificacion == 'seguimiento':
        if not (datos.get('nota') or '').strip():
            raise _error('Dejá una nota de qué quedó pensando.', 'nota')
        _fecha_seguimiento(datos)
    else:
        falta = triage_motivos.falta(datos)
        if falta:
            raise _error(*falta)
        if datos.get('low_ticket') not in LOW_TICKET:
            raise _error('Elegí qué pasó con el low ticket.', 'low_ticket')


def _pasar_al_closer(appt, datos, usuario):
    """La agenda de closing, por el mismo camino que «Agendar otra llamada» de la ficha."""
    from app.agendas_v2 import a_triage
    from app.services import ficha_acciones_service as acciones

    closer = db.session.get(User, int(datos['closer_id']))
    sesion = a_triage.sesion_closing_de(closer) if closer else None
    # `pase_triage` viaja en el payload de la agenda de closing: de ahí sale la tarjeta de Discord «Pasó de Triage».
    pase = {'pase_triage': {'agenda_id': appt.id, 'por': usuario.username,
                            'nota': (datos.get('nota_para_closer') or '').strip()}}
    # En el payload y no después: segmento_service lo escribe antes de que nazca el evento, y una C/D
    # nacería «Disponible» en Google (desplazar.py) y dejaría agendar encima.
    seg = _segmento_al_pasar(appt)
    if seg:
        pase['segmento_lead'] = seg
    nueva = acciones.crear_agenda(appt, {'fecha': datos['fecha'], 'closer_id': datos['closer_id'],
                                         'sesion': {**(sesion or {}), **pase}}, usuario)
    closing = db.session.get(Appointment, nueva['id'])
    closing.agenda_triage_id = appt.id
    return closing


def _segmento_al_pasar(appt):
    """El segmento de la agenda de triage (formato de nucleo/segmento.py) con C→A y D→B, o None."""
    from app.services.segmento_service import COLUMNAS

    if not appt.segmento:
        return None
    seg = {clave: getattr(appt, columna) for columna, clave in COLUMNAS.items()}
    seg['segmento'] = _SUBE_AL_PASAR.get(appt.segmento, appt.segmento)
    return seg


def reportar(appt, datos, usuario):
    """El reporte de la llamada. Sin `asistencia` solo cambia el estado del low ticket de un lead ya
    descalificado (el que quedó en seguimiento y después cerró o se descartó)."""
    from app.services import ficha_acciones_service as acciones

    if not es_de_triage(appt):
        raise _error('Esta agenda no es de triage.')

    if 'asistencia' not in datos:
        # «Registrar el low ticket» de la ficha llega acá sin reporte previo: solo la venta.
        if appt.triage_calificacion == 'calificado':
            raise _error('Este lead ya pasó al closer: la venta es suya.')
        if appt.triage_calificacion != 'descalificado' and datos.get('low_ticket') != 'cerrado':
            raise _error('Reportá primero la llamada.')
        vende = datos.get('low_ticket') == 'cerrado' and appt.triage_low_ticket != 'cerrado'
        if datos.get('low_ticket') not in LOW_TICKET:
            raise _error('Elegí qué pasó con el low ticket.', 'low_ticket')
        # La venta primero: si no se puede registrar, el low ticket no queda cerrado sin venta.
        avisos = _vender_low_ticket(appt, _venta_low_ticket(datos), usuario) if vende else []
        _aplicar_low_ticket(appt, datos.get('low_ticket'), datos)
        db.session.commit()
        _log(appt, usuario, f'{usuario.username} actualizó el triage: {_LOW_TICKET_TEXTO[appt.triage_low_ticket]}.')
        return {**bloque(appt), 'avisos': avisos, 'vendio': vende}

    if datos.get('asistencia') == 'reagenda' and datos.get('sin_fecha'):  # sin fecha: a «Seguir» (ADR-W241)
        from app.services.triage_seguir_service import reportar_sin_fecha
        return {**reportar_sin_fecha(appt, datos, usuario), **bloque(appt), 'avisos': [], 'vendio': False}
    _validar(appt, datos)
    if datos['asistencia'] == 'reagenda':
        return _reagendar(appt, datos, usuario)
    vende = (datos['asistencia'] == 'asistio' and datos.get('calificacion') == 'descalificado'
             and datos.get('low_ticket') == 'cerrado')
    venta = _venta_low_ticket(datos) if vende else None
    nota = (datos.get('nota') or '').strip() or None
    calificacion = datos.get('calificacion') if datos['asistencia'] == 'asistio' else None

    # Volver a reportar una llamada ya reportada es válido (corregir el estado), pero pasarla otra vez
    # al closer crearía una segunda agenda de closing: esa se mueve desde su propia ficha.
    # Si el pase existe pero la agenda quedó sin calificar (un guardado que se cortó a medias), se
    # adopta ese pase en vez de dar error: así el reporte se completa y el lead no queda pendiente.
    pase_previo = (Appointment.query.filter_by(agenda_triage_id=appt.id).order_by(Appointment.id.desc()).first()
                   if calificacion == 'calificado' else None)
    if pase_previo and appt.triage_calificacion == 'calificado':
        raise _error('Este lead ya pasó al closer: cambiá su llamada desde la agenda de closing.')
    # El pase primero: si el horario del closer está ocupado, no queda nada reportado a medias.
    closing = pase_previo or (_pasar_al_closer(appt, datos, usuario) if calificacion == 'calificado' else None)
    # Lo mismo con la venta del low ticket: si no se registra, no queda reportada como cerrada.
    avisos = _vender_low_ticket(appt, venta, usuario) if vende else []

    # La calificación y el low ticket se escriben ANTES de `acciones.resultado`, que hace su propio commit:
    # así el resultado y la calificación se guardan juntos y nunca queda «asistió» sin calificar.
    appt.triage_calificacion = calificacion
    if calificacion in ('calificado', 'seguimiento'):
        appt.triage_low_ticket = None
    elif calificacion == 'descalificado':
        appt.triage_low_ticket = datos['low_ticket']
    # Con «asistió» la nota (por qué no califica, qué quedó pensando) va como nota de la llamada:
    # `process_agenda` solo guarda el motivo de no show y cancelación, y se perdía.
    de_la_llamada = {'closer_notes': nota} if calificacion and nota else {}
    acciones.resultado(appt, {'resultado': datos['asistencia'], 'nota': nota, **de_la_llamada}, usuario)
    if calificacion == 'calificado':
        _nota_para_closer(appt, closing, datos['nota_para_closer'].strip(), usuario)
        if appt.fecha_seguimiento:
            # Venía de «lo va a pensar» y decidió: el seguimiento queda hecho, sale de «Seguir».
            appt.seguimiento_realizado = True
    elif calificacion == 'descalificado':
        _aplicar_low_ticket(appt, datos['low_ticket'], datos)
        triage_motivos.guardar(appt, datos.get('motivo'), usuario)
    elif calificacion == 'seguimiento':
        _dejar_en_seguimiento(appt, _fecha_seguimiento(datos))
    db.session.commit()
    verificado = _verificar(appt, datos['asistencia'], calificacion)

    if calificacion == 'calificado':
        _log(appt, usuario, f'{usuario.username} calificó al lead (+500 USD) y lo pasó a '
                            f'{closing.closer.username if closing.closer else "closing"}.')
    elif calificacion == 'descalificado':
        motivo = triage_motivos.MOTIVOS.get(datos.get('motivo'), 'no califica económicamente')
        _log(appt, usuario, f'{usuario.username} no lo pasó a closing ({motivo.lower()}): '
                            f'{_LOW_TICKET_TEXTO[appt.triage_low_ticket]}.')
    elif calificacion == 'seguimiento':
        _log(appt, usuario, f'{usuario.username} lo dejó en seguimiento: lo va a pensar '
                            f'(vuelve a hablarle el {appt.fecha_seguimiento}).')
    return {**bloque(appt), 'avisos': avisos, 'vendio': vende, 'verificado': verificado}


def _verificar(appt, asistencia, calificacion):
    """Vuelve a leer la agenda de la base y comprueba que lo reportado quedó guardado. Si no coincide,
    avisa en vez de dejar creer que se guardó. Devuelve lo que quedó, con la hora del servidor."""
    db.session.refresh(appt)
    guardado = (appt.closer_result or '').strip().lower()
    esperado = {'asistio': 'show up', 'no_show': 'no show'}.get(asistencia, 'cancel')
    resultado_ok = guardado.startswith(esperado) if esperado == 'cancel' else guardado == esperado
    if not resultado_ok or (appt.triage_calificacion or None) != calificacion:
        logger.error(f'triage: la agenda {appt.id} no quedó como se reportó '
                     f'(resultado={appt.closer_result!r}, calificación={appt.triage_calificacion!r})')
        raise _error('El reporte no quedó guardado. Abrí la ficha de nuevo, revisá el estado y volvé a guardar.')
    return {'asistencia': appt.closer_result, 'calificacion': appt.triage_calificacion,
            'guardado_en': datetime.utcnow().isoformat() + 'Z'}


def _reagendar(appt, datos, usuario):
    """La misma agenda a la hora nueva, de vuelta a confirmar (la reagenda del árbol del closer)."""
    from app.services import ficha_acciones_service as acciones, motivo_estado_service
    from app.services.deck_escritura_service import aplicar_cambios
    from app.services.ficha_agendas_service import _en_la_zona, _instante_utc
    from app.services.user_time_service import zona_del_usuario

    inicio = _instante_utc(datos.get('fecha'))
    if inicio <= datetime.utcnow():
        raise _error('La fecha nueva tiene que ser futura.', 'fecha')
    acciones._mover_la_llamada(appt, inicio, usuario)
    aplicar_cambios(appt, {'confirm_status': 'por_confirmar', 'result': 'Pendiente'}, usuario)
    nota = (datos.get('nota') or '').strip()
    # El motivo (ya validado) queda en el hilo de la persona, con la fecha nueva.
    motivo_estado_service.registrar(appt, usuario, 'Reagendado', nota,
                                    nueva_fecha=_en_la_zona(inicio, zona_del_usuario(usuario)))
    db.session.commit()
    from app.agendas_v2 import evento_sigue
    evento_sigue.seguir(appt)
    _log(appt, usuario, f'{usuario.username} reagendó la sesión diagnóstica' + (f': «{nota}».' if nota else '.'))
    return {**bloque(appt), 'avisos': [], 'vendio': False}


def _nota_para_closer(appt, closing, texto, usuario):
    """La nota va al log de la persona, sobre la agenda del triage, y le avisa al closer de la agenda de
    closing (docs/plan_notas_avisos_settings.md)."""
    from app.services import avisos_service, lead_log_service

    entrada = lead_log_service.registrar(
        appt.person_uuid, 'nota_para_closer', texto, user_id=usuario.id, origen='appointment',
        origen_id=appt.id, payload={'agenda_closing_id': closing.id})
    db.session.flush()
    nombre = appt.client.full_name if appt.client else 'un lead'
    avisos_service.avisar('nota', 'user', closing.closer_id, f'Nota del triage: {nombre}', texto,
                          origen='log', origen_id=entrada.id, person_uuid=appt.person_uuid)


def _texto_nota(appt):
    from app.services import lead_log_service

    entrada = lead_log_service.ultima('nota_para_closer', 'appointment', appt.id)
    return entrada.description if entrada else None


# --- Lo que muestra la ficha ------------------------------------------------------------------

def _iso(valor):
    return valor.isoformat() if valor else None


def bloque(appt):
    """El bloque `triage` de la ficha: el reporte de una agenda de triage, o el sello de una agenda de
    closing que viene del triage. None si no es ninguna de las dos."""
    if appt is None:
        return None
    if es_de_triage(appt):
        closing = Appointment.query.filter_by(agenda_triage_id=appt.id).order_by(Appointment.id.desc()).first()
        return {
            'es_triage': True,
            # Un «Asistió» marcado desde la tarjeta del mazo todavía no dice si calificó: sigue abierta.
            'reportada': bool(appt.triage_calificacion)
            or (appt.closer_result or 'Pendiente') not in ('Pendiente', '', 'Show up'),
            'asistencia': appt.closer_result,
            'calificacion': appt.triage_calificacion,
            'low_ticket': appt.triage_low_ticket,
            'motivo': triage_motivos.de(appt),
            'nota_para_closer': _texto_nota(appt),
            'fecha_seguimiento': appt.fecha_seguimiento,
            'closing': closing and {'id': closing.id, 'fecha': _iso(closing.start_time),
                                    'closer': closing.closer.username if closing.closer else None},
        }
    # Una reagenda no lleva el enlace: se sigue la cadena hasta el pase (si no, el closer pierde la nota).
    from app.services import triage_pases
    origen_id = appt.agenda_triage_id or triage_pases._pase_de([appt]).get(appt.id)
    if origen_id:
        origen = db.session.get(Appointment, origen_id)
        if origen:
            return {
                'es_triage': False,
                'viene_de_triage': {
                    'por': origen.closer.username if origen.closer else None,
                    'fecha': _iso(origen.start_time),
                    'nota': _texto_nota(origen),
                    'segmento': origen.segmento,
                },
            }
    return None


# --- Métricas ---------------------------------------------------------------------------------

def _vacias():
    return {k: 0 for k in ('agendas', 'asistencias', 'no_show', 'canceladas', 'reagendadas', 'sin_reporte',
                           'por_ocurrir', 'fuera', 'sin_calificar',
                           'calificados', 'descalificados', 'en_seguimiento', 'pitch_low_ticket', 'no_pitch', 'cerrado',
                           'no_cerrado', 'seguimiento', 'descartado',
                           'pasaron', 'closer_asistieron', 'closer_cerraron', 'closer_no_asistieron',
                           'closer_pendientes', 'closer_sin_reporte', 'closer_por_venir',
                           'closer_senas', 'closer_cobrado',
                           *(f'motivo_{clave}' for clave in triage_motivos.CLAVES))}


def _sumar(m, a, pase, ahora=None, motivo=None):
    """Suma la agenda de triage `a` en `m`. `pase`: su agenda de closing (`triage_pases`) o None.
    `motivo`: por qué no pasó a closing, si es una descalificada que lo tiene (`triage_motivos`).
    `ahora` (UTC naive) parte las llamadas sin resultado en «sin reportar» (ya pasaron) y «por ocurrir».
    Cada agenda cae en UN destino (`triage_filas.destino_de`): los siete contadores suman las agendas."""
    ahora = ahora or datetime.utcnow()
    m['agendas'] += 1
    if pase:
        m['pasaron'] += 1
        m['closer_asistieron'] += 1 if pase['asistio'] else 0
        m['closer_cerraron'] += 1 if pase['cerro'] else 0
        m['closer_no_asistieron'] += 1 if pase.get('estado') == 'no_asistio' else 0
        m['closer_pendientes'] += 1 if pase.get('estado') in ('pendiente', 'sin_reporte') else 0
        # Las dos mitades: la llamada ya pasó sin reporte, o todavía no llega (no es una falta).
        m['closer_sin_reporte'] += 1 if pase.get('estado') == 'sin_reporte' else 0
        m['closer_por_venir'] += 1 if pase.get('estado') == 'pendiente' else 0
        m['closer_senas'] += 1 if pase.get('sena') else 0
        m['closer_cobrado'] = round(m['closer_cobrado'] + pase.get('cobrado', 0), 2)
    destino = triage_filas.destino_de(a, ahora)
    m[triage_filas.CONTADOR[destino]] += 1
    if destino == 'asistio' and not a.triage_calificacion:
        m['sin_calificar'] += 1
    if a.triage_calificacion == 'calificado':
        m['calificados'] += 1
    elif a.triage_calificacion == 'seguimiento':
        m['en_seguimiento'] += 1
    elif a.triage_calificacion == 'descalificado':
        m['descalificados'] += 1
        m[f'motivo_{motivo or triage_motivos.SIN_DATO}'] += 1
        lt = a.triage_low_ticket
        if lt in PITCHEADO:
            m['pitch_low_ticket'] += 1
        if lt in LOW_TICKET:
            m[lt] += 1


def triages(solo=None):
    q = User.query.filter(User.role == 'triage', User.is_active.is_(True))
    if solo is not None:
        q = q.filter(User.id == solo)
    return q.order_by(User.username).all()


def _personas_del_periodo(desde, hasta, solo=None):
    """Quienes cuentan en las métricas: las del triage con cuenta activa y, además, quien ya no la tiene pero
    atendió llamadas en esas fechas. Desactivar una cuenta no borra su historia del tablero (17/11/2026)."""
    con_llamadas = db.session.query(Appointment.closer_id).filter(
        Appointment.start_time >= desde, Appointment.start_time < hasta).distinct()
    q = User.query.filter(User.role == 'triage', User.is_active.is_(False), User.id.in_(con_llamadas))
    if solo is not None:
        q = q.filter(User.id == solo)
    return triages(solo) + q.order_by(User.username).all()


def _dia(a, zona):
    """El día calendario de la llamada en la zona de quien mira (la hora de la base es UTC naive)."""
    return pytz.UTC.localize(a.start_time).astimezone(zona).date().isoformat()


def _una_por_persona(agendas):
    """Una agenda por persona: sin las reemplazadas por una reagenda ni las repetidas en el mismo horario
    (`agendas_vigentes`), y si aún quedan varias de la misma persona, la que ya tiene calificación y, si no,
    la más reciente. Una persona que reagenda o vuelve a agendar es UNA en el embudo, no una por fila."""
    from app.services.agendas_vigentes import persona_de, vigentes

    elegida = {}
    for a in vigentes(agendas):
        actual = elegida.get(persona_de(a))
        if actual is None or _vale_mas(a, actual):
            elegida[persona_de(a)] = a
    return [a for a in agendas if elegida.get(persona_de(a)) is a]


def _vale_mas(a, b):
    return (bool(a.triage_calificacion), a.start_time, a.id) > (bool(b.triage_calificacion), b.start_time, b.id)


def metricas(desde, hasta, solo=None, zona=None, segmentos=None):
    """El embudo del triage entre `desde` y `hasta` (datetimes UTC naive, por la hora de la llamada):
    agendas → asistencias → calificados / descalificados → pitch del low ticket → cómo quedó. Los que
    pasaron al closing suman además `pasaron` → `closer_asistieron` → `closer_cerraron` (`triage_pases`).
    `solo`: el id de una triage (la que mira lo suyo); si no, todas y el detalle por persona.
    `zona`: la de quien mira, para cortar `por_dia` (por defecto la del negocio).
    `segmentos`: claves A/B/C/D/sin; vacío = todos (la misma lectura de segmento del dashboard comercial)."""
    zona = zona or zona_del_negocio()
    personas = _personas_del_periodo(desde, hasta, solo)
    ids = [p.id for p in personas]
    agendas = _una_por_persona(Appointment.query.filter(
        Appointment.closer_id.in_(ids or [0]),
        Appointment.start_time >= desde, Appointment.start_time < hasta,
    ).all())
    if segmentos:
        from app.services import segmentos_lectura

        filas = [{'person_uuid': a.person_uuid, 'client_id': a.client_id} for a in agendas]
        agendas = [a for a, g in zip(agendas, segmentos_lectura.de_filas(filas)) if g in segmentos]
    pases = triage_pases.pases_de(agendas)
    motivos = triage_motivos.de_agendas(agendas)

    total, por_id, por_dia = _vacias(), {p.id: _vacias() for p in personas}, {}
    ahora = datetime.utcnow()
    for a in agendas:
        pase, motivo = pases.get(a.id), motivos.get(a.id)
        _sumar(total, a, pase, ahora, motivo)
        _sumar(por_id[a.closer_id], a, pase, ahora, motivo)
        _sumar(por_dia.setdefault((_dia(a, zona), a.closer_id), _vacias()), a, pase, ahora, motivo)
    from app.agendas_v2 import abandonos
    from app.services import triage_cobros

    # Lo cobrado en low ticket va al total y a cada persona (ADR-W188): salió del Closing.
    return triage_cobros.agregar({
        'desde': desde.isoformat(), 'hasta': hasta.isoformat(), 'total': total,
        # Un renglón por día y por persona: la pantalla los suma para «todas» o se queda con una.
        'por_dia': [{'dia': dia, 'id': persona, **por_dia[(dia, persona)]} for dia, persona in sorted(por_dia)],
        'abandonos': abandonos.resumen(desde, hasta),
        'por_persona': [{'id': p.id, 'nombre': p.username, **por_id[p.id]} for p in personas],
        'por_closer': triage_filas.por_closer(agendas, pases),
        'leads': triage_filas.leads(agendas, pases, ahora, motivos),
    }, desde, hasta, personas)
