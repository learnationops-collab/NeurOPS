"""Leadership rápido desde el servidor: crear las tareas de una reunión, seguirlas, completarlas y descartarlas.

Cada llamada va con un pase firmado a nombre de quien hace la acción (el mismo de app/api/leadership_rapido.py):
- crear: a nombre de quien la pidió en la reunión (`pide`) y `para` quien la hace, que la recibe como pedido; si
  no se sabe quién la pidió o es la misma persona, a nombre de quien la hace (le queda por definir en su Inbox).
- seguir y opciones: a nombre de alguien del equipo (lo ven todos, como el chat).
- aceptar: apenas se crea, a nombre de quien la hace (ADR-W533: la tarea queda asignada sola).
- completar, reabrir, descartar, ajustar (fecha, `para`) y eliminar: a nombre de quien toca el botón (ADR-W534: la tarea
  se gestiona desde la tarjeta como en Leadership).
Errores: LeadershipError con el mensaje de Leadership.
"""
import logging
import os

import requests

from app.api.leadership import LEADERSHIP_URL_POR_DEFECTO
from app.api.leadership_rapido import pase

logger = logging.getLogger(__name__)

TIMEOUT = 20


class LeadershipError(Exception):
    pass


def configurado():
    return bool(os.environ.get('LEADERSHIP_HANDOFF_SECRET'))


def _pedir(email, metodo, ruta, json=None, params=None):
    secreto = os.environ.get('LEADERSHIP_HANDOFF_SECRET')
    if not secreto:
        raise LeadershipError('Leadership no está configurado.')
    if not email:
        raise LeadershipError('Falta a nombre de quién va.')
    base = os.environ.get('LEADERSHIP_URL', LEADERSHIP_URL_POR_DEFECTO).rstrip('/')
    try:
        r = requests.request(metodo, f'{base}/api/v1/rapido{ruta}', json=json, params=params, timeout=TIMEOUT,
                             headers={'Authorization': f'Pase {pase(email, secreto)}', 'Accept': 'application/json'})
    except requests.RequestException as e:
        raise LeadershipError(f'Leadership no responde: {e}') from e
    try:
        datos = r.json()
    except ValueError as e:
        raise LeadershipError(f'Leadership respondió {r.status_code}') from e
    if r.status_code >= 400:
        raise LeadershipError(datos.get('mensaje') or datos.get('error') or f'Error {r.status_code}')
    return datos


def opciones(email):
    return _pedir(email, 'GET', '/opciones')


def crear(tarea, reunion):
    """Crea la tarea y devuelve el id de la captura. `reunion` = {doc, titulo, fecha, url?}."""
    hace, pide = tarea.get('hace'), tarea.get('pide')
    a_otro = bool(pide and hace and pide != hace)
    cuerpo = {
        'titulo': tarea['titulo'][:255],
        'descripcion': '\n'.join(filter(None, [
            f"Se dijo en el minuto {tarea['minuto']}: {tarea.get('cita') or ''}".strip() if tarea.get('minuto') else tarea.get('cita'),
        ])) or None,
        'fecha': tarea.get('fecha'),
        'reunion': {k: v for k, v in reunion.items() if v},
    }
    if a_otro:
        listo = tarea.get('listo') or tarea['titulo']
        if len(listo.strip()) < 10:  # Leadership pide al menos 10 letras en «Lista cuando»
            listo = f'Cuando quede hecho: {listo}'
        cuerpo.update(para=hace, listo=listo[:1000],
                      importancia=tarea.get('importancia') or 'suma')
    elif tarea.get('listo'):
        cuerpo['listo'] = tarea['listo'][:1000]
    datos = _pedir(pide if a_otro else hace, 'POST', '/crear', json={k: v for k, v in cuerpo.items() if v})
    return datos.get('captura')


def seguimiento(email, capturas):
    """{captura: elemento} de Leadership (estado, hace, fecha, tipo, id, abrir, puede)."""
    if not capturas:
        return {}
    datos = _pedir(email, 'GET', '/seguimiento', params={'capturas': ','.join(str(c) for c in capturas)})
    return {int(k): v for k, v in (datos.get('capturas') or {}).items()}


def completar(email, elemento):
    """`elemento` es el del seguimiento: completa la captura, la tarea o el paso del project que le toca."""
    tipo, id_ = elemento.get('tipo'), elemento.get('id')
    if tipo not in ('inbox', 'task', 'project') or not id_:
        raise LeadershipError('Esto se completa desde Leadership.')
    return _pedir(email, 'POST', f'/{tipo}/{id_}/completar', json={})


def descartar(email, captura, motivo=None):
    return _pedir(email, 'POST', f'/inbox/{captura}/descartar', json={'motivo': motivo} if motivo else {})


def ajustar(email, tipo, id_, cambios):
    """Una captura (inbox), tarea o project de quien manda: `fecha`, `titulo`, `para` (pasarla a otro)."""
    return _pedir(email, 'PATCH', f'/{tipo}/{id_}', json=cambios)


def reabrir(email, tarea_id):
    return _pedir(email, 'POST', f'/task/{tarea_id}/reabrir', json={})


def eliminar(email, tipo, id_):
    """Una tarea o un project ya definido (Leadership ADR-056); se borra como en la web."""
    return _pedir(email, 'POST', f'/{tipo}/{id_}/eliminar', json={})


def aceptar(email, captura):
    """El pedido lo toma quien lo recibió (Leadership ADR-054): {donde: momentum, elemento} o {donde: inbox, falta}."""
    return _pedir(email, 'POST', f'/inbox/{captura}/aceptar', json={})
