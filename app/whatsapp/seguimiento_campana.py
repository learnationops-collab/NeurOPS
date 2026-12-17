"""Quien contesta la invitación al taller escribiendo, sin tocar «Darme acceso» (ADR-W557).

  · Le toca a quien recibió una plantilla de invitación (las que tienen regla para «Darme acceso» o «Quiero mi
    entrada», `audiencia.ANOTARSE`) en la última
    semana, después escribió algo que no es un botón, una baja ni el mensaje automático de su WhatsApp Business,
    y nadie le contestó en HORAS. Sigue abierta la ventana de 24 h, así que sale un mensaje común.
  · Sale una vez por taller: el link para agendar la clase (el mismo botón de la respuesta a «Darme acceso») y un
    aviso a su setter (o a los setters, si no tiene) que abre la conversación.
  · Si un setter contestó, o el lead tocó «Darme acceso» (etiqueta `confirmado`), no sale nada.
"""
import logging
import re
from datetime import timedelta

from app import db
from app.automatizaciones.modelos import AutEjecucion, IgContacto, IgMensaje
from app.models.whatsapp import WaEnvio, WaRespuestaBoton
from app.whatsapp import audiencia, respuestas
from app.whatsapp.cliente import PREFIJO, SEP_LINEA

logger = logging.getLogger(__name__)

CONFIRMADO = 'confirmado'
HORAS = timedelta(hours=3)
VENTANA = timedelta(hours=23, minutes=30)
DIAS_INVITACION = 7
CADA = timedelta(minutes=10)
TEXTO = ('{nombre}, por las dudas te dejo el link para agendar la clase del {fecha} en tu Google Calendar 👇\n\n'
         'Si te quedó alguna duda, escribime por acá.')
# Lo que contesta solo un WhatsApp Business: no es una respuesta del lead.
AUTOMATICA = re.compile(r'gracias por comunicarte|en este momento no (podemos|puedo)|te responderemos|'
                        r'mensaje autom', re.I)
_ultima = None


def _reglas():
    return {r.plantilla: r for r in WaRespuestaBoton.query.filter(WaRespuestaBoton.boton.in_(audiencia.ANOTARSE)).all()}


def _botones():
    return {audiencia._llano(r.boton) for r in WaRespuestaBoton.query.with_entities(WaRespuestaBoton.boton)} | {
        audiencia._llano(b.get('titulo') or '') for (bs,) in db.session.query(WaRespuestaBoton.botones) for b in bs or []}


def _libre(texto, botones):
    llano = audiencia._llano(texto)
    return bool(llano) and llano not in botones and not audiencia.es_baja(texto) and not AUTOMATICA.search(texto or '')


def candidatos(ahora):
    """[(contacto, regla, primer texto libre)] a los que les toca."""
    reglas = _reglas()
    if not reglas:
        return []
    contactos = (IgContacto.query
                 .filter(IgContacto.igsid.like(f'{PREFIJO}%'), ~IgContacto.igsid.contains(SEP_LINEA),
                         IgContacto.ultimo_entrante_en.between(ahora - VENTANA, ahora - HORAS))
                 .all())
    contactos = [c for c in contactos if (c.variables or {}).get('plantilla') in reglas]
    if not contactos:
        return []
    ids = [c.id for c in contactos]
    fuera = audiencia.con_etiqueta(ids, [CONFIRMADO, audiencia.ETIQUETA_BAJA])
    en_flujo = {cid for (cid,) in db.session.query(AutEjecucion.contacto_id).filter(
        AutEjecucion.contacto_id.in_(ids), AutEjecucion.estado.in_(AutEjecucion.ABIERTOS))}
    botones, salida = _botones(), []
    for c in contactos:
        if c.id in fuera or c.id in en_flujo:
            continue
        envio = (WaEnvio.query.filter(WaEnvio.contacto_id == c.id, WaEnvio.enviado_en >= ahora - timedelta(days=DIAS_INVITACION),
                                      WaEnvio.plantilla.in_(list(reglas)))
                 .order_by(WaEnvio.enviado_en.desc()).first())
        if envio is None:
            continue
        mensajes = (IgMensaje.query.filter(IgMensaje.contacto_id == c.id, IgMensaje.enviado_en >= envio.enviado_en)
                    .order_by(IgMensaje.enviado_en).all())
        if not mensajes or mensajes[-1].direccion != IgMensaje.ENTRANTE:
            continue
        if any(m.direccion == IgMensaje.SALIENTE and m.origen != IgMensaje.MOTOR for m in mensajes):
            continue  # ya le escribió un setter
        libres = [m for m in mensajes if m.direccion == IgMensaje.ENTRANTE and _libre(m.texto, botones)]
        if libres:
            salida.append((c, reglas[envio.plantilla], libres[0].texto))
    return salida


def _avisar(contacto, texto):
    from app.services import avisos_service

    destino = ('user', contacto.setter_id) if contacto.setter_id else avisos_service.destino(['setter'])
    nombre = audiencia.nombre_de(contacto) or contacto.username or 'Un lead'
    avisos_service.avisar('taller_respuesta', *destino, f'{nombre} contestó la invitación al taller',
                          f'Escribió «{(texto or "")[:200]}» y no pidió acceso. Le salió el link para agendar la clase.',
                          origen='inbox', origen_id=contacto.id)


def mandar(ahora, fecha):
    """Manda los que tocan (como mucho una vuelta cada CADA). Devuelve cuántos salieron."""
    global _ultima
    if not fecha or (_ultima and ahora - _ultima < CADA):
        return 0
    _ultima = ahora
    enviados = 0
    for contacto, regla, texto in candidatos(ahora):
        variables = contacto.variables or {}
        if variables.get('seguimiento_taller') == fecha:
            continue
        contacto.variables = {**variables, 'seguimiento_taller': fecha}
        cuerpo = respuestas.con_nombre(TEXTO.replace('{fecha}', fecha), audiencia.nombre_de(contacto))
        link = next(((b['titulo'], b['url']) for b in regla.botones or [] if b.get('url')), None)
        if respuestas._mandar_partes(contacto, respuestas._armar(cuerpo, link, []), ahora,
                                     'Seguimiento de la invitación al taller'):
            enviados += 1
        _avisar(contacto, texto)
        db.session.commit()
    return enviados
