"""Fusionar a mano una venta con cobros de bancos (Mario, 04/12/2026, ADR-W358).

«El pago de Flor es de Juan»: en Accionar se fusiona la venta que no llegó con el cobro que nadie reportó.
Los ids de los cobros quedan en `FinancialSale.raw_data['conciliacion_movs']` y `conciliacion_service.conciliar`
los empareja antes que nada; la comisión de la venta va entonces sobre esos cobros.
"""
from datetime import datetime

from app import db
from app.models import ConciliacionMovimiento, FinancialSale

UNIDOS = 'conciliacion_movs'


def unidos(venta):
    """Los ids de los cobros que se fusionaron a mano con la venta (`FinancialSale.raw_data`)."""
    raw = venta.raw_data if isinstance(venta.raw_data, dict) else {}
    return [i for i in raw.get(UNIDOS) or [] if isinstance(i, int)]


def _cobros_actuales(venta):
    """Los cobros con los que hoy va la venta en Diferencias (los fusionados o los que encontró el cruce)."""
    from app.services.conciliacion_service import conciliar
    dia = venta.date.date()
    fila = next((f for f in conciliar(dia, dia)['filas'] if f['venta'] and f['venta']['id'] == venta.id), None)
    return [m['id'] for m in fila['movimientos']] if fila else []


def unir(venta_id, movimiento_ids, usuario=None, sumar=False):
    """Fusiona una venta con cobros de bancos (Mario, 04/12/2026: «el pago de Flor es de Juan»): la fila
    queda con los dos lados y la comisión va sobre esos cobros. Con `sumar`, se suman a los que ya tenía.
    ValueError si algo no existe."""
    venta = db.session.get(FinancialSale, venta_id)
    ids = sorted({int(i) for i in movimiento_ids or [] if str(i).isdigit()})
    if not venta or not ids or ConciliacionMovimiento.query.filter(ConciliacionMovimiento.id.in_(ids)).count() != len(ids):
        raise ValueError('No encontré la venta o el cobro.')
    if sumar:
        # «Sumar a su venta»: el cobro se agrega a los que la venta ya tenía (un pago partido).
        ids = sorted(set(ids) | set(_cobros_actuales(venta)))
    raw = dict(venta.raw_data or {})
    raw[UNIDOS] = ids
    raw['conciliacion_unida'] = {'por': getattr(usuario, 'username', None), 'cuando': datetime.utcnow().isoformat(timespec='seconds')}
    venta.raw_data = raw
    db.session.commit()
    _limpiar_bases()


def separar(venta_id):
    """Deshace la fusión: la venta y sus cobros vuelven a cruzarse solos."""
    venta = db.session.get(FinancialSale, venta_id)
    if not venta:
        raise ValueError('No encontré la venta.')
    raw = dict(venta.raw_data or {})
    raw.pop(UNIDOS, None)
    raw.pop('conciliacion_unida', None)
    venta.raw_data = raw
    db.session.commit()
    _limpiar_bases()


def _limpiar_bases():
    from app.services.base_comision_service import limpiar
    limpiar()
