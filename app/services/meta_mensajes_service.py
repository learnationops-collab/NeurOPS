"""Las conversaciones por mensaje que cuenta Meta, por palabra clave de Setting (Setting › Analizar, 08/12/2026).

Meta llama «resultado» a quien toca el botón de enviar mensaje; no todos escriben. Comparado con los entrantes reales
(los que llegan al Inbox por la palabra clave) se ve cuántos se pierden entre el anuncio y la conversación.
Mismo criterio que el gasto (`anuncios_service._gasto`): solo los anuncios del embudo Setting con palabra clave.
"""
from collections import defaultdict

from app import db
from app.models import MetaAnuncio, MetaGastoDiario
from app.models.marketing import clave_de_reporte


def por_clave(desde, hasta):
    """{clave: mensajes} en [desde, hasta]. Los días sincronizados antes del 08/12/2026 no tienen el dato (cuentan 0)."""
    salida = defaultdict(int)
    for clave, mensajes in db.session.query(MetaAnuncio.clave, MetaGastoDiario.mensajes) \
            .join(MetaAnuncio, MetaAnuncio.meta_ad_id == MetaGastoDiario.meta_ad_id) \
            .filter(MetaGastoDiario.fecha >= desde, MetaGastoDiario.fecha <= hasta,
                    MetaAnuncio.embudo == 'setting', MetaAnuncio.clave.isnot(None)):
        salida[clave_de_reporte(clave)] += mensajes or 0
    return dict(salida)


def con_dato_desde(desde, hasta):
    """El primer día del período con mensajes sincronizados (None si ninguno): la pantalla avisa si el período empieza antes."""
    dia = db.session.query(db.func.min(MetaGastoDiario.fecha)).filter(
        MetaGastoDiario.fecha >= desde, MetaGastoDiario.fecha <= hasta, MetaGastoDiario.mensajes.isnot(None)).scalar()
    return dia.isoformat() if dia else None
