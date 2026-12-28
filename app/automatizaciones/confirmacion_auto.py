"""El primer mensaje de confirmación de Dari sale solo (Sales Team 19/12, ADR-W644): cuando alguien agenda, con cualquier closer, a
los 20 segundos le llega por WhatsApp, desde el número de ventas, la plantilla con el texto que ella manda siempre
(`confirmacion_dari`: «Te saluda Dari de Learnation… ¿Te queda bien ese horario?»). La conversación queda en Inbox › Confirmaciones a nombre de triage,
que confirma las agendas de todo el equipo (ADR-W200, ADR-W684).

Al agendar se programa su envío (`programar`); el reloj del motor, que da una vuelta por minuto, manda lo que haya quedado.

Tiene su propio interruptor (`agenda.confirma`), aparte del resto de lo automático de Agenda. No sale si:
  · la llamada es una reprogramación o la cargó alguien del equipo a mano (ya se habló con el lead);
  · es Momentum (la confirma el closer) o empieza en menos de una hora;
  · alguien ya le escribió desde ese número después de que agendó;
  · pidió la baja o ya es cliente.
Lo que pasó con cada una queda en `AutAgendaEnvio` (tipo `confirma`), que evita que salga dos veces.
"""
import logging
import threading
from datetime import datetime, timedelta

from flask import current_app

from app import db
from app.automatizaciones import agenda_auto, embudos, eventos
from app.automatizaciones.modelos import AutAgendaEnvio, IgMensaje
from app.services import confirma_por_todos

logger = logging.getLogger(__name__)

TIPO = 'confirma'
ESPERA = timedelta(seconds=20)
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
    # Con `evento_slug` y sin `manual`: la reservó el lead desde un link.
    return bool(appt.closer_id and datos.get('evento_slug') and not datos.get('manual')
                and 'momentum' not in (appt.origin or '').lower()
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
                              automatico=True, duenio_id=confirma_por_todos.triage_id())
        return True
    except linea_escribir.EscrituraInvalida as error:
        db.session.rollback()
        logger.error(f'[CONFIRMACION AUTO] agenda #{agenda_id}: {error}')
        db.session.add(AutAgendaEnvio(appointment_id=agenda_id, tipo=TIPO, canal='whatsapp',
                                      estado=AutAgendaEnvio.ERROR, detalle=str(error)[:300]))
        db.session.commit()
        return False


def programar(appt):
    """Recién agendada: la manda a los ESPERA, sin esperar la vuelta del reloj. Nunca rompe la agenda."""
    try:
        app = current_app._get_current_object()
        if app.testing or not agenda_auto.config(embudos.conversion())[TIPO]['on'] or not _toca(appt):
            return
        tarea = threading.Timer(ESPERA.total_seconds() + 1, _a_tiempo, args=(app,))
        tarea.daemon = True
        tarea.start()
    except Exception:  # noqa: BLE001
        logger.exception('[CONFIRMACION AUTO] No se pudo programar; la manda el reloj')


def _a_tiempo(app):
    from app.automatizaciones import servicio
    with app.app_context():
        try:
            with servicio.con_motor() as motor:
                mandar(motor)
        except (servicio.MotorOcupado, servicio.MotorApagado):
            logger.info('[CONFIRMACION AUTO] Motor ocupado o apagado: queda para el reloj')
        except Exception:
            logger.exception('[CONFIRMACION AUTO] Falló el envío programado; queda para el reloj')
        finally:
            db.session.remove()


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
