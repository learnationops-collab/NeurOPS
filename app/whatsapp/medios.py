"""Lo que WhatsApp manda además del texto, para verlo en el chat del Inbox.

  · Cita: el lead tocó «Responder» sobre un mensaje (`context.id`) o le puso una reacción (`reaction.message_id`).
    Es el `mid` de otro `IgMensaje`; si no está (se mandó desde el teléfono), la cita queda sin texto.
  · Medio: sticker, foto, audio, video o documento. Llega solo el id de Meta; el archivo se baja con el token
    cuando el chat lo pide (`descargar`) y vale 30 días en Meta. Lo último que se bajó queda en memoria.
"""
import logging
import subprocess
from collections import OrderedDict

import requests

from app.automatizaciones.modelos import IgMensaje
from app.automatizaciones.transporte import ErrorDeEnvio
from app.whatsapp import como_se_vio
from app.whatsapp.cliente import ClienteWhatsapp

logger = logging.getLogger(__name__)

TIPOS = ('sticker', 'image', 'audio', 'video', 'document')
TIPOS_INSTAGRAM = ('audio',)
CACHE_MAX = 60
CACHE_BYTES_MAX = 2 * 1024 * 1024  # lo más grande (videos) no se guarda: se baja cada vez
_cache = OrderedDict()


def _whatsapp(mensaje):
    contenido = mensaje.contenido if isinstance(mensaje.contenido, dict) else {}
    original = contenido.get('whatsapp')
    return original if isinstance(original, dict) else {}


def _citado(original):
    if original.get('type') == 'reaction':
        return (original.get('reaction') or {}).get('message_id')
    return (original.get('context') or {}).get('id')


def _de_instagram(mensaje):
    """El audio que manda Instagram: llega con la URL de su CDN (sigue andando semanas después). Se baja desde el
    servidor, como el de WhatsApp, para que el chat lo reproduzca."""
    contenido = mensaje.contenido if isinstance(mensaje.contenido, dict) else {}
    for adjunto in contenido.get('adjuntos') or []:
        url = (adjunto.get('payload') or {}).get('url') if isinstance(adjunto, dict) else None
        if url and adjunto.get('type') in TIPOS_INSTAGRAM:
            return {'tipo': adjunto['type'], 'media_id': None, 'url_origen': url, 'leyenda': None, 'nombre': None}
    return None


def _foto_nuestra(mensaje):
    """El link de la foto que mandó el equipo desde el chat (ADR-W712), o None."""
    contenido = mensaje.contenido if isinstance(mensaje.contenido, dict) else {}
    adjunto = contenido.get('attachment')
    if mensaje.direccion != IgMensaje.SALIENTE or not isinstance(adjunto, dict) or adjunto.get('type') != 'image':
        return None
    return (adjunto.get('payload') or {}).get('url')


def medio(mensaje):
    """{tipo, media_id, leyenda, nombre} (el de Instagram, con `url_origen`) o None."""
    if _foto_nuestra(mensaje):
        return None  # la sirve Work, no hay nada que bajar de Meta
    original = _whatsapp(mensaje)
    tipo = original.get('type')
    datos = original.get(tipo) if tipo in TIPOS else None
    if not isinstance(datos, dict) or not datos.get('id'):
        return _de_instagram(mensaje)
    return {'tipo': tipo, 'media_id': datos['id'], 'leyenda': datos.get('caption'), 'nombre': datos.get('filename')}


def para_chat(mensaje, contacto_id):
    """Lo que ve el chat del medio: sin el id de Meta, con la ruta que lo baja."""
    nuestra = _foto_nuestra(mensaje)
    if nuestra:
        return {'tipo': 'image', 'leyenda': mensaje.contenido.get('leyenda'), 'nombre': None, 'url': nuestra}
    datos = medio(mensaje)
    if datos is None:
        return None
    return {'tipo': datos['tipo'], 'leyenda': datos['leyenda'], 'nombre': datos['nombre'],
            'url': f'/api/inbox/conversaciones/{contacto_id}/mensajes/{mensaje.id}/medio'}


def citas(mensajes, contacto_id):
    """{id del mensaje: {id, texto, direccion, reaccion}} de los que responden o reaccionan a otro."""
    pedidos = {m.id: _citado(_whatsapp(m)) for m in mensajes}
    pedidos = {k: v for k, v in pedidos.items() if v}
    if not pedidos:
        return {}
    citados = {m.mid: m for m in mensajes if m.mid in pedidos.values()}
    faltan = set(pedidos.values()) - set(citados)
    if faltan:
        citados.update({m.mid: m for m in IgMensaje.query.filter(
            IgMensaje.contacto_id == contacto_id, IgMensaje.mid.in_(faltan)).all()})
    por_id = {m.id: m for m in mensajes}
    vistos = como_se_vio.de(citados.values())
    salida = {}
    for mensaje_id, mid in pedidos.items():
        citado = citados.get(mid)
        salida[mensaje_id] = {
            'id': citado.id if citado else None,
            'texto': como_se_vio.en_linea(como_se_vio.texto(citado, vistos)) if citado else None,
            'direccion': citado.direccion if citado else None,
            'reaccion': _whatsapp(por_id[mensaje_id]).get('type') == 'reaction',
        }
    return salida


def descargar(media_id):
    """(bytes, mime). Lanza ErrorDeEnvio si Meta no lo da (más de 30 días, token vencido)."""
    if media_id in _cache:
        _cache.move_to_end(media_id)
        return _cache[media_id]
    datos = para_navegador(*ClienteWhatsapp().medio(media_id))
    if len(datos[0]) <= CACHE_BYTES_MAX:
        _cache[media_id] = datos
        while len(_cache) > CACHE_MAX:
            _cache.popitem(last=False)
    return datos


def para_navegador(contenido, mime):
    """El audio de WhatsApp llega en ogg/opus, que Safari (Mac y iPhone) no reproduce: se pasa a MP3, que suena en
    todos (Ops y Ventas 21/12, t8). Si ffmpeg falla, va el original. Lo demás no se toca."""
    if not (mime or '').startswith('audio/ogg'):
        return contenido, mime
    try:
        salida = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', 'pipe:0', '-vn', '-f', 'mp3', '-b:a', '64k', 'pipe:1'],
                                input=contenido, capture_output=True, timeout=30, check=True).stdout
    except (OSError, subprocess.SubprocessError) as error:
        logger.error(f'[WHATSAPP] audio a mp3: {error}')
        return contenido, mime
    return (salida, 'audio/mpeg') if salida else (contenido, mime)


def descargar_de_instagram(url, tipo):
    """(bytes, mime) del CDN de Instagram. Su audio viene como video/mp4: se rotula audio/mp4 para el reproductor."""
    try:
        respuesta = requests.get(url, timeout=30)
    except requests.RequestException as error:
        logger.error(f'[INSTAGRAM] medio: {error}')
        raise ErrorDeEnvio(str(error))
    if respuesta.status_code >= 400:
        logger.error(f'[INSTAGRAM] medio: HTTP {respuesta.status_code}')
        raise ErrorDeEnvio(f'HTTP {respuesta.status_code}')
    mime = (respuesta.headers.get('Content-Type') or 'application/octet-stream').split(';')[0]
    return respuesta.content, 'audio/mp4' if tipo == 'audio' and mime in ('video/mp4', 'application/octet-stream') else mime
