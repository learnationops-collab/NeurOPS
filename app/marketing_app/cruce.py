"""El cruce de Marketing › Producción con el resto de Work (ADR del 21/12/2026).

- Keywords: se definen en Producción, pero se guardan donde ya las lee el bot del Inbox (`AutCampana` /
  `AutCampanaPalabra`). Una keyword nueva se suma a una campaña de marketing vigente con un flujo que corre: así
  quien la escriba recibe respuesta desde ese momento (una campaña vigente con palabras exige flujo).
- Al publicar: el anuncio de Meta queda con su keyword y su embudo puestos (`MetaAnuncio`, mapeo `produccion`, que
  la sincronización no pisa) y la campaña de Meta enganchada a la de marketing de esa keyword (`AutCampanaMeta`).
- Anuncios hechos por fuera: los de Meta que no tienen contraparte en Producción, para sugerir crearla.
"""
import logging
from datetime import datetime, timedelta

from app import db
from app.automatizaciones import campanas as srv
from app.automatizaciones.modelos import AutCampana, AutCampanaMeta, AutCampanaPalabra
from app.models import MarketingAppDoc
from app.models.marketing import MetaAnuncio, clave_de_palabra

logger = logging.getLogger(__name__)

MAPEO = 'produccion'
EMBUDOS = {'setting', 'workshop', 'vsl', 'otro', 'contratacion'}


def _vigentes():
    ahora = datetime.utcnow()
    return [c for c in AutCampana.query.order_by(AutCampana.nombre).all() if srv.vigente(c, ahora)]


def palabras():
    """Las keywords vigentes con su campaña y su flujo, y las campañas a las que se puede sumar una nueva."""
    out, destinos = [], []
    for c in _vigentes():
        corre = bool(c.flujo and srv.corre(c.flujo))
        for p in c.palabras:
            out.append({'clave': p.clave, 'texto': p.texto, 'campana_id': c.id, 'campana': c.nombre,
                        'flujo': c.flujo.nombre if c.flujo else None, 'corre': corre, 'embudo': c.embudo,
                        'historias': bool(c.solo_historias)})
        if corre:
            destinos.append({'id': c.id, 'nombre': c.nombre, 'flujo': c.flujo.nombre, 'embudo': c.embudo,
                             'historias': bool(c.solo_historias)})
    return {'palabras': sorted(out, key=lambda x: x['clave']), 'campanas': destinos}


def sumar_palabra(texto, campana_id, por):
    """Suma la keyword a la campaña (con sus reglas: sin choques con otra vigente, flujo que corre)."""
    clave = clave_de_palabra(texto)
    if not clave:
        raise srv.ErrorDeCampana(f'«{texto}» no es una palabra clave válida')
    campana = db.session.get(AutCampana, campana_id) if isinstance(campana_id, int) else None
    if campana is None:
        raise srv.ErrorDeCampana('Elegí la campaña del Inbox que va a responder esa palabra')
    if any(p.clave == clave for p in campana.palabras):
        return {'clave': clave, 'campana_id': campana.id}
    srv.guardar(campana, {'palabras': [p.texto for p in campana.palabras] + [texto.strip()]},
                por=por, motivo='Keyword nueva desde Marketing › Producción')
    db.session.commit()
    return {'clave': clave, 'campana_id': campana.id}


def registrar_publicados(anuncios, meta_campana_id, por=None):
    """`anuncios`: [{meta_ad_id, nombre, clave, embudo}] recién creados en Meta. Los deja con keyword y embudo sin
    adivinar, y engancha la campaña de Meta a la campaña de marketing de cada keyword."""
    claves = set()
    for a in anuncios:
        mid = str(a.get('meta_ad_id') or '').strip()
        if not mid:
            continue
        fila = MetaAnuncio.query.filter_by(meta_ad_id=mid).first()
        if fila is None:
            fila = MetaAnuncio(meta_ad_id=mid, nombre=(a.get('nombre') or '')[:255], campana_id=meta_campana_id or None)
            db.session.add(fila)
        clave = clave_de_palabra(a.get('clave') or '')
        if clave:
            fila.clave, fila.mapeo = clave, MAPEO
            claves.add(clave)
        if a.get('embudo') in EMBUDOS:
            fila.embudo, fila.embudo_mapeo = a['embudo'], MAPEO
    if meta_campana_id and claves:
        ahora = datetime.utcnow()
        for c in (AutCampana.query.join(AutCampanaPalabra).filter(AutCampanaPalabra.clave.in_(claves)).all()):
            if srv.vigente(c, ahora) and not any(m.meta_campana_id == str(meta_campana_id) for m in c.campanas_meta):
                c.campanas_meta.append(AutCampanaMeta(meta_campana_id=str(meta_campana_id)[:40]))
    db.session.commit()
    return {'ok': True, 'claves': sorted(claves)}


def externos(dias=60):
    """Anuncios de Meta sin contraparte en Producción (ningún anuncio de LM tiene su id), vistos en los últimos días."""
    conocidos = set()
    for d in MarketingAppDoc.query.filter_by(collection='ads').all():
        mid = (d.data or {}).get('metaId')
        if mid and not (d.data or {}).get('borrado'):
            conocidos.add(str(mid))
    desde = datetime.utcnow() - timedelta(days=dias)
    filas = (MetaAnuncio.query.filter(MetaAnuncio.actualizado_at >= desde)
             .filter(db.or_(MetaAnuncio.embudo.is_(None), MetaAnuncio.embudo != 'contratacion'))
             .order_by(MetaAnuncio.actualizado_at.desc()).all())
    filas.sort(key=lambda f: f.estado != 'ACTIVE')  # los que están corriendo, primero
    return [{'meta_ad_id': f.meta_ad_id, 'nombre': f.nombre, 'campana': f.campana, 'conjunto': f.conjunto,
             'campana_id': f.campana_id, 'estado': f.estado, 'clave': f.clave, 'embudo': f.embudo,
             'miniatura': f.miniatura, 'texto': (f.texto or '')[:300]}
            for f in filas if f.meta_ad_id not in conocidos]
