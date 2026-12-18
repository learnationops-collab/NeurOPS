"""Captura de las stories de Instagram con sus métricas (modelo `InstagramStory`).

Instagram lista una story y da sus métricas solo mientras está publicada (~24 h). El reloj del motor llama a
`capturar_si_toca` en cada vuelta; lee como mucho cada `CADA`, así la última lectura queda a menos de media hora del
final. Usa el token del Inbox (`token_ig`): con `instagram_business_basic` alcanza para las stories y sus insights.
"""
import logging
from datetime import datetime, timedelta

import requests

from app import db
from app.models import InstagramStory

logger = logging.getLogger(__name__)

API = 'https://graph.instagram.com/v24.0'
CADA = timedelta(minutes=30)
METRICAS = 'views,reach,replies,shares,total_interactions'
NAVEGACION = {'tap_forward', 'tap_back', 'tap_exit', 'swipe_forward'}
MAX_IMAGEN = 2 * 1024 * 1024
_ultima = {'at': None}


def _get(ruta, token, **params):
    r = requests.get(f'{API}/{ruta}', params={**params, 'access_token': token}, timeout=20)
    datos = r.json() if r.content else {}
    if r.status_code != 200:
        raise RuntimeError(f'{ruta}: {datos.get("error", {}).get("message") or r.status_code}')
    return datos


def _metricas(token, ig_id):
    """Las métricas de una story; la navegación (adelante, atrás, salir, deslizar) va aparte y puede no venir."""
    salida = {m['name']: (m.get('values') or [{}])[0].get('value') for m in _get(f'{ig_id}/insights', token, metric=METRICAS).get('data', [])}
    try:
        nav = _get(f'{ig_id}/insights', token, metric='navigation', breakdown='story_navigation_action_type')
        for m in nav.get('data', []):
            for res in (m.get('total_value') or {}).get('breakdowns', [{}])[0].get('results', []):
                clave = (res.get('dimension_values') or [''])[0]
                if clave in NAVEGACION:
                    salida[clave] = res.get('value')
    except (RuntimeError, requests.RequestException, ValueError) as e:
        logger.warning(f'[STORIES] Sin navegación de {ig_id}: {e}')
    return salida


def _imagen(story, url):
    if story.imagen or not url:
        return
    try:
        r = requests.get(url, timeout=20)
        if r.status_code == 200 and len(r.content) <= MAX_IMAGEN:
            story.imagen, story.imagen_tipo = r.content, r.headers.get('Content-Type', 'image/jpeg')[:40]
    except requests.RequestException as e:
        logger.warning(f'[STORIES] Sin imagen de {story.ig_id}: {e}')


def capturar(momento=None):
    """Lee las stories publicadas y guarda sus métricas. Devuelve cuántas leyó. Commitea."""
    from app.automatizaciones import token_ig

    momento = momento or datetime.utcnow()
    token = token_ig.token_actual()
    if not token:
        return 0
    publicadas = _get('me/stories', token, fields='id,timestamp,media_type,permalink,media_url,thumbnail_url').get('data', [])
    for item in publicadas:
        story = InstagramStory.query.filter_by(ig_id=item['id']).first()
        if story is None:
            cuando = datetime.strptime(item['timestamp'], '%Y-%m-%dT%H:%M:%S%z')
            story = InstagramStory(ig_id=item['id'], metricas={}, publicada_at=(cuando - cuando.utcoffset()).replace(tzinfo=None))
            db.session.add(story)
        story.media_type, story.permalink = item.get('media_type'), item.get('permalink')
        try:
            story.metricas = {**(story.metricas or {}), **_metricas(token, item['id'])}
            story.leida_at = momento
        except (RuntimeError, requests.RequestException, ValueError) as e:
            logger.warning(f'[STORIES] Sin métricas de {item["id"]}: {e}')
        _imagen(story, item.get('thumbnail_url') or item.get('media_url'))
    db.session.commit()
    return len(publicadas)


def capturar_si_toca(momento=None):
    """Lo que llama el reloj: lee si pasó `CADA` desde la última vez (en este proceso)."""
    momento = momento or datetime.utcnow()
    if _ultima['at'] and momento - _ultima['at'] < CADA:
        return None
    _ultima['at'] = momento
    return capturar(momento)
