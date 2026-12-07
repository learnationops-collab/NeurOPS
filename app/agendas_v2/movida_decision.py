"""Qué fue una cita que el closer movió en su Google Calendar (ADR-W382).

`reagenda.seguir_movida` la pasa a la hora nueva como reagenda: la vieja queda 'Reagendado' y nace otra fila con
`movida_en_google`. Pero mover el evento también es la forma rápida de dejar la 2ª llamada, y Work no puede
saber cuál fue. Lo dice el closer en Resultado, la primera vez que reporta la agenda nueva:

- «Reagenda»: el calendario ya está movido; solo falta el motivo, que se deja en la llamada vieja.
- «Segunda llamada»: la vieja se presentó (pasa a '2da call' con el reporte del árbol: decisor, oferta, objeción)
  y la nueva queda marcada como 2ª llamada, a la hora a la que ya está.
"""

import logging
from types import SimpleNamespace

from sqlalchemy.orm.attributes import flag_modified

from app import db

logger = logging.getLogger(__name__)

TIPOS = ('reagenda', 'segunda')


MARCA = 'movida_decidida'


def _previa(appt):
    """La agenda que la movida dejó 'Reagendado'. La une el mismo evento de Google (`seguir_movida` se lo pasa a
    la nueva); una reagenda hecha en Work crea otro evento. Si la nueva tiene payload, tiene que decir
    `movida_en_google` (una de n8n no lo tiene, y sigue sin tenerlo)."""
    from app.models import Appointment, LeadEventLog

    if not appt.is_rescheduled or appt.closer_processed or not appt.calendar_evento_id or not appt.client_id:
        return None
    p = appt.agenda_payload
    if p and not p.get('movida_en_google'):
        return None
    previa = Appointment.query.filter(
        Appointment.client_id == appt.client_id,
        Appointment.calendar_evento_id == appt.calendar_evento_id,
        Appointment.id < appt.id,
        Appointment.closer_result == 'Reagendado',
    ).order_by(Appointment.id.desc()).first()
    if not previa:
        return None
    if LeadEventLog.query.filter_by(appointment_id=appt.id, action_type=MARCA).first():
        return None
    return previa


def _iso(dt):
    return dt.isoformat() + 'Z' if dt else None


def pendiente(appt):
    """{previa_id, desde, hasta} si la agenda nació de una movida en Google y falta decir qué fue; si no, None."""
    previa = _previa(appt) if appt else None
    if not previa:
        return None
    return {'previa_id': previa.id, 'desde': _iso(previa.start_time), 'hasta': _iso(appt.start_time)}


def _marcar(appt, tipo, usuario):
    """Deja dicho qué fue, en el registro de eventos de la agenda (una de n8n no tiene payload donde anotarlo)."""
    from app.models import LeadEventLog

    db.session.add(LeadEventLog(appointment_id=appt.id, user_id=usuario.id, action_type=MARCA,
                                description=f'{usuario.username}: la movida en Google fue {tipo}.'))
    if appt.agenda_payload:
        extra = {'llamada': 'segunda'} if tipo == 'segunda' else {}
        appt.agenda_payload = {**appt.agenda_payload, MARCA: tipo, **extra}
        flag_modified(appt, 'agenda_payload')


def _avisar_discord(appt, previa, usuario, segunda=False, llamada=None):
    """El aviso al canal de agendas, como una reagenda o una 2ª llamada hecha en Work: la movida en Google no
    avisaba (Mario, 07/12/2026). Una agenda de n8n no tiene payload: el aviso se arma con el de una reprogramada,
    sin guardarlo en la fila. Nunca lanza."""
    from app.agendas_v2 import avisos_discord, manual

    try:
        objetivo = appt
        if not appt.agenda_payload:
            payload = {**manual.payload_reprogramada(previa, appt.closer, usuario),
                       'reprogramada_desde': _iso(previa.start_time), 'reagenda_de': previa.id}
            objetivo = SimpleNamespace(id=appt.id, agenda_payload=payload, closer_id=appt.closer_id,
                                       setter_id=appt.setter_id, start_time=appt.start_time, origin=appt.origin)
        avisos_discord.avisar_agenda(objetivo, segunda=segunda, llamada=llamada)
    except Exception as e:  # noqa: BLE001  (el reporte ya quedó guardado)
        logger.error(f'[MOVIDAS] No se pudo avisar en Discord la agenda #{appt.id}: {e}')


def _resumen_segunda(previa, datos):
    from app.services import decisor_contradice, segunda_llamada_opciones

    try:
        contradice = decisor_contradice.valida(datos.get('decisor_contradice'))
    except Exception:  # noqa: BLE001
        contradice = None
    objecion = datos.get('objecion') if datos.get('cierre') is False else None
    return segunda_llamada_opciones.resumen_para_discord(
        previa, objecion=objecion, contradice=contradice, notas=(datos.get('respuestas') or {}).get('notes'))


def decidir(appt, datos, usuario):
    """El reporte de Resultado de una agenda movida en Google (`datos['movida']`). Devuelve lo que quedó."""
    from app.services import lead_log_service, motivo_estado_service
    from app.services.ficha_acciones_service import ErrorDeAccion, _motivo_de, _resultado_del_arbol
    from app.services.ficha_agendas_service import _en_la_zona
    from app.services.user_time_service import zona_del_usuario

    tipo = datos.get('movida')
    if tipo not in TIPOS:
        raise ErrorDeAccion('Elegí si fue una reagenda o una segunda llamada.', 'movida')
    previa = _previa(appt)
    if not previa:
        raise ErrorDeAccion('Esta agenda ya no tiene una movida del calendario para reportar. Recargá la ficha.')

    if tipo == 'reagenda':
        motivo = _motivo_de('Reagendado', datos.get('motivo_estado'), 'motivo_estado')
        cuando = _en_la_zona(appt.start_time, zona_del_usuario(usuario))
        motivo_estado_service.registrar(previa, usuario, 'Reagendado', motivo, nueva_fecha=cuando)
        _marcar(appt, 'reagenda', usuario)
        db.session.commit()
        _avisar_discord(appt, previa, usuario, llamada={'marcas': [], 'filas': [
            {'titulo': 'Motivo', 'texto': motivo[:400], 'icono': 'nota', 'tono': 'rosa'}]})
        return {'id': appt.id, 'movida': 'reagenda'}

    # Segunda llamada: el reporte del árbol (rama «Asistió») es de la llamada vieja. Sin fecha nueva (ya está la
    # agenda movida) y sin volver a confirmaciones, como la 2ª llamada de siempre.
    deck = {k: v for k, v in (datos.get('deck') or {}).items() if k not in ('result', 'confirm_status')}
    resultado = _resultado_del_arbol(previa, {**datos, 'resultado': 'asistio', 'deck': deck, 'reagenda': None,
                                             'process': None, 'movida': None}, usuario)
    previa.closer_result = '2da call'
    previa.closer_processed = True
    appt.is_rescheduled = True
    _marcar(appt, 'segunda', usuario)
    lead_log_service.nota(
        f'{usuario.username} reportó que la cita movida en Google Calendar es la 2ª llamada: '
        f'el lead se presentó a la del {_en_la_zona(previa.start_time, zona_del_usuario(usuario))}.',
        usuario, appt=appt)
    db.session.commit()
    _avisar_discord(appt, previa, usuario, segunda=True, llamada=_resumen_segunda(previa, datos))
    return {**(resultado if isinstance(resultado, dict) else {}), 'id': appt.id, 'movida': 'segunda'}
