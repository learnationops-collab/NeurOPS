"""Los del broadcast de un taller (ADR-W369) o de la herramienta (ADR-W522) en el Inbox: desde que sale, la plantilla está en el chat de cada uno.

  · La bandeja de siempre no muestra a los que nunca escribieron y solo recibieron un broadcast de taller: serían
    cientos de filas por taller. Aparecen al elegir ese broadcast (`?broadcast=<etiqueta>`).
  · `contesto`: escribió después del primer mensaje de ese broadcast (`variables.broadcast_en`). Sin esa marca
    (los que se marcaron al responder, antes de este cambio) cuenta como que contestó.
  · `estado`: lo último que dijo Meta del mensaje (enviado, entregado, leído, respondió).
"""
from datetime import datetime, timedelta

from app import db
from app.automatizaciones.modelos import IgContacto
from app.models.tag import TARGET_IG_CONTACT, Tag
from app.models.whatsapp import WaEnvio
from app.models.whatsapp_broadcast import WaBroadcast
from app.models.whatsapp_taller import WaPasoTaller, WaPlanTaller

DIAS_RECIENTES = 30


def de_la_etiqueta(consulta, etiqueta):
    """Solo los contactos con la etiqueta de ese broadcast (la audiencia del taller)."""
    ids = db.session.query(Tag.target_id).filter(Tag.target_type == TARGET_IG_CONTACT, Tag.name == etiqueta)
    return consulta.filter(IgContacto.id.in_([int(i) for (i,) in ids if str(i).isdigit()]))


def sin_los_mudos(consulta):
    """Sin los que nunca escribieron y solo recibieron un broadcast de taller o de la herramienta (ADR-W522)."""
    de_taller = db.session.query(WaEnvio.contacto_id).filter(
        db.or_(WaEnvio.paso_id.isnot(None), WaEnvio.lote.in_(db.session.query(WaBroadcast.lote))),
        WaEnvio.contacto_id.isnot(None))
    return consulta.filter(db.or_(IgContacto.ultimo_entrante_en.isnot(None), ~IgContacto.id.in_(de_taller)))


def contesto(contacto):
    """None si no vino de un broadcast; si no, si escribió desde el primer mensaje de ese broadcast."""
    variables = contacto.variables or {}
    if not variables.get('broadcast'):
        return None
    desde = variables.get('broadcast_en')
    if not desde:
        return True
    try:
        return bool(contacto.ultimo_entrante_en and contacto.ultimo_entrante_en >= datetime.fromisoformat(desde))
    except ValueError:
        return True


def estados(contactos):
    """{contacto_id: estado} del envío del último broadcast de cada uno."""
    lotes = {c.id: (c.variables or {}).get('broadcast') for c in contactos}
    lotes = {k: v for k, v in lotes.items() if v}
    if not lotes:
        return {}
    filas = (db.session.query(WaEnvio.contacto_id, WaEnvio.lote, WaEnvio.estado)
             .filter(WaEnvio.contacto_id.in_(list(lotes)), WaEnvio.lote.in_(set(lotes.values()))).all())
    return {cid: estado for cid, lote, estado in filas if lotes.get(cid) == lote}


def recientes(ahora=None):
    """[{nombre, enviado_en}] de los broadcasts de taller con algo enviado en los últimos 30 días, el último primero:
    el selector los muestra aunque nadie haya contestado todavía."""
    desde = (ahora or datetime.utcnow()) - timedelta(days=DIAS_RECIENTES)
    filas = (db.session.query(WaPlanTaller.etiqueta, db.func.min(WaPasoTaller.lanzado_en))
             .join(WaPasoTaller, WaPasoTaller.plan_id == WaPlanTaller.id)
             .filter(WaPasoTaller.lanzado_en >= desde, WaPlanTaller.etiqueta.isnot(None))
             .group_by(WaPlanTaller.etiqueta).order_by(db.func.min(WaPasoTaller.lanzado_en).desc()).all())
    # Los de la herramienta (ADR-W522): desde que se mandaron, aunque todavía estén saliendo.
    filas += (db.session.query(WaBroadcast.nombre, WaBroadcast.mandado_en)
              .filter(WaBroadcast.mandado_en >= desde).all())
    filas.sort(key=lambda f: f[1] or datetime.min, reverse=True)
    return [{'nombre': nombre, 'enviado_en': en.isoformat() + 'Z' if en else None} for nombre, en in filas]
