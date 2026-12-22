"""Cómo le va a cada variante A/B de un flujo (ADR-W628): a cuántos les llegó y cuántos contestaron en 24 h.

Cuenta desde que corre la variante más vieja del paso, para comparar a la A con las demás en el mismo tiempo. Una
persona cuenta una vez por recorrido (el primer envío del paso en esa ejecución); contestó si escribió o tocó algo
dentro de las 24 h siguientes.
"""
from datetime import datetime, timedelta

from app.automatizaciones.modelos import AutEjecucion, AutFlujoVersion, IgMensaje
from app.automatizaciones.nucleo import ab
from app.automatizaciones.nucleo import grafo as g

VENTANA = timedelta(hours=24)


def _desde(variantes):
    fechas = [v.get('desde') for v in variantes if v.get('desde')]
    return datetime.fromisoformat(min(fechas).rstrip('Z')) if fechas else None


def _del_paso(flujo_id, nodo_id, desde):
    envios = (IgMensaje.query.join(AutEjecucion, AutEjecucion.id == IgMensaje.ejecucion_id)
              .join(AutFlujoVersion, AutFlujoVersion.id == AutEjecucion.version_id)
              .filter(AutFlujoVersion.flujo_id == flujo_id, IgMensaje.nodo_id == nodo_id,
                      IgMensaje.direccion == IgMensaje.SALIENTE, IgMensaje.enviado_en >= desde)
              .order_by(IgMensaje.enviado_en).all())
    primeros = {}
    for m in envios:
        primeros.setdefault(m.ejecucion_id, m)
    if not primeros:
        return {}
    contactos = {m.contacto_id for m in primeros.values()}
    entrantes = {}
    for contacto_id, momento in (IgMensaje.query.with_entities(IgMensaje.contacto_id, IgMensaje.enviado_en)
                                 .filter(IgMensaje.contacto_id.in_(contactos), IgMensaje.direccion == IgMensaje.ENTRANTE,
                                         IgMensaje.enviado_en >= desde).all()):
        entrantes.setdefault(contacto_id, []).append(momento)
    salida = {}
    for m in primeros.values():
        cual = (m.contenido or {}).get('variante') or 'a'
        fila = salida.setdefault(cual, {'enviados': 0, 'contestaron': 0})
        fila['enviados'] += 1
        fila['contestaron'] += any(m.enviado_en < t <= m.enviado_en + VENTANA for t in entrantes.get(m.contacto_id, []))
    return salida


def del_flujo(flujo):
    """{nodo_id: {desde, variantes: {a|b|c: {enviados, contestaron}}}} de los mensajes con variantes publicadas."""
    version = flujo.version_publicada
    if version is None:
        return {}
    salida = {}
    for nodo in g.nodos_por_id(version.grafo).values():
        variantes = ab.de(nodo)
        desde = _desde(variantes)
        if desde is None:
            continue
        salida[nodo['id']] = {'desde': desde.isoformat() + 'Z', 'variantes': _del_paso(flujo.id, nodo['id'], desde)}
    return salida
