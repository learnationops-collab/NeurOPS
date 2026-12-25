"""Inactividad: el interruptor para los días sin setters (domingos, fiestas), ADR-W648.

Cada flujo puede tener un gemelo (`AutFlujo.inactividad_de_id`) con los mismos pasos y otros mensajes: en vez
de ofrecer una charla que nadie va a seguir, invitan a la clase en vivo y mandan el link del grupo de WhatsApp.

  · Prendida: los gemelos están activos y lo que entra por una campaña va al gemelo de su flujo. Las campañas,
    sus palabras y su reparto no se tocan.
  · Apagada: los gemelos están pausados y todo vuelve al flujo de siempre.

Vale para lo que entra desde el cambio: quien ya estaba en un recorrido lo termina con los mensajes con los que
empezó. Un flujo sin gemelo publicado sigue con sus mensajes de siempre también con la inactividad prendida.
"""
from app import db
from app.automatizaciones.modelos import AutCampana, AutFlujo, ahora


class SinGemelos(ValueError):  # noqa: N818
    pass


def _gemelos():
    return (AutFlujo.query.filter(AutFlujo.inactividad_de_id.isnot(None), AutFlujo.version_publicada_id.isnot(None))
            .order_by(AutFlujo.id).all())


def flujo_de(flujo, momento):
    """El flujo que atiende un mensaje de ese momento: el gemelo si la inactividad ya estaba prendida, o el mismo."""
    gemelo = (AutFlujo.query.filter(AutFlujo.inactividad_de_id == flujo.id, AutFlujo.estado == AutFlujo.ACTIVO,
                                    AutFlujo.version_publicada_id.isnot(None)).first())
    if gemelo is None or (gemelo.activo_desde and momento < gemelo.activo_desde):
        return flujo
    return gemelo


def estado(momento=None):
    """{activa, desde, disponible, sin_mensajes}. `sin_mensajes`: campañas vigentes cuyo flujo no tiene gemelo."""
    from app.automatizaciones import campanas
    momento = momento or ahora()
    gemelos = _gemelos()
    activos = [f for f in gemelos if f.estado == AutFlujo.ACTIVO]
    cubiertos = {f.inactividad_de_id for f in (activos or gemelos)}
    desde = min((f.activo_desde for f in activos if f.activo_desde), default=None)
    vigentes = [c for c in AutCampana.query.order_by(AutCampana.id).all()
                if campanas.vigente(c, momento) and campanas.corre(c.flujo)]
    return {'activa': bool(activos), 'desde': desde.isoformat() + 'Z' if desde else None, 'disponible': bool(gemelos),
            'sin_mensajes': [c.nombre for c in vigentes if c.flujo_id not in cubiertos]}


def cambiar(activa, momento=None):
    """Prende o apaga todos los gemelos juntos. No hace commit."""
    momento = momento or ahora()
    gemelos = _gemelos()
    if activa and not gemelos:
        raise SinGemelos('Ningún flujo tiene mensajes de inactividad publicados')
    for f in gemelos:
        if activa and f.estado != AutFlujo.ACTIVO:
            f.activo_desde = momento
        f.estado = AutFlujo.ACTIVO if activa else AutFlujo.PAUSADO
    db.session.flush()
