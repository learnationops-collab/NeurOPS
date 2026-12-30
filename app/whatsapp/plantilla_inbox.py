"""Mandar una plantilla aprobada desde el chat del Inbox (ADR-W295). Pasadas 24 h del último mensaje del lead,
WhatsApp solo deja escribirle con una plantilla: el setter elige una y sale a su nombre, marcada como seguimiento.

Se ofrecen solo las aprobadas que se llaman `seguimiento_…` (las de campaña son del broadcast), de texto y con a
lo sumo una variable ({{1}} = el primer nombre del lead).
"""
import re

from app import db
from app.automatizaciones.acciones import AccionInvalida
from app.automatizaciones.modelos import IgMensaje
from app.automatizaciones.transporte import ErrorDeEnvio
from app.whatsapp.cliente import cliente_de, es_whatsapp, telefono_de
from app.whatsapp.envios import _primer_nombre

PREFIJO = 'seguimiento_'


def _forma(p):
    """{nombre, idioma, texto, botones, con_nombre} o None si no se puede mandar desde el chat."""
    if p.get('status') != 'APPROVED' or not (p.get('name') or '').startswith(PREFIJO):
        return None
    componentes = p.get('components') or []
    if any(c.get('type') == 'HEADER' and c.get('format') not in (None, 'TEXT') for c in componentes):
        return None
    if any('{{' in (c.get('text') or '') for c in componentes if c.get('type') == 'HEADER'):
        return None
    cuerpo = next((c.get('text') or '' for c in componentes if c.get('type') == 'BODY'), '')
    variables = set(re.findall(r'\{\{(\d+)\}\}', cuerpo))
    if not cuerpo or variables - {'1'}:
        return None
    botones = [b.get('text') for c in componentes if c.get('type') == 'BUTTONS' for b in c.get('buttons') or []]
    return {'nombre': p['name'], 'idioma': p.get('language') or 'es', 'texto': cuerpo,
            'botones': [b for b in botones if b], 'con_nombre': bool(variables)}


def disponibles(contacto=None):
    """Las de la cuenta del número de la conversación: cada número tiene sus plantillas."""
    try:
        plantillas = cliente_de(contacto.igsid if contacto else None).plantillas()
    except ErrorDeEnvio as error:
        raise AccionInvalida(f'Meta no respondió: {error}')
    return sorted(filter(None, map(_forma, plantillas)), key=lambda p: p['nombre'])


def completa(forma, contacto):
    return forma['texto'].replace('{{1}}', _primer_nombre(contacto.nombre))


def mandar(contacto, autor_id, nombre, idioma, ahora):
    """Manda la plantilla y la deja en el chat. Devuelve el `IgMensaje`."""
    if not es_whatsapp(contacto.igsid):
        raise AccionInvalida('Las plantillas son solo para WhatsApp')
    elegida = next((p for p in disponibles(contacto) if p['nombre'] == nombre and p['idioma'] == idioma), None)
    if elegida is None:
        raise AccionInvalida('Esa plantilla no está aprobada')
    primer = _primer_nombre(contacto.nombre)
    try:
        mid = cliente_de(contacto.igsid).plantilla(telefono_de(contacto.igsid), nombre, idioma,
                                          [primer] if elegida['con_nombre'] else None)
    except ErrorDeEnvio as error:
        raise AccionInvalida(f'WhatsApp no la aceptó: {error}')
    texto = completa(elegida, contacto)
    mensaje = IgMensaje(contacto_id=contacto.id, mid=mid, direccion=IgMensaje.SALIENTE, origen=IgMensaje.OTRO,
                        texto=texto, enviado_en=ahora, autor_id=autor_id,
                        contenido={'plantilla': {'nombre': nombre, 'idioma': idioma, 'botones': elegida['botones']}})
    db.session.add(mensaje)
    db.session.flush()
    return mensaje
