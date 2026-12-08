"""Revenue del período: lo VENDIDO, no lo cobrado (Mario, 08/12/2026, ADR-W422).

El Cash collected es la plata que entró; el revenue es el total que acordaron pagar las ventas que se
hicieron en el período (`Sale.agreed_total`, o el precio de lista si no lo declararon: `deuda_service.total_de`).
Una seña de US$150 por un programa de US$1.500 suma 150 al cash y 1.500 al revenue.

Se parte de los cobros del período ya filtrados (closer, segmento, país, Filtro) para no repetir esos
cortes: cada venta cuenta una vez, si se vendió dentro del período y sigue activa.
"""
import logging
from datetime import date, datetime

from app.models.sale import Sale
from app.services.deuda_service import total_de

logger = logging.getLogger(__name__)


def _dia(x):
    return x.date() if isinstance(x, datetime) else x


def revenue(ventas, start, end):
    """{'revenue', 'ventas'}: la suma de lo acordado y cuántas ventas la forman."""
    ids = {f['sale_id'] for f in ventas if f.get('sale_id')}
    if not ids:
        return {'revenue': 0.0, 'ventas': 0}
    desde, hasta = _dia(start), _dia(end)
    total, n = 0.0, 0
    for s in Sale.query.filter(Sale.id.in_(ids), Sale.status == 'active').all():
        if not s.sold_at or not (desde <= s.sold_at.date() <= hasta):
            continue
        valor = total_de(s)
        if valor:
            total += valor
            n += 1
    return {'revenue': round(total, 2), 'ventas': n}
