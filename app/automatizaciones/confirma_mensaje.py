"""El chat de Inbox › Confirmaciones y la agenda (ADR-W656).

  · `marcar` / `limpiar`: el mensaje con el que el lead confirmó (`contenido['confirma']` = id de la agenda). Uno por
    agenda; al deshacer la confirmación, desde donde sea, la marca se va.
  · `contactada`: escribirle al lead desde Work ya es contactarlo, así que nadie marca «Contactado» a mano.
"""
import logging

from app import db
from app.automatizaciones.modelos import IgMensaje
from app.models.booking import Appointment
from app.whatsapp import linea_escribir

logger = logging.getLogger(__name__)
# Los estados de una agenda que nadie trabajó todavía: una cancelada o ya confirmada no se toca.
SIN_CONTACTAR = ('', 'pendiente', 'agendado', 'agendada', 'por_confirmar')


def agenda_de(mensaje):
    """La agenda que confirmó ese mensaje del lead, o None."""
    return mensaje.contenido.get('confirma') if isinstance(mensaje.contenido, dict) else None


def limpiar(appt):
    contacto = linea_escribir.conversacion(linea_escribir.VENTAS, appt)
    if contacto is None:
        return
    for m in IgMensaje.query.filter_by(contacto_id=contacto.id, direccion=IgMensaje.ENTRANTE):
        if agenda_de(m) == appt.id:
            m.contenido = {k: v for k, v in m.contenido.items() if k != 'confirma'}


def marcar(appt, mensaje):
    limpiar(appt)
    contenido = mensaje.contenido if isinstance(mensaje.contenido, dict) else {}
    mensaje.contenido = {**contenido, 'confirma': appt.id}


def contactada(appt, usuario):
    """Pasa la agenda a Contactado si nadie la había tocado. Corre con el mensaje ya enviado: si falla, solo se anota."""
    from app.services import ficha_acciones_service
    if (appt.confirmation_stage or 'por_contactar') != 'por_contactar' \
            or (appt.result or '').strip().lower() not in SIN_CONTACTAR:
        return
    appt_id = appt.id
    try:
        ficha_acciones_service.confirmacion(appt, {'etapa': 'contactado'}, usuario)
    except Exception as e:
        db.session.rollback()
        logger.error(f'[confirmaciones] contactado de la agenda {appt_id}: {e}')


def contactada_desde_chat(contacto_id, agenda_id, usuario):
    """Lo mismo desde el chat, que manda la agenda abierta (`agenda`): solo si esa conversación es la de su lead."""
    appt = db.session.get(Appointment, agenda_id) if isinstance(agenda_id, int) else None
    contacto = linea_escribir.conversacion(linea_escribir.VENTAS, appt) if appt else None
    if contacto is not None and contacto.id == contacto_id:
        contactada(appt, usuario)
