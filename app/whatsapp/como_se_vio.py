"""Un mensaje de WhatsApp como lo vio la persona (ADR-W679): las variables de la plantilla con lo que se le mandó y los
botones aparte del texto.

Los de antes guardaron el texto con «{{2}}» sin completar y los botones escritos al pie («[Darme de baja]»). Se corrigen
al leer y no en la base: los valores de cada envío siguen en `WaEnvio.parametros`.
"""
import re

from app.automatizaciones.modelos import IgMensaje

VARIABLE = re.compile(r'\{\{(\d+)\}\}')
PIE = re.compile(r'\n\n(\[[^\[\]\n]+\](?:  \[[^\[\]\n]+\])*)$')
# *negrita*, _cursiva_ y ~tachado~, solo si envuelven palabras enteras (no el «_» de un link).
FORMATO = re.compile(r'(?<![\w*_~/])([*_~])(?=\S)([^\n]*?\S)\1(?![\w*_~/])')


def completar(texto, valores):
    """Pone cada valor en su «{{n}}»; el que no tiene valor queda como está."""
    def poner(m):
        n = int(m.group(1))
        return str(valores[n - 1]) if 1 <= n <= len(valores) else m.group(0)
    return VARIABLE.sub(poner, texto)


def en_linea(texto):
    """Sin los signos de formato: para la vista previa de una fila."""
    return FORMATO.sub(r'\2', FORMATO.sub(r'\2', texto or ''))


def _de_whatsapp(contenido):
    """(botones, link) del mensaje interactivo que salió: los títulos y, si abre una página, {titulo, url}."""
    cuerpo = contenido.get('whatsapp')
    accion = ((cuerpo.get('interactive') if isinstance(cuerpo, dict) else None) or {}).get('action') or {}
    if accion.get('name') == 'cta_url':
        datos = accion.get('parameters') or {}
        return [], {'titulo': datos.get('display_text'), 'url': datos.get('url')}
    botones = [(b.get('reply') or {}).get('title') for b in accion.get('buttons') or []]
    filas = [f.get('title') for s in accion.get('sections') or [] for f in s.get('rows') or []]
    return [t for t in botones + filas if t], None


def de(mensajes):
    """{id: {texto, botones, link}} de los mensajes nuestros que salieron por WhatsApp; los demás no están."""
    nuestros = [m for m in mensajes if m.direccion == IgMensaje.SALIENTE and isinstance(m.contenido, dict)
                and any(k in m.contenido for k in ('broadcast', 'plantilla', 'whatsapp'))]
    a_medias = [m.mid for m in nuestros if 'broadcast' in m.contenido and '{{' in (m.texto or '')]
    envios = {}
    if a_medias:
        from app.models.whatsapp import WaEnvio
        envios = {e.wamid: e for e in WaEnvio.query.filter(WaEnvio.wamid.in_(a_medias)).all()}
    salida = {}
    for m in nuestros:
        texto = m.texto or ''
        botones, link = _de_whatsapp(m.contenido)
        plantilla = m.contenido.get('broadcast') or m.contenido.get('plantilla')
        if isinstance(plantilla, dict):
            botones = plantilla.get('botones')
            if botones is None:
                pie = PIE.search(texto)
                botones = pie.group(1)[1:-1].split(']  [') if pie else []
                texto = texto[:pie.start()] if pie else texto
        if m.mid in envios:
            from app.whatsapp.envios import _parametros
            texto = completar(texto, _parametros(envios[m.mid]) or [])
        salida[m.id] = {'texto': texto, 'botones': botones, 'link': link}
    return salida


def texto(mensaje, vistos):
    """El texto de un mensaje, con `vistos = de([...])` ya leído (una sola consulta para toda la lista)."""
    return vistos[mensaje.id]['texto'] if mensaje.id in vistos else mensaje.texto
