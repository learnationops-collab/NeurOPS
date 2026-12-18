"""La agenda que nace sin setter toma el de la conversación del lead (18/12/2026, ADR-W599).

El setter de una agenda sale del link (`?o=<código>`). Si el lead reserva por otro link (el del workshop, /free, uno
copiado sin código) o la carga un closer a mano, la agenda quedaba sin setter aunque la conversación la hubiera
trabajado uno, y no le contaba en el reporte (Pau, 4 agendas de diciembre).

Toma el setter asignado a la conversación (`bandeja.asignaciones`) si es un setter activo y el equipo le escribió
antes de la reserva. La fuente (`Appointment.origin`) no cambia. Una agenda del workshop no toma setter: es de
Workshop aunque un setter haya hablado con el lead (ADR-W600).
"""
import logging

from app import db
from app.automatizaciones.modelos import IgMensaje

logger = logging.getLogger(__name__)


def setter_de(appt):
    """El id del setter de la conversación de esa agenda, o None."""
    from app.agendas_v2.servicio import setters_activos
    from app.automatizaciones import agenda_auto, bandeja
    from app.services.fuente_service import FUENTE_WORKSHOP_LANDING, FUENTE_WORKSHOP_VIVO

    if appt.origin in (FUENTE_WORKSHOP_VIVO, FUENTE_WORKSHOP_LANDING):
        return None  # el lead llegó por el workshop: la agenda es de Workshop, no del setter
    contacto = agenda_auto.contacto_de(appt)
    if not contacto:
        return None
    asignado = bandeja.asignaciones([contacto.id]).get(contacto.id)
    if not asignado or asignado['id'] not in {u.id for u in setters_activos()}:
        return None
    hablo = (db.session.query(IgMensaje.id)
             .filter(IgMensaje.contacto_id == contacto.id, IgMensaje.origen == IgMensaje.OTRO,
                     IgMensaje.enviado_en <= appt.created_at).first())
    return asignado['id'] if hablo else None


def completar(appt):
    """Si la agenda no tiene setter, le pone el de su conversación. No hace commit; nunca frena la agenda."""
    if not appt or appt.setter_id:
        return
    try:
        with db.session.begin_nested():
            appt.setter_id = setter_de(appt)
    except Exception as e:  # noqa: BLE001  (la agenda queda sin setter, como antes)
        logger.error(f"[setter_conversacion] agenda {appt.id}: {e}")
