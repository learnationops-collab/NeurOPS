"""El flujo de un broadcast (ADR-W522): cuando la persona contesta, arranca solo, una vez por broadcast.

  · La plantilla hace de primer mensaje: si tocó un botón de la plantilla que también está (mismo texto) en el
    primer mensaje del flujo, sigue desde ese botón; si no (escribió, o tocó otro), el flujo arranca desde el inicio.
  · Si ya arrancó con este broadcast, lo que escriba después lo maneja el motor como siempre (o queda para el
    setter): no se reinicia.
"""
import logging

from app.automatizaciones.nucleo import grafo as g
from app.whatsapp.broadcasts import de_lote

logger = logging.getLogger(__name__)


def _boton_tocado(mensaje):
    if mensaje.get('type') == 'button':
        return (mensaje.get('button') or {}).get('text') or ''
    return ''


def arrancar(motor, contacto, mensaje):
    """'broadcast_flujo' si arrancó el flujo del broadcast del contacto; None si no le toca."""
    variables = contacto.variables or {}
    lote = variables.get('broadcast')
    broadcast = de_lote(lote)
    flujo = broadcast.flujo if broadcast else None
    if flujo is None or flujo.version_publicada is None or variables.get('broadcast_flujo') == lote:
        return None
    contacto.variables = {**variables, 'broadcast_flujo': lote}
    version = flujo.version_publicada
    grafo = version.grafo or {}
    tocado = g.normalizar_texto(_boton_tocado(mensaje))
    nodo = None
    if tocado:
        inicio = g.nodos_por_id(grafo).get(grafo.get('inicio')) or {}
        boton = next((b for b in inicio.get('botones') or [] if g.normalizar_texto(b.get('titulo') or '') == tocado), None)
        nodo = g.destino(grafo, inicio.get('id'), boton.get('id')) if boton else None
    motor._iniciar(contacto, version, nodo=nodo)
    return 'broadcast_flujo'
