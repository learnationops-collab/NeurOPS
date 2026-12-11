"""El mensaje del broadcast en el chat: la plantilla que recibió el lead queda como mensaje saliente (con su nombre
y los botones al pie), para que el setter vea a qué está respondiendo. La de un taller o de un broadcast de la herramienta
entra al salir (ADR-W369, ADR-W522): así el Inbox muestra también a los que no contestaron; la de un broadcast a mano
de antes, cuando el lead responde.

El texto de la plantilla sale de Meta (una vez por proceso; una plantilla nueva fuerza otra lectura). Su `mid`
es el `wamid` del envío: se agrega una sola vez.
"""
import logging

from app import db
from app.automatizaciones.modelos import IgContacto, IgMensaje
from app.automatizaciones.transporte import ErrorDeEnvio
from app.whatsapp.cliente import ClienteWhatsapp

logger = logging.getLogger(__name__)

_PLANTILLAS = {}  # nombre -> (cuerpo, botones)


def _leer_plantillas():
    try:
        plantillas = ClienteWhatsapp().plantillas()
    except ErrorDeEnvio as error:
        logger.error(f'[WHATSAPP] No se pudieron leer las plantillas: {error}')
        return
    for p in plantillas:
        componentes = p.get('components') or []
        cuerpo = next((c.get('text') or '' for c in componentes if c.get('type') == 'BODY'), '')
        botones = [b.get('text') for c in componentes if c.get('type') == 'BUTTONS' for b in c.get('buttons') or []]
        _PLANTILLAS[p['name']] = (cuerpo, [b for b in botones if b])


def texto(envio):
    """El mensaje como lo vio el lead, o None si la plantilla ya no está en Meta."""
    if envio.plantilla not in _PLANTILLAS:
        _leer_plantillas()
    if envio.plantilla not in _PLANTILLAS:
        return None
    from app.whatsapp.envios import _primer_nombre
    cuerpo, botones = _PLANTILLAS[envio.plantilla]
    if envio.con_nombre:
        cuerpo = cuerpo.replace('{{1}}', _primer_nombre(envio.nombre))
    pie = '  '.join(f'[{b}]' for b in botones)
    return f'{cuerpo}\n\n{pie}' if pie else cuerpo


def registrar(contacto, envio):
    """Agrega el mensaje del broadcast al chat del contacto, si todavía no está."""
    if not envio.wamid or not envio.enviado_en or IgMensaje.query.filter_by(mid=envio.wamid).first():
        return
    contenido = texto(envio)
    if contenido is None:
        return
    db.session.add(IgMensaje(contacto_id=contacto.id, mid=envio.wamid, direccion=IgMensaje.SALIENTE,
                             # Como el bot: no es un seguimiento del setter ni le contesta a nadie.
                             origen=IgMensaje.MOTOR, texto=contenido, autor_id=envio.enviado_por_id,
                             contenido={'broadcast': {'lote': envio.lote, 'plantilla': envio.plantilla}},
                             enviado_en=envio.enviado_en))


def marcar(contacto, envio):
    """El broadcast con que el Inbox agrupa al contacto: la etiqueta del taller o «Broadcast» si salió a mano.
    `broadcast_en` (el primer mensaje de ese broadcast que le salió) separa a los que contestaron de los que no:
    un recordatorio del mismo taller no lo mueve."""
    variables = dict(contacto.variables or {})
    if variables.get('broadcast') == envio.lote:
        return
    from app.models.whatsapp_taller import WaPasoTaller
    paso = db.session.get(WaPasoTaller, envio.paso_id) if envio.paso_id else None
    if paso:
        nombre = paso.plan.etiqueta or 'Broadcast'
    else:
        from app.whatsapp.broadcasts import de_lote
        broadcast = de_lote(envio.lote)  # uno de la herramienta (ADR-W522): su nombre es su etiqueta
        nombre = broadcast.nombre if broadcast else 'Broadcast'
    desde = variables.get('broadcast_en') if variables.get('broadcast_nombre') == nombre else None
    variables.update(origen='broadcast', broadcast=envio.lote, plantilla=envio.plantilla, broadcast_nombre=nombre,
                     broadcast_en=desde or (envio.enviado_en.isoformat() if envio.enviado_en else None))
    contacto.variables = variables


def al_salir(envio):
    """Una plantilla recién mandada a un contacto que ya existe (la de un taller o la de un broadcast de la
    herramienta, ADR-W522): al chat de su contacto y el contacto, a ese broadcast."""
    contacto = db.session.get(IgContacto, envio.contacto_id) if envio.contacto_id else None
    if contacto is None:
        return
    registrar(contacto, envio)
    marcar(contacto, envio)
