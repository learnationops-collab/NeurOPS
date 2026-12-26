"""El primer mensaje de confirmación de Dari sale solo (Sales Team 19/12, ADR-W644): cuando alguien agenda con triage, a
los minutos le llega por WhatsApp, desde el número de ventas, la plantilla con el texto que ella manda siempre
(`confirmacion_dari`: «Te saluda Dari de Learnation… ¿Te queda bien ese horario?»). La conversación queda en Inbox › Confirmaciones a nombre de quien atiende.

Tiene su propio interruptor (`agenda.confirma`), aparte del resto de lo automático de Agenda. No sale si:
  · la llamada es una reprogramación (ya se habló con el lead) o empieza en menos de una hora;
  · alguien ya le escribió desde ese número después de que agendó;
  · pidió la baja o ya es cliente.
Lo que pasó con cada una queda en `AutAgendaEnvio` (tipo `confirma`), que evita que salga dos veces.
"""
import logging
from datetime import datetime, timedelta

from app import db
from app.automatizaciones import agenda_auto, embudos, eventos
from app.automatizaciones.modelos import AutAgendaEnvio, IgMensaje
from app.models.user import ROLE_TRIAGE

logger = logging.getLogger(__name__)

TIPO = 'confirma'
EVENTO = 'sesion-de-aceleracion'  # los demás eventos no la reciben
ESPERA = timedelta(minutes=5)  # por si el lead corrige o cancela enseguida
CADUCA = timedelta(hours=6)  # si el reloj estuvo parado, una agenda vieja la confirma Dari
MINIMO = timedelta(hours=1)


def _candidatas(desde, momento):
    from app.models.booking import Appointment
    return (Appointment.query
            .filter(Appointment.created_at >= max(desde, momento - CADUCA), Appointment.created_at <= momento - ESPERA,
                    Appointment.start_time > momento + MINIMO)
            .order_by(Appointment.id).all())


def _toca(appt):
    datos = appt.agenda_payload or {}
    cerrada = {appt.result, appt.closer_result} & {*agenda_auto.CERRADAS, 'Cancelada', 'Reagendada'}
    return bool(appt.closer and appt.closer.tiene_rol(ROLE_TRIAGE) and datos.get('evento_slug') == EVENTO
                and not cerrada and not appt.is_rescheduled and not datos.get('reagenda_de'))


def _motivo(appt):
    """Por qué no se manda, o None."""
    from app.whatsapp import linea_escribir
    ig = agenda_auto.contacto_de(appt)
    wa = linea_escribir.conversacion(linea_escribir.VENTAS, appt)
    if any(c is not None and eventos.cortado(c) for c in (ig, wa)):
        return 'Pidió la baja o ya es cliente'
    if wa is not None and IgMensaje.query.filter(
            IgMensaje.contacto_id == wa.id, IgMensaje.direccion == IgMensaje.SALIENTE, IgMensaje.origen == IgMensaje.OTRO,
            IgMensaje.enviado_en >= appt.created_at).first() is not None:
        return 'Ya le habían escrito'
    return None


def _uno(appt, paso, momento):
    from app.whatsapp import linea_escribir
    agenda_id = appt.id
    motivo = _motivo(appt)
    if motivo:
        agenda_auto._anotar(appt, TIPO, AutAgendaEnvio.SALTADO, 'whatsapp', detalle=motivo)
        db.session.commit()
        return False
    # Se anota antes: `mandar` guarda las dos cosas juntas y el índice único frena un segundo envío.
    agenda_auto._anotar(appt, TIPO, AutAgendaEnvio.ENVIADO, 'whatsapp')
    try:
        linea_escribir.mandar(linea_escribir.VENTAS, appt, paso['plantilla'], paso.get('idioma') or 'es', None, momento,
                              automatico=True)
        return True
    except linea_escribir.EscrituraInvalida as error:
        db.session.rollback()
        logger.error(f'[CONFIRMACION AUTO] agenda #{agenda_id}: {error}')
        db.session.add(AutAgendaEnvio(appointment_id=agenda_id, tipo=TIPO, canal='whatsapp',
                                      estado=AutAgendaEnvio.ERROR, detalle=str(error)[:300]))
        db.session.commit()
        return False


def mandar(motor):
    """Una vuelta del reloj. Devuelve cuántos salieron."""
    from app.whatsapp.cliente import configurado
    paso = agenda_auto.config(embudos.conversion())[TIPO]
    if not paso['on'] or not paso.get('desde') or not configurado():
        return 0
    agendas = [a for a in _candidatas(datetime.fromisoformat(paso['desde']), motor.ahora) if _toca(a)]
    if not agendas:
        return 0
    hechas = {a for a, in db.session.query(AutAgendaEnvio.appointment_id).filter(
        AutAgendaEnvio.tipo == TIPO, AutAgendaEnvio.appointment_id.in_([a.id for a in agendas]))}
    enviados = 0
    for appt in agendas:
        if appt.id in hechas:
            continue
        try:
            enviados += 1 if _uno(appt, paso, motor.ahora) else 0
        except Exception:  # una agenda rota no frena las demás
            db.session.rollback()
            logger.exception('[CONFIRMACION AUTO] Falló una agenda')
    return enviados
