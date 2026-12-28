"""Learnito en el chat del equipo (Academia): la tarjeta viva de una reunión o un Loom, y avisos de texto.

`POST /api/v1/chat/aviso` de la Academia con `learnito` = {nota, origen, titulo} (ADR de la Academia, par del
ADR-W518): la Academia guarda solo eso y pide el estado a Work cada vez que la dibuja (tarjeta.py). `menciones`
avisa a cada etiquetado; `responde_a` la deja como respuesta al mensaje del Loom. `audiencia` (correos): el
mensaje lo ven solo ellos. En Reuniones va de a una persona (ADR-W695): la tarjeta y los recordatorios de cada uno son
privados.
"""
import logging
import os

from app.services.reuniones_learnito import config

logger = logging.getLogger(__name__)

SIN_CUENTA = 0  # la Academia no lo acepta (422: esa persona no tiene cuenta en el chat): no se reintenta


def disponible():
    return bool(os.environ.get('ACADEMY_API_TOKEN'))


def _post(cuerpo):
    from app.services.learnation_service import LearnationService

    datos = LearnationService._request('POST', '/chat/aviso', json=cuerpo, timeout=15)
    return (datos or {}).get('id')


def _destino(canal, responde_a):
    """(canal, responde_a): el canal tal cual (la Academia acepta cualquier canal del equipo menos Archivo, ADR-366 de
    la Academia: la respuesta a un Loom va donde se pegó); sin canal, Equipo y sin citar."""
    canal = (canal or '').strip()
    if canal and not canal.startswith('archivo'):
        return canal[:60], responde_a
    return config.CANAL_POR_DEFECTO, None


def publicar_tarjeta(nota, canal, menciones, responde_a=None, audiencia=None):
    """El id del mensaje de la tarjeta, SIN_CUENTA si la Academia la rechaza o None si no llegó (se reintenta)."""
    if not disponible():
        return None
    a = nota.analysis or {}
    titulo = a.get('titulo') or nota.title
    canal, responde_a = _destino(canal, responde_a)
    cuerpo = {
        'canal': canal,
        'titulo': titulo[:120],
        'pie': 'Learnito',
        'menciones': list(dict.fromkeys(menciones))[:10],
        'learnito': {'nota': nota.id, 'origen': 'loom' if nota.loom_id else 'meet', 'titulo': titulo[:160]},
    }
    if responde_a:
        cuerpo['responde_a'] = int(responde_a)
    if audiencia:
        cuerpo['audiencia'] = list(dict.fromkeys(audiencia))[:40]
    try:
        return _post(cuerpo)
    except Exception as e:  # noqa: BLE001  (el análisis queda; la tarjeta se reintenta en la próxima vuelta)
        logger.error(f'[REUNIONES] No llegó la tarjeta de la nota {nota.id} al chat: {e}')
        return SIN_CUENTA if getattr(e, 'status_code', None) == 422 else None


def publicar_texto(canal, texto, responde_a=None, menciones=(), audiencia=None):
    if not disponible():
        return None
    canal, responde_a = _destino(canal, responde_a)
    cuerpo = {'canal': canal, 'titulo': 'Learnito',
              'texto': texto[:4000], 'pie': 'Learnito', 'menciones': list(menciones)[:10]}
    if responde_a:
        cuerpo['responde_a'] = int(responde_a)
    if audiencia:
        cuerpo['audiencia'] = list(audiencia)[:40]
    try:
        return _post(cuerpo)
    except Exception as e:  # noqa: BLE001
        logger.error(f'[REUNIONES] No llegó el aviso de Learnito al chat: {e}')
        return None
