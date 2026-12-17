"""El anuncio de Meta de las entradas que llegaron sin él, deducido por la palabra (ADR-W590).

Meta manda el anuncio en el webhook solo cuando la persona toca el botón del anuncio. Si abre el chat desde el
anuncio y escribe la palabra a mano, llega el texto solo (visto en los webhooks crudos del 16/12/2026): unas dos de
cada tres entradas por palabra quedaban sin anuncio, aunque Meta contaba esas conversaciones en sus anuncios.

Regla, por día de la cuenta publicitaria y palabra: entre los anuncios de esa palabra que ese día tuvieron
conversaciones en Meta (los de landing gastan con la misma palabra pero no traen DMs), si un conjunto junta al menos
DOMINANCIA de ellas, la entrada va al anuncio de ese conjunto con más conversaciones. Si la palabra se reparte entre
conjuntos (CEREBRO en ROAS MAX y en Lead Magnet), no se elige: sigue el conjunto principal, como antes.

Solo toca entradas por DM sin anuncio o ya deducidas (`meta_ad_inferido`); las que trajo Meta no se tocan. Corre al
final de cada sincronización de Meta, que vuelve a traer los días recientes: la deducción se rehace con los números
nuevos.
"""
import logging
from collections import defaultdict
from datetime import datetime, time, timedelta

import pytz

from app import db
from app.automatizaciones.modelos import AutEjecucion
from app.models.marketing import MetaAnuncio, MetaGastoDiario, clave_de_palabra
from app.services.meta_ads_horas import ZONA_POR_DEFECTO

logger = logging.getLogger(__name__)

DOMINANCIA = 0.8
ZONA = pytz.timezone(ZONA_POR_DEFECTO)


def _dia_de_cuenta(utc_naive):
    return pytz.utc.localize(utc_naive).astimezone(ZONA).date()


def _limite_utc(dia):
    return ZONA.localize(datetime.combine(dia, time.min)).astimezone(pytz.utc).replace(tzinfo=None)


def anuncios_deducidos(desde, hasta):
    """{(día, clave): meta_ad_id} de los días [desde, hasta] donde un conjunto domina la palabra."""
    filas = db.session.query(MetaGastoDiario.fecha, MetaGastoDiario.meta_ad_id, MetaGastoDiario.mensajes,
                             MetaGastoDiario.gasto, MetaAnuncio.clave, MetaAnuncio.conjunto_id, MetaAnuncio.conjunto) \
        .join(MetaAnuncio, MetaAnuncio.meta_ad_id == MetaGastoDiario.meta_ad_id) \
        .filter(MetaGastoDiario.fecha >= desde, MetaGastoDiario.fecha <= hasta,
                MetaGastoDiario.mensajes > 0, MetaAnuncio.clave.isnot(None)).all()
    por_palabra = defaultdict(list)
    for f in filas:
        por_palabra[(f.fecha, f.clave)].append(f)
    salida = {}
    for llave, anuncios in por_palabra.items():
        por_conjunto = defaultdict(int)
        for a in anuncios:
            por_conjunto[a.conjunto_id or a.conjunto] += a.mensajes
        conjunto, mensajes = max(por_conjunto.items(), key=lambda x: x[1])
        if mensajes < DOMINANCIA * sum(por_conjunto.values()):
            continue
        del_conjunto = [a for a in anuncios if (a.conjunto_id or a.conjunto) == conjunto]
        salida[llave] = max(del_conjunto, key=lambda a: (a.mensajes, a.gasto or 0)).meta_ad_id
    return salida


def inferir(desde, hasta):
    """Deduce (o vuelve a deducir) el anuncio de las entradas por DM de [desde, hasta] (días de la cuenta).
    Devuelve cuántas entradas cambiaron. No hace commit."""
    deducidos = anuncios_deducidos(desde, hasta)
    entradas = AutEjecucion.query.filter(
        AutEjecucion.iniciada_en >= _limite_utc(desde), AutEjecucion.iniciada_en < _limite_utc(hasta + timedelta(days=1)),
        AutEjecucion.clave.isnot(None), AutEjecucion.comentario_id.is_(None),
        db.or_(AutEjecucion.meta_ad_id.is_(None), AutEjecucion.meta_ad_inferido.is_(True))).all()
    cambios = 0
    for e in entradas:
        anuncio = deducidos.get((_dia_de_cuenta(e.iniciada_en), clave_de_palabra(e.clave)))
        if anuncio == e.meta_ad_id:
            continue
        e.meta_ad_id, e.meta_ad_inferido = anuncio, anuncio is not None
        cambios += 1
    logger.info(f'anuncios deducidos {desde}..{hasta}: {cambios} entradas')
    return cambios
