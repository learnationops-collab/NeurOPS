"""Finanzas › Procesadores (04/12/2026): los cobros de Stripe y Hotmart de los CSV, uno por fila."""
from datetime import datetime, time

from app.models import ConciliacionMovimiento


def cobros_del_periodo(desde, hasta):
    """Finanzas › Procesadores (04/12/2026): cada cobro de los CSV del período (dos `date`, inclusive),
    del más viejo al más nuevo, con lo que entró y lo que se quedó la pasarela.

    Pedido de Mario: ver en una sola lista, por fecha, quién pagó (nombre y correo), cuánto entró, cuánto
    descontó la plataforma y por cuál, para filtrarla. Son los cobros tal como los dicen los exports, sin
    cruzarlos con las ventas (eso es Diferencias). Un cobro sin bruto conocido (Hotmart viejo) trae la
    comisión en None: no se sabe cuánto se quedó la pasarela.
    """
    inicio, fin = datetime.combine(desde, time.min), datetime.combine(hasta, time.max)
    movs = (ConciliacionMovimiento.query
            .filter(ConciliacionMovimiento.fecha >= inicio, ConciliacionMovimiento.fecha <= fin)
            .order_by(ConciliacionMovimiento.fecha, ConciliacionMovimiento.id).all())
    return [{
        'id': m.id, 'fecha': m.fecha.isoformat(), 'pasarela': m.pasarela, 'nombre': m.nombre,
        'email': m.email, 'bruto': m.bruto, 'comision': None if m.bruto_desconocido else m.comision,
        'neto': m.neto if m.neto is not None else round(m.bruto - (m.comision or 0.0), 2),
        'bruto_desconocido': bool(m.bruto_desconocido),
    } for m in movs]
