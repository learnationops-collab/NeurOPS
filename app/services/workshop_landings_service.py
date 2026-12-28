"""Las landings a las que mandan hoy los anuncios activos de Workshop, comprobadas en la página real (ADR-W678).

El link del grupo se cambia en Work y las landings lo leen de `/api/public/workshops/proximos`. Una landing con un link
fijo en su HTML no se entera (pasó del 12 al 28/12/2026 con las 5 que tenían anuncios): por eso se abre cada una y se
mira si de verdad lee el grupo de Work.

`estado` de cada landing: 'ok' (lee el grupo de Work), 'fijo' (tiene un link propio), 'sin_boton' (no lleva a ningún
grupo), 'caida' (no abre) o 'ajena' (no es de thelearnation.com: no se abre).
"""
import logging
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from urllib.parse import urlsplit

import requests

from app.models import MetaAnuncio
from app.services import workshop_dari_service
from app.services.meta_ads_service import tipo_de_destino

logger = logging.getLogger(__name__)

DOMINIO = 'thelearnation.com'
ESPERA = 6          # segundos por página
VIGENCIA = 300      # cada cuánto se vuelven a abrir solas
MAX_LANDINGS = 20

_META = re.compile(r'<meta\b[^>]*>', re.I)
_META_FIJO = re.compile(r'name=["\']ln-whatsapp["\']', re.I)
_COMENTARIO = re.compile(r'<!--.*?-->', re.S)
_GRUPO = re.compile(r'https://chat\.whatsapp\.com/[A-Za-z0-9]+')
_BOTON = re.compile(r'data-workshop=["\']whatsapp["\']|chat\.whatsapp\.com/|/public/workshops/grupo', re.I)
_LEE_DE_WORK = re.compile(r'<script\b[^>]*assets/js/workshops\.js|/api/public/workshops/proximos', re.I)

_paginas = {}       # url -> (cuándo, lectura)
_candado = threading.Lock()


def leer_html(html):
    """(estado, link fijo) de una landing según su HTML."""
    html = _COMENTARIO.sub('', html or '')
    fijo = next((m for m in _META.findall(html) if _META_FIJO.search(m)), None)
    if fijo:
        link = _GRUPO.search(fijo)
        if link:
            return 'fijo', link.group(0)
    if not _BOTON.search(html):
        return 'sin_boton', None
    if _LEE_DE_WORK.search(html):
        return 'ok', None
    link = _GRUPO.search(html)
    return ('fijo', link.group(0)) if link else ('sin_boton', None)


def _es_nuestra(url):
    host = (urlsplit(url).hostname or '').lower()
    return host == DOMINIO or host.endswith('.' + DOMINIO)


def _abrir(url):
    try:
        r = requests.get(url, timeout=ESPERA, headers={'User-Agent': 'LearnationWork/landings'})
        if r.status_code != 200:
            return 'caida', None
        r.encoding = 'utf-8'
        return leer_html(r.text)
    except requests.RequestException as e:
        logger.warning(f'No abrió la landing {url}: {e}')
        return 'caida', None


def _leer(urls, forzar):
    """{url: (cuándo, (estado, link fijo))}. Abre a la vez las que no están leídas o se vencieron."""
    ahora = time.time()
    with _candado:
        leidas = {u: _paginas[u] for u in urls if u in _paginas and not forzar and ahora - _paginas[u][0] < VIGENCIA}
    faltan = [u for u in urls if u not in leidas]
    if faltan:
        with ThreadPoolExecutor(max_workers=8) as grupo:
            nuevas = {u: (ahora, lectura) for u, lectura in zip(faltan, grupo.map(_abrir, faltan))}
        with _candado:
            _paginas.update(nuevas)
        leidas.update(nuevas)
    return leidas


def _url(destino):
    """La página sin parámetros y siempre con la barra final, para no contar dos veces la misma."""
    partes = urlsplit(destino)
    ruta = partes.path or '/'
    if not ruta.endswith('/') and '.' not in ruta.rsplit('/', 1)[-1]:
        ruta += '/'
    return f'https://{(partes.hostname or "").lower()}{ruta}'


def _con_anuncios():
    """{url: {anuncios, conjuntos}} de los anuncios activos de Workshop que llevan a una página web."""
    filas = MetaAnuncio.query.with_entities(MetaAnuncio.destino, MetaAnuncio.conjunto_id).filter(
        MetaAnuncio.embudo == 'workshop', MetaAnuncio.estado == 'ACTIVE', MetaAnuncio.destino.isnot(None))
    por = {}
    for destino, conjunto in filas:
        if not destino.lower().startswith(('https://', 'http://')) or tipo_de_destino(destino) == 'dm':
            continue
        d = por.setdefault(_url(destino), {'anuncios': 0, 'conjuntos': set()})
        d['anuncios'] += 1
        if conjunto:
            d['conjuntos'].add(conjunto)
    return por


def activas(forzar=False, ahora=None):
    """Lo que ve Dari en «Landings activas en Meta»: cada landing con sus anuncios y el grupo al que manda."""
    destino = workshop_dari_service.landings(ahora)
    por = _con_anuncios()
    urls = sorted(por, key=lambda u: (-por[u]['anuncios'], u))[:MAX_LANDINGS]
    leidas = _leer([u for u in urls if _es_nuestra(u)], forzar)
    con_grupo_propio = {c['id'] for c in destino['conjuntos'] if c['grupo']}
    filas = []
    for u in urls:
        estado, fijo = leidas[u][1] if u in leidas else ('ajena', None)
        filas.append({
            'url': u, 'ruta': urlsplit(u).path, 'anuncios': por[u]['anuncios'], 'estado': estado,
            'link': destino.get('link') if estado == 'ok' else fijo,
            'grupos_propios': len(por[u]['conjuntos'] & con_grupo_propio),
        })
    revisadas = min((cuando for cuando, _ in leidas.values()), default=None)
    return {
        'landings': filas, 'link': destino.get('link'),
        'revisadas_at': datetime.utcfromtimestamp(revisadas).isoformat() + 'Z' if revisadas else None,
    }
