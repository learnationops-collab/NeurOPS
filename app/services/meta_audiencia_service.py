"""El gasto y los resultados de Meta por edad y por país, de los anuncios de Setting (ADR-W494).

Meta solo da el desglose al pedirlo (`breakdowns`): no se guarda, se pide al abrir el panel y queda en memoria media hora.
Mismo criterio que el gasto y los mensajes de las palabras clave (`meta_mensajes_service`): solo anuncios del embudo Setting
con palabra clave. Los resultados son las conversaciones por mensaje que cuenta Meta (clic 7 días + vista 1 día).
"""
import json
import logging
import time
from collections import defaultdict

from app.models import MetaAnuncio
from app.models.marketing import clave_de_reporte
from app.services import meta_ads_service as meta
from app.services import paises_lectura

logger = logging.getLogger(__name__)

CORTES = {'edad': 'age', 'pais': 'country'}
VIGENCIA = 1800
_cache = {}


def _filas(desde, hasta, corte):
    token, cuentas, base = meta._exigir_configuracion()
    for cuenta in cuentas:
        yield from meta._paginas(f'{base}/act_{cuenta}/insights', {
            'level': 'ad',
            'breakdowns': corte,
            'time_range': json.dumps({'since': desde.isoformat(), 'until': hasta.isoformat()}),
            'fields': 'ad_id,spend,impressions,actions',
            'action_attribution_windows': json.dumps(meta.VENTANAS_DE_ATRIBUCION),
            'limit': 500,
            'access_token': token,
        })


def _calcular(desde, hasta, que):
    corte = CORTES[que]
    clave_de = {a.meta_ad_id: clave_de_reporte(a.clave) for a in MetaAnuncio.query.filter(
        MetaAnuncio.embudo == 'setting', MetaAnuncio.clave.isnot(None)).with_entities(MetaAnuncio.meta_ad_id, MetaAnuncio.clave)}
    total = defaultdict(lambda: [0.0, 0, 0])
    por_clave = defaultdict(lambda: defaultdict(lambda: [0.0, 0, 0]))
    for fila in _filas(desde, hasta, corte):
        clave = clave_de.get(str(fila.get('ad_id')))
        if not clave:
            continue
        segmento = fila.get(corte) or 'unknown'
        clic, vista = meta.mensajes_por_ventana(fila)
        cifras = (float(fila.get('spend') or 0), clic + vista, int(fila.get('impressions') or 0))
        for destino in (total[segmento], por_clave[clave][segmento]):
            for i, x in enumerate(cifras):
                destino[i] += x
    return {'corte': que, 'filas': _lista(total, que),
            'por_clave': {k: _lista(v, que) for k, v in por_clave.items()}}


def _lista(acumulado, que):
    filas = [{'key': k, 'label': _etiqueta(k, que), 'gasto': round(g, 2), 'resultados': r, 'impresiones': i,
              'costo': round(g / r, 2) if r else None}
             for k, (g, r, i) in acumulado.items() if g or r]
    if que == 'edad':
        return sorted(filas, key=lambda f: (f['key'] == 'Unknown', f['key']))
    return sorted(filas, key=lambda f: -f['gasto'])


def _etiqueta(k, que):
    if k.lower() == 'unknown':
        return 'Sin dato'
    return paises_lectura.ETIQUETAS.get(k, k) if que == 'pais' else k


def del_periodo(desde, hasta, que):
    """{corte, filas: [{key, label, gasto, resultados, impresiones, costo}], por_clave: {clave: filas}}. Lanza ErrorDeMeta."""
    if que not in CORTES:
        raise ValueError('El corte va como «edad» o «pais».')
    llave = (desde, hasta, que)
    guardado = _cache.get(llave)
    if guardado and time.time() - guardado[0] < VIGENCIA:
        return guardado[1]
    datos = _calcular(desde, hasta, que)
    _cache[llave] = (time.time(), datos)
    return datos
