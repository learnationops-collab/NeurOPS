"""Lo ocupado en el Google Calendar de cada closer, sin que el lead espere (ADR-W671).

Leer un calendario tarda más de un segundo y son varios closers: de a uno, el lead miraba «Buscando horarios…»
unos 9 segundos. Acá se leen a la vez, lo leído sirve CACHE_GOOGLE_S y, hasta VIEJO_S después, se usa igual
mientras se vuelve a leer por atrás. Un dato viejo no pisa nada: al reservar, Google se lee de nuevo para el
closer elegido (servicio._franjas_frescas). `calentar` lo deja leído desde que el lead abre el link."""

import logging
import threading
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as Demora

from flask import current_app

from app import db

log = logging.getLogger(__name__)

HORA_MS, DIA_MS = 3600000, 86400000
VIEJO_S = 900
# Si Google no contesta en esto, se sigue sin ese closer leído («no se sabe», igual que cuando falla).
ESPERA_S = 12
# Cada hilo usa una conexión a la base: 4 más los hilos de gunicorn entran en el pool (config.py).
HILOS = 4

_hilos = None
_candado = threading.Lock()
_en_curso = {}  # {user_id: Future}: dos leads a la vez esperan la misma lectura


def ventana(desde, hasta):
    """El rango que se le pide a Google: a la hora y al día en punto. Con el rango exacto («60 días desde
    ahora») cada pedido terminaba unos segundos más tarde que lo guardado y la caché nunca servía."""
    return desde - desde % HORA_MS, hasta + DIA_MS - hasta % DIA_MS


def guardado(user_id, desde, hasta, viejo_s=0):
    """La entrada (vence, desde, hasta, franjas) que cubre ese rango, o None. viejo_s: vale vencida hasta eso."""
    from app.agendas_v2 import servicio

    x = servicio._google_cache.get(user_id)
    return x if x and x[0] + viejo_s > time.monotonic() and x[1] <= desde and x[2] >= hasta else None


def _pool():
    global _hilos
    if _hilos is None:
        _hilos = ThreadPoolExecutor(max_workers=HILOS, thread_name_prefix='agendas-google')
    return _hilos


def _tarea(app, user_id, desde, hasta):
    from app.agendas_v2 import servicio

    try:
        with app.app_context():
            try:
                return servicio._franjas_google(user_id, desde, hasta)
            except Exception:  # noqa: BLE001  (sin leer: «no se sabe», nunca frena al lead)
                log.warning('No se pudo leer el Google Calendar del usuario #%s', user_id, exc_info=True)
                return None
            finally:
                db.session.remove()
    finally:
        with _candado:
            _en_curso.pop(user_id, None)


def _pedir(app, user_id, desde, hasta):
    with _candado:
        futuro = _en_curso.get(user_id)
        if futuro is None:
            futuro = _en_curso[user_id] = _pool().submit(_tarea, app, user_id, desde, hasta)
        return futuro


def leer(user_ids, desde, hasta):
    """{user_id: [(inicio, fin)] o None}. Espera solo a los que no tienen nada guardado."""
    from app.agendas_v2 import servicio

    if current_app.testing:
        return {u: servicio._franjas_google(u, desde, hasta) for u in user_ids}
    app = current_app._get_current_object()
    out, faltan = {}, {}
    for u in user_ids:
        x = guardado(u, desde, hasta, VIEJO_S)
        if x:
            out[u] = x[3]
        if not x or x[0] <= time.monotonic():
            futuro = _pedir(app, u, desde, hasta)
            if not x:
                faltan[u] = futuro
    limite = time.monotonic() + ESPERA_S
    for u, futuro in faltan.items():
        try:
            out[u] = futuro.result(timeout=max(0, limite - time.monotonic()))
        except Demora:
            log.warning('Google Calendar del usuario #%s: sin respuesta en %s s', u, ESPERA_S)
            out[u] = None
    return out


def calentar(d):
    """Deja leyendo, por atrás, los calendarios que va a necesitar el lead que acaba de abrir el link."""
    if current_app.testing:
        return
    from app.agendas_v2 import servicio

    try:
        ahora = servicio.ahora_ms()
        desde, hasta = ahora - HORA_MS, ahora + servicio.VENTANA_GOOGLE_DIAS * DIA_MS
        app = current_app._get_current_object()
        for u in set(servicio.solo_elegibles(d)[1].values()):
            if not guardado(u, desde, hasta):
                _pedir(app, u, desde, hasta)
    except Exception:  # noqa: BLE001  (es un adelanto: si falla, se lee al llegar al calendario)
        db.session.rollback()
        log.warning('No se pudieron adelantar los calendarios', exc_info=True)
