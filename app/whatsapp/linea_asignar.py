"""Las conversaciones de WhatsApp de los leads que trabaja triage quedan a su nombre (ADR-W334, ADR-W402).

Triage (Dari) les escribe desde el número de ventas (el principal, ADR-W402); antes, también desde el +55, que ahora es
el de fulfillment. Un lead con una agenda en su Confirmar (todas las que tienen closer y todavía no pasaron, ADR-W200)
o en su Seguir (sus seguimientos de triage) pasa a ella en el Inbox: su conversación con el principal y, si existe,
la de cada línea (las que quedaron abiertas en el +55 hasta su llamada). Antes de agendar, el lead es del setter;
desde la agenda, de triage.

Corre en cada vuelta del reloj. Cada conversación se pasa una vez por agenda (`variables.agenda_de_linea`): si
después alguien la reasigna a mano, queda así hasta que el lead tenga otra agenda.
"""
import logging
from datetime import timedelta

from sqlalchemy import or_

from app import db
from app.automatizaciones.modelos import IgContacto
from app.models.booking import Appointment
from app.models.user import ROLE_TRIAGE, User
from app.models.whatsapp import WaLinea
from app.whatsapp.cliente import igsid_wa, normalizar, variantes

logger = logging.getLogger(__name__)

MARCA = 'agenda_de_linea'
CERRADAS = ('Cancelado', 'Cancelada', 'Reagendado', 'Reagendada')


def _de_confirmar(usuario, ahora):
    """Las de su Confirmar: las mismas que su tablero, sin el corte por día (desde hace unas horas)."""
    from app.services.confirma_por_todos import acotar
    q = Appointment.query.filter(
        Appointment.start_time >= ahora - timedelta(hours=6),
        Appointment.closer_processed == False,  # noqa: E712
        or_(Appointment.closer_result == 'Pendiente', Appointment.closer_result.is_(None), Appointment.closer_result == ''),
        or_(Appointment.result.notin_(CERRADAS), Appointment.result.is_(None), Appointment.result == ''))
    return acotar(q, usuario).all()


def _de_seguir(usuario):
    from app.services.closer_followup_service import CloserFollowUpService
    from app.services.triage_seguir_service import es_de_la_bandeja
    return [a for a in CloserFollowUpService._base_query(usuario.id).all() if es_de_la_bandeja(a)]


def _telefono(appt):
    from app.automatizaciones import agenda_auto
    return normalizar(agenda_auto._telefono(appt) or '')


def _igsids(telefono, claves):
    """Las conversaciones posibles de ese número: con el principal y con cada línea, en cada forma del número."""
    return {igsid_wa(v, c) for v in variantes(telefono) for c in (None, *claves)}


def asignar_a(usuario, claves, ahora):
    agenda_de = {}  # igsid → id de la agenda (la más próxima gana)
    for appt in sorted(_de_confirmar(usuario, ahora) + _de_seguir(usuario), key=lambda a: a.start_time or ahora, reverse=True):
        telefono = _telefono(appt)
        if telefono:
            agenda_de.update({igsid: appt.id for igsid in _igsids(telefono, claves)})
    if not agenda_de:
        return 0
    pasadas = 0
    for contacto in IgContacto.query.filter(IgContacto.igsid.in_(list(agenda_de))).all():
        agenda_id = agenda_de[contacto.igsid]
        variables = contacto.variables or {}
        if variables.get(MARCA) == agenda_id:
            continue
        if contacto.setter_id != usuario.id:
            contacto.setter_id, contacto.asignado_en = usuario.id, ahora
            pasadas += 1
        contacto.variables = {**variables, MARCA: agenda_id}
    db.session.commit()
    return pasadas


def asignar(ahora):
    """Una vuelta: cada persona activa de triage. Devuelve cuántas conversaciones pasaron a triage."""
    claves = [l.clave for l in WaLinea.query.filter_by(activa=True).all()]
    total = 0
    for usuario in User.query.filter(User.role == ROLE_TRIAGE, User.is_active.is_(True)).all():
        try:
            total += asignar_a(usuario, claves, ahora)
        except Exception:  # una persona con datos rotos no frena a las demás ni al reloj
            db.session.rollback()
            logger.exception(f'[WHATSAPP] Falló la asignación de las conversaciones de {usuario.id}')
    return total
