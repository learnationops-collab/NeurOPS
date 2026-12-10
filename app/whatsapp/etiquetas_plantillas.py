"""Etiquetas de las plantillas de WhatsApp (ADR-W475): para qué es cada una («Workshop», «Setting»…), así al
elegir la plantilla de un paso aparecen primero las de ese uso.

  · Viven en la tabla genérica `tags` (`target_type='wa_plantilla'`, `target_id` = nombre de la plantilla): sin
    migración. Meta no guarda etiquetas, son solo de Work.
  · La primera vez que se ve una plantilla se le pone «Workshop» si ya la usa un paso de algún taller (o el flujo
    estándar) o si su nombre lo dice. De ahí en más manda lo que corrija el equipo: `wa_plantilla_vista` anota
    cuáles ya se vieron, para no volver a etiquetar una a la que se le sacó la etiqueta.
"""
import re

from app import db
from app.models.tag import Tag
from app.models.whatsapp_taller import WaPasoTaller

TIPO = 'wa_plantilla'
VISTA = 'wa_plantilla_vista'
WORKSHOP = 'Workshop'
LARGO_NOMBRE = 64   # tags.target_id
LARGO_ETIQUETA = 60
MAX_POR_PLANTILLA = 8
_DICE_WORKSHOP = re.compile(r'(^|_)(ws|workshop|taller|clase)(_|\d|$)')


def _sembrar(nombres):
    """Etiqueta las plantillas que nunca se vieron. Devuelve si escribió algo."""
    nombres = [n for n in nombres if n and len(n) <= LARGO_NOMBRE]
    if not nombres:
        return False
    vistas = {t for (t,) in db.session.query(Tag.target_id).filter(Tag.target_type == VISTA, Tag.target_id.in_(nombres))}
    nuevas = [n for n in nombres if n not in vistas]
    if not nuevas:
        return False
    usadas = {p for (p,) in db.session.query(WaPasoTaller.plantilla).filter(WaPasoTaller.plantilla.in_(nuevas)).distinct()}
    for nombre in nuevas:
        db.session.add(Tag(name='1', target_type=VISTA, target_id=nombre))
        if nombre in usadas or _DICE_WORKSHOP.search(nombre):
            db.session.add(Tag(name=WORKSHOP, target_type=TIPO, target_id=nombre))
    return True


def de(nombres):
    """({plantilla: [etiquetas]}, catálogo): las de esas plantillas y todas las que ya se usaron («Workshop» siempre)."""
    if _sembrar(set(nombres)):
        db.session.commit()
    filas = db.session.query(Tag.target_id, Tag.name).filter(Tag.target_type == TIPO).order_by(Tag.name).all()
    por_plantilla = {}
    for plantilla, etiqueta in filas:
        por_plantilla.setdefault(plantilla, []).append(etiqueta)
    catalogo = sorted({WORKSHOP, *(e for _, e in filas)}, key=str.lower)
    return por_plantilla, catalogo


def guardar(nombre, etiquetas, usuario_id):
    """Deja a esa plantilla con exactamente esas etiquetas. Devuelve la lista guardada."""
    if not nombre or len(nombre) > LARGO_NOMBRE:
        raise ValueError('Ese nombre de plantilla es demasiado largo para etiquetarla')
    if not isinstance(etiquetas, list):
        raise ValueError('Las etiquetas van como lista de textos')
    limpias = []
    for e in etiquetas:
        e = (e if isinstance(e, str) else '').strip()[:LARGO_ETIQUETA]
        if e and e.lower() not in {x.lower() for x in limpias}:
            limpias.append(e)
    if len(limpias) > MAX_POR_PLANTILLA:
        raise ValueError(f'Van hasta {MAX_POR_PLANTILLA} etiquetas por plantilla')
    Tag.query.filter_by(target_type=TIPO, target_id=nombre).delete(synchronize_session=False)
    for e in limpias:
        db.session.add(Tag(name=e, target_type=TIPO, target_id=nombre, created_by=usuario_id))
    if not Tag.query.filter_by(target_type=VISTA, target_id=nombre).first():
        db.session.add(Tag(name='1', target_type=VISTA, target_id=nombre))
    db.session.commit()
    return limpias


def borrar(nombre):
    """Al borrar la plantilla en Meta: se van sus etiquetas (sin commit, lo hace quien borra)."""
    Tag.query.filter(Tag.target_type.in_((TIPO, VISTA)), Tag.target_id == nombre).delete(synchronize_session=False)
