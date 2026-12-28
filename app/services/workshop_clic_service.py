"""De qué anuncio vino la agenda del taller (ADR-W683).

El clic al grupo de WhatsApp en una landing ya le avisa a Work (`track-visit`). En esa respuesta el servidor deja una
cookie firmada con el anuncio, el conjunto, la campaña, la página y la clase que mostraban las landings; si la persona
después reserva desde ese mismo navegador, la agenda la guarda en `agenda_payload['clic']`. No lleva datos de la
persona. No la tiene quien reserva desde otro teléfono u otro navegador (p. ej. el de adentro de Instagram).
"""
import logging
from datetime import datetime

from flask import current_app
from itsdangerous import BadSignature, URLSafeTimedSerializer

logger = logging.getLogger(__name__)

COOKIE = 'ln_clic'
RUTA = '/api'
DURA = 30 * 24 * 3600
SAL = 'workshop-clic'
CAMPOS = {'anuncio': 'utm_content', 'conjunto': 'utm_term', 'campana': 'utm_campaign', 'fuente': 'utm_source'}


def _firma():
    return URLSafeTimedSerializer(current_app.config['SECRET_KEY'], salt=SAL)


def leer(valor):
    """El clic guardado en la cookie, o None si no hay, venció o no la firmó Work."""
    if not valor:
        return None
    try:
        datos = _firma().loads(valor, max_age=DURA)
    except BadSignature:
        return None
    return datos if isinstance(datos, dict) else None


def marcar(respuesta, datos, pagina, cookie_actual=None):
    """Deja el clic en la respuesta. Uno sin anuncio no pisa a uno que lo tenía. Nunca frena el registro del clic."""
    from app.services import workshop_dari_service

    try:
        clic = {k: str(datos.get(utm) or '').strip()[:100] for k, utm in CAMPOS.items()}
        clic = {k: v for k, v in clic.items() if v}
        if not clic.get('anuncio') and (leer(cookie_actual) or {}).get('anuncio'):
            return
        ahora = datetime.utcnow()
        taller = workshop_dari_service.landings_taller(ahora)
        clic.update({'en': ahora.isoformat(timespec='seconds') + 'Z', 'pagina': str(pagina or '')[:120]})
        if taller:
            clic['taller_id'] = taller.id
        respuesta.set_cookie(COOKIE, _firma().dumps(clic), max_age=DURA, path=RUTA, secure=True, httponly=True,
                             samesite='Lax')
    except Exception as e:  # noqa: BLE001  (el clic ya quedó contado: la marca es un extra)
        logger.error(f'[workshop_clic] no se pudo marcar el clic: {e}')


def poner_en_filas(filas_y_payloads):
    """A cada fila le suma `anuncio`, `conjunto_anuncio` y `clic_taller` (el día de la clase que mostraba la landing)."""
    from app.models import MetaAnuncio, WorkshopEvent
    from app.services.utm_etiquetas import codigos_de_workshop, resolver

    pares = [(f, (p or {}).get('clic') or {}) for f, p in filas_y_payloads]
    con_clic = [c for _, c in pares if c]
    codigos = codigos_de_workshop() if any(c.get('anuncio') for c in con_clic) else {}
    ids = {id(c): resolver(c.get('campana'), c.get('anuncio'), codigos)[1] for c in con_clic}
    anuncios = {a.meta_ad_id: a for a in MetaAnuncio.query.filter(
        MetaAnuncio.meta_ad_id.in_({i for i in ids.values() if i}))} if any(ids.values()) else {}
    clases = {c['taller_id'] for c in con_clic if c.get('taller_id')}
    fechas = dict(WorkshopEvent.query.with_entities(WorkshopEvent.id, WorkshopEvent.date)
                  .filter(WorkshopEvent.id.in_(clases))) if clases else {}
    for fila, clic in pares:
        ad = ids.get(id(clic)) if clic else None
        meta = anuncios.get(ad)
        fecha = fechas.get(clic.get('taller_id'))
        fila['anuncio'] = (meta.nombre if meta else None) or ad
        fila['conjunto_anuncio'] = meta.conjunto if meta else None
        fila['clic_taller'] = fecha.isoformat() if fecha else None
