"""El WhatsApp a quien dejó sus datos y no terminó de agendar (Mario, 26/12, ADR-W682): a los minutos de quedarse quieto
le llega, desde el número de ventas, la plantilla `agenda_sin_terminar` («¿Te ayudo a terminar?»). La conversación queda
a nombre de triage, que firma el mensaje.

Interruptor propio (`agenda.abandono`), apagado de fábrica; al prenderlo solo cuentan los que dejan sus datos desde ahí.
Solo los que le tocan a triage: los del workshop y los que no tienen setter (los demás los sigue su setter, ADR-W621).
No sale si ya agendó, es cliente o alumno, pidió la baja, Meta no le entrega, no califica, alguien ya le escribió desde
ese número o recibió este mismo mensaje hace menos de REPETIR. Lo que pasó queda en el intento (`wa_estado`).
"""
import logging
from datetime import datetime, timedelta

from app import db
from app.agendas_v2 import abandonos
from app.agendas_v2.modelos import SchedIntento
from app.automatizaciones import agenda_auto, embudos, eventos
from app.automatizaciones.modelos import AutAgendaEnvio, IgContacto, IgMensaje
from app.automatizaciones.transporte import ErrorDeEnvio
from app.models.user import ROLE_TRIAGE, User

logger = logging.getLogger(__name__)

TIPO = 'abandono'
NODO = f'agenda:{TIPO}'
ESPERA = timedelta(minutes=15)  # puede estar eligiendo horario todavía
CADUCA = timedelta(hours=3)  # si el reloj estuvo parado, los viejos los contacta triage
REPETIR = timedelta(days=30)


def _candidatos(desde, momento):
    return (SchedIntento.query
            .filter(SchedIntento.estado == 'incompleta', SchedIntento.wa_estado.is_(None),
                    SchedIntento.creado_en >= desde,
                    SchedIntento.actualizado_en <= momento - ESPERA, SchedIntento.actualizado_en >= momento - CADUCA)
            .order_by(SchedIntento.id).all())


def _anotar(intento_id, estado, momento, detalle=None):
    """Sin mover `actualizado_en`: es la hora en que quedó quieto."""
    SchedIntento.query.filter_by(id=intento_id).update({
        'wa_estado': estado, 'wa_en': momento, 'wa_detalle': (detalle or '')[:300] or None,
        'actualizado_en': SchedIntento.actualizado_en}, synchronize_session=False)


def _motivo(intento, payload, telefono, momento):
    """Por qué no se le manda, o None."""
    from app.whatsapp import audiencia
    from app.whatsapp.cliente import igsid_wa, variantes
    if payload.get('descalificada'):
        return 'No califica'
    if not telefono:
        return 'No dejó un teléfono válido'
    if not (payload['lead']['nombre'] or '').strip():
        return 'No dejó su nombre'
    if telefono[-8:] in audiencia.no_entrega(momento):
        return 'Meta no le entrega'
    grupos = audiencia.grupos_descartables(momento)
    if any(telefono[-8:] in grupos[k] for k in audiencia.DESCARTES):
        return 'Ya agendó o ya es cliente'
    contacto = IgContacto.query.filter(IgContacto.igsid.in_([igsid_wa(v) for v in variantes(telefono)])).first()
    if contacto is None:
        return None
    if eventos.cortado(contacto) or audiencia.con_etiqueta([contacto.id], [audiencia.ETIQUETA_BAJA]):
        return 'Pidió la baja o ya es cliente'
    salientes = IgMensaje.query.filter(IgMensaje.contacto_id == contacto.id, IgMensaje.direccion == IgMensaje.SALIENTE)
    if salientes.filter(IgMensaje.origen == IgMensaje.OTRO, IgMensaje.enviado_en >= intento.creado_en).first():
        return 'Ya le habían escrito'
    if salientes.filter(IgMensaje.nodo_id == NODO, IgMensaje.enviado_en >= momento - REPETIR).first():
        return 'Ya recibió este mensaje hace poco'
    return None


