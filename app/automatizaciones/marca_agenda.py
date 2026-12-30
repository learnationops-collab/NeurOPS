"""El link de agenda que sale de una conversación lleva su marca (17/12/2026).

Al mandar un mensaje (el setter desde el Inbox, el flujo, una cadencia o el aviso de agenda), cada link de la
página de reserva (`/agendas-v2/agenda/...`) sale con `c=<marca>`: el id de la conversación firmado, para que no se
pueda adivinar ni cambiar. La página lo devuelve al reservar y `atar` deja la agenda en esa conversación
(`Appointment.conversation_id`) y le completa el Instagram al cliente si no lo escribió.

Antes la agenda se unía al chat solo por el Instagram del formulario: si el lead escribía otro («mabelg» en vez de
«mabel_gutama»), la conversación no pasaba sola a Confirmación ni le llegaba «ahí vi que agendaste». Un link copiado
fuera del Inbox sale sin marca y sigue el cruce por Instagram. Uno copiado de otra conversación cambia su marca por la
de esta.
"""
import copy
import logging
import re
from urllib.parse import parse_qs, urlsplit

from flask import current_app
from itsdangerous import BadSignature, URLSafeSerializer

from app import db

logger = logging.getLogger(__name__)

PARAMETRO = 'c'
_LINK = re.compile(r'https?://\S*?/agendas-v2/agenda/\S+')
_MARCA = re.compile(r'([?&]' + PARAMETRO + r'=)[^&#]*')
_COLA = '.,;:!?)]}>"\''


def _firma():
    return URLSafeSerializer(current_app.secret_key, salt='agenda-conversacion')


def marca(contacto_id):
    return _firma().dumps(contacto_id)


def contacto_de_marca(valor):
    """El id de la conversación de una marca, o None si no es una marca válida."""
    try:
        cid = _firma().loads(str(valor or ''))
    except BadSignature:
        return None
    return cid if isinstance(cid, int) else None


def _con_marca(url, valor):
    cola = ''
    while url and url[-1] in _COLA:
        url, cola = url[:-1], url[-1] + cola
    if PARAMETRO in parse_qs(urlsplit(url).query):
        # Copiado de otra conversación: la marca vieja ataría la agenda a ese otro chat.
        return _MARCA.sub(lambda m: m.group(1) + valor, url) + cola
    return f"{url}{'&' if '?' in url else '?'}{PARAMETRO}={valor}{cola}"


def marcar_texto(texto, contacto):
    if not texto or not contacto or '/agendas-v2/agenda/' not in texto:
        return texto
    valor = marca(contacto.id)
    return _LINK.sub(lambda m: _con_marca(m.group(0), valor), texto)


def marcar(cuerpo, contacto):
    """Una copia del cuerpo con sus links de agenda marcados (texto y botones). Copia: el cuerpo de un flujo puede
    ser el de su definición, y marcarlo en el lugar le dejaría a otro lead la marca de este."""
    if not contacto or '/agendas-v2/agenda/' not in str(cuerpo):
        return cuerpo
    try:
        def recorrer(x):
            if isinstance(x, dict):
                for k, v in x.items():
                    x[k] = marcar_texto(v, contacto) if isinstance(v, str) else recorrer(v)
            elif isinstance(x, list):
                for i, v in enumerate(x):
                    x[i] = marcar_texto(v, contacto) if isinstance(v, str) else recorrer(v)
            return x
        return recorrer(copy.deepcopy(cuerpo))
    except Exception as e:  # noqa: BLE001  (sin marca el mensaje sale igual)
        logger.error(f"[marca_agenda] contacto {contacto.id}: {e}")
        return cuerpo


def atar(appt, valor):
    """Deja la agenda en la conversación de la marca y completa el Instagram del cliente si falta."""
    cid = contacto_de_marca(valor) if valor else None
    if not cid or not appt:
        return
    from app.automatizaciones import registro
    from app.automatizaciones.modelos import IgContacto
    contacto = db.session.get(IgContacto, cid)
    if not contacto:
        return
    appt.conversation_id = registro._lead(contacto).id
    cliente = appt.client
    if cliente and not (cliente.instagram or '').strip() and contacto.username and not contacto.igsid.startswith('wa:'):
        cliente.instagram = contacto.username
    db.session.flush()
