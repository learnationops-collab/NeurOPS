"""Las conversaciones de WhatsApp de los leads que trabaja Dari quedan a su nombre (ADR-W334).

Dari les escribe desde los dos números (el principal y el suyo, ADR-W316). Un lead con una agenda en su Confirmar
(todas las que tienen closer y todavía no pasaron, ADR-W200) o en su Seguir (sus seguimientos de triage) pasa a ella
en el Inbox: la conversación con el número principal y la de su línea, si existen. Antes de agendar, el lead es del
setter; desde la agenda, de Dari.

Corre en cada vuelta del reloj. Cada conversación se pasa una vez por agenda (`variables.agenda_de_linea`): si
después alguien la reasigna a mano, queda así hasta que el lead tenga otra agenda.
"""
import logging
from datetime import timedelta

from sqlalchemy import or_

from app import db
from app.automatizaciones.modelos import IgContacto
from app.models.booking import Appointment
from app.models.user import User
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


def _igsids(telefono, linea):
    """Las conversaciones posibles de ese número: con el principal y con la línea, en cada forma del número."""
    return {igsid for v in variantes(telefono) for igsid in (igsid_wa(v), igsid_wa(v, linea.clave))}


def asignar_linea(linea, ahora):
    usuario = db.session.get(User, linea.usuario_id)
    if usuario is None or not usuario.is_active:
        return 0
    agenda_de = {}  # igsid → id de la agenda (la más próxima gana)
    for appt in sorted(_de_confirmar(usuario, ahora) + _de_seguir(usuario), key=lambda a: a.start_time or ahora, reverse=True):
        telefono = _telefono(appt)
        if telefono:
            agenda_de.update({igsid: appt.id for igsid in _igsids(telefono, linea)})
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
    """Una vuelta: las líneas activas con dueño. Devuelve cuántas conversaciones pasaron a su dueño."""
    total = 0
    for linea in WaLinea.query.filter(WaLinea.activa.is_(True), WaLinea.usuario_id.isnot(None)).all():
        try:
            total += asignar_linea(linea, ahora)
        except Exception:  # una línea rota no frena las demás ni el reloj
            db.session.rollback()
            logger.exception(f'[WHATSAPP] Falló la asignación de la línea {linea.clave}')
    return total