def _texto_aprobado(cliente, paso):
    """El cuerpo de la plantilla si Meta la tiene aprobada, o None."""
    for p in cliente.plantillas():
        if p.get('name') == paso['plantilla'] and p.get('language') == paso['idioma'] and p.get('status') == 'APPROVED':
            return next((c.get('text') or '' for c in p.get('components') or [] if c.get('type') == 'BODY'), None)
    return None


def _uno(intento, payload, paso, texto, cliente, triage_id, momento):
    from app.whatsapp import audiencia
    from app.whatsapp.cliente import normalizar
    intento_id, lead = intento.id, payload['lead']
    telefono = normalizar(lead['telefono'])
    motivo = _motivo(intento, payload, telefono, momento)
    if motivo:
        _anotar(intento_id, AutAgendaEnvio.SALTADO, momento, motivo)
        db.session.commit()
        return False
    # Se anota antes de mandar: si algo se corta en el medio, no le llega dos veces.
    _anotar(intento_id, AutAgendaEnvio.ENVIADO, momento)
    db.session.commit()
    nombre = lead['nombre'].strip()
    primero = nombre.split()[0]
    try:
        mid = cliente.plantilla(telefono, paso['plantilla'], paso['idioma'], [primero])
    except ErrorDeEnvio as error:
        logger.error(f'[ABANDONO AUTO] intento #{intento_id}: {error}')
        _anotar(intento_id, AutAgendaEnvio.ERROR, momento, str(error))
        db.session.commit()
        return False
    contacto = audiencia.contacto_wa(telefono, nombre[:150], momento)
    if contacto.setter_id is None and triage_id:
        contacto.setter_id, contacto.asignado_en = triage_id, momento
    db.session.add(IgMensaje(
        contacto_id=contacto.id, mid=mid, direccion=IgMensaje.SALIENTE, origen=IgMensaje.MOTOR, nodo_id=NODO,
        texto=texto.replace('{{1}}', primero), enviado_en=momento,
        contenido={'plantilla': {'nombre': paso['plantilla'], 'idioma': paso['idioma'], 'botones': []}}))
    db.session.commit()
    return True


def mandar(motor):
    """Una vuelta del reloj. Devuelve cuántos salieron."""
    from app.whatsapp.cliente import ClienteWhatsapp, configurado
    paso = agenda_auto.config(embudos.conversion())[TIPO]
    if not paso['on'] or not paso.get('desde') or not configurado():
        return 0
    momento = motor.ahora
    casos = [(i, abandonos.reserva_de(i)) for i in _candidatos(datetime.fromisoformat(paso['desde']), momento)]
    # Los que tienen setter los sigue su setter: quedan sin anotar y salen solos al vencer CADUCA.
    casos = [(i, r[2]) for i, r in casos if r and (r[2].get('funnel_tipo') == 'workshop' or not i.setter_user_id)]
    if not casos:
        return 0
    cliente = ClienteWhatsapp()
    texto = _texto_aprobado(cliente, paso)
    if texto is None:
        logger.warning(f"[ABANDONO AUTO] La plantilla {paso['plantilla']} todavía no está aprobada")
        return 0
    triage = User.query.filter(User.role == ROLE_TRIAGE, User.is_active.is_(True)).order_by(User.id).first()
    triage_id = triage.id if triage else None
    enviados = 0
    for intento, payload in casos:
        try:
            enviados += 1 if _uno(intento, payload, paso, texto, cliente, triage_id, momento) else 0
        except Exception:  # un intento roto no frena a los demás
            db.session.rollback()
            logger.exception('[ABANDONO AUTO] Falló un intento')
    return enviados


def envios(desde):
    """{estado: cuántos} desde esa fecha. Los enviados salen de los mensajes: si el lead agenda, su intento se borra."""
    filas = dict(db.session.query(SchedIntento.wa_estado, db.func.count()).filter(
        SchedIntento.wa_en >= desde, SchedIntento.wa_estado.in_((AutAgendaEnvio.SALTADO, AutAgendaEnvio.ERROR)))
        .group_by(SchedIntento.wa_estado).all())
    salieron = IgMensaje.query.filter(IgMensaje.nodo_id == NODO, IgMensaje.enviado_en >= desde).count()
    return {**filas, **({AutAgendaEnvio.ENVIADO: salieron} if salieron else {})}
