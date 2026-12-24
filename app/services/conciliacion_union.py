"""Fusionar a mano una venta con cobros de bancos (Mario, 04/12/2026, ADR-W358).

«El pago de Flor es de Juan»: en Accionar se fusiona la venta que no llegó con el cobro que nadie reportó.
Los ids de los cobros quedan en `FinancialSale.raw_data['conciliacion_movs']` y `conciliacion_service.conciliar`
los empareja antes que nada; la comisión de la venta va entonces sobre esos cobros.
"""
from datetime import datetime

from app import db
from app.models import ConciliacionMovimiento, FinancialSale

UNIDOS = 'conciliacion_movs'
PARTE = 'conciliacion_parte'          # qué parte del cobro es de esta venta, si pagó varias
CON = 'conciliacion_con'              # las otras ventas de ese mismo cobro
RECHAZADOS = 'conciliacion_no'        # cobros que alguien dijo que no son de esta venta


def unidos(venta):
    """Los ids de los cobros que se fusionaron a mano con la venta (`FinancialSale.raw_data`)."""
    raw = venta.raw_data if isinstance(venta.raw_data, dict) else {}
    return [i for i in raw.get(UNIDOS) or [] if isinstance(i, int)]


def parte_de(venta):
    """La parte (0 a 1) de su cobro que es de esta venta, o None si el cobro es entero suyo."""
    raw = venta.raw_data if isinstance(venta.raw_data, dict) else {}
    parte = raw.get(PARTE)
    return float(parte) if isinstance(parte, (int, float)) and 0 < parte < 1 else None


def rechazados(venta):
    """Los ids de los cobros que se separaron de la venta: el cruce no los vuelve a juntar solo."""
    raw = venta.raw_data if isinstance(venta.raw_data, dict) else {}
    return {i for i in raw.get(RECHAZADOS) or [] if isinstance(i, int)}


def rechazar(venta_id, movimiento_ids):
    """«No es este cobro»: deshace una pareja que armó el cruce por monto y hora."""
    venta = db.session.get(FinancialSale, venta_id)
    ids = {int(i) for i in movimiento_ids or [] if str(i).isdigit()}
    if not venta or not ids:
        raise ValueError('No encontré la venta o el cobro.')
    venta.raw_data = {**(venta.raw_data or {}), RECHAZADOS: sorted(rechazados(venta) | ids)}
    db.session.commit()
    _limpiar_bases()


def unir_varias(venta_ids, movimiento_id, usuario=None):
    """Un solo cobro que pagó varias ventas (ADR-W639): cada una queda con su parte, según su monto, del
    bruto, la comisión y el neto. ValueError si algo no existe."""
    ids = sorted({int(i) for i in venta_ids or [] if str(i).isdigit()})
    ventas = FinancialSale.query.filter(FinancialSale.id.in_(ids)).all() if ids else []
    mov = db.session.get(ConciliacionMovimiento, movimiento_id) if isinstance(movimiento_id, int) else None
    total = sum(float(v.monto or 0) for v in ventas)
    if len(ids) < 2 or len(ventas) != len(ids) or mov is None or any(not v.monto or v.monto <= 0 for v in ventas):
        raise ValueError('No encontré las ventas o el cobro.')
    marca = {'por': getattr(usuario, 'username', None), 'cuando': datetime.utcnow().isoformat(timespec='seconds')}
    for v in ventas:
        v.raw_data = {**(v.raw_data or {}), UNIDOS: [mov.id], 'conciliacion_unida': marca,
                      PARTE: float(v.monto) / total, CON: [i for i in ids if i != v.id]}
    db.session.commit()
    _limpiar_bases()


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
    raw.pop(PARTE, None)
    raw.pop(CON, None)
    raw['conciliacion_unida'] = {'por': getattr(usuario, 'username', None), 'cuando': datetime.utcnow().isoformat(timespec='seconds')}
    venta.raw_data = raw
    db.session.commit()
    _limpiar_bases()


def separar(venta_id):
    """Deshace la fusión: la venta y sus cobros vuelven a cruzarse solos."""
    venta = db.session.get(FinancialSale, venta_id)
    if not venta:
        raise ValueError('No encontré la venta.')
    # Si el cobro pagó varias ventas, se separan todas: la parte de cada una depende de las otras.
    otras = (venta.raw_data or {}).get(CON) or []
    juntas = FinancialSale.query.filter(FinancialSale.id.in_(otras)).all() if otras else []
    for v in [venta, *juntas]:
        v.raw_data = {k: x for k, x in (v.raw_data or {}).items() if k not in (UNIDOS, PARTE, CON, 'conciliacion_unida')}
    db.session.commit()
    _limpiar_bases()


def _limpiar_bases():
    from app.services.base_comision_service import limpiar
    limpiar()
