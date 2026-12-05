"""La base de la comisión de cada venta (Mario, 04/12/2026, ADR-W358).

Las comisiones del Payroll se pagan sobre lo que llegó a bancos, no sobre lo que reportó el equipo:
  · venta de Stripe o Hotmart con el CSV de su plataforma cargado hasta su fecha:
      - con su cobro en bancos → el neto del cobro (lo que llegó, sin la comisión de la plataforma);
      - sin cobro en bancos   → 0, hasta que aparezca;
  · venta de Stripe o Hotmart sin CSV que la cubra todavía → lo reportado menos la comisión promedio
    (`commission_service.cash_neto`), marcado como estimado;
  · transferencia u otro medio (no hay CSV con qué compararla) → lo reportado, como hasta ahora.
Desde Conciliación › Diferencias se puede elegir para una venta «comisión sobre equipo» (un tipo de
cambio, por ejemplo): entonces la base es lo reportado menos la comisión promedio. La elección se guarda
en `FinancialSale.raw_data['base_comision']`.

El cruce es el de Diferencias (`conciliacion_service.conciliar`), guardado un minuto; un CSV o un pago a
mano nuevo o borrado (cambia la cuenta de cobros) y elegir una base lo invalidan antes.
"""
import time
from datetime import datetime

from app import db

CLAVE = 'base_comision'
BANCOS, EQUIPO = 'bancos', 'equipo'
# El origen de cada base: bancos · equipo (elegido) · no_llego · estimado (sin CSV) · reportado (sin plataforma).
VIGENCIA = 60
_cache = {}


def limpiar():
    _cache.clear()


def eleccion(venta):
    """'equipo' si se eligió pagar sobre lo reportado; si no, 'bancos'."""
    dato = (venta.raw_data or {}).get(CLAVE) if isinstance(venta.raw_data, dict) else None
    return EQUIPO if isinstance(dato, dict) and dato.get('base') == EQUIPO else BANCOS


def elegir(venta, base, usuario=None):
    """Guarda sobre qué se paga la comisión de la venta ('bancos' o 'equipo')."""
    if base not in (BANCOS, EQUIPO):
        raise ValueError('La base es «bancos» o «equipo»')
    raw = dict(venta.raw_data or {})
    raw[CLAVE] = {'base': base, 'por': getattr(usuario, 'username', None),
                  'cuando': datetime.utcnow().isoformat(timespec='seconds')}
    venta.raw_data = raw
    db.session.commit()
    limpiar()


def _version():
    """Cambia cuando entra o sale un cobro (CSV subido o borrado, pago a mano)."""
    from sqlalchemy import func
    from app.models import ConciliacionMovimiento as M
    return tuple(db.session.query(func.count(M.id), func.max(M.id)).one())


def _cruce(desde, hasta):
    from app.services import conciliacion_service as cs
    clave = (desde, hasta, _version())
    guardado = _cache.get(clave)
    if guardado and time.time() - guardado[0] < VIGENCIA:
        return guardado[1]
    datos = cs.conciliar(desde, hasta)
    cruce = ({f['venta']['id']: f for f in datos['filas'] if f['venta']}, datos['pasarelas'])
    _cache[clave] = (time.time(), cruce)
    return cruce


def bases(ventas):
    """{venta.id: {'monto', 'origen'}} de esas ventas."""
    from app.services.commission_service import cash_neto, cash_neto_de
    from app.services.conciliacion_service import pasarela_de

    fechas = [v.date for v in ventas if v.date]
    if not fechas:
        return {}
    por_venta, pasarelas = _cruce(min(fechas).date(), max(fechas).date())
    salida = {}
    for v in ventas:
        plataforma = pasarela_de(v.metodo_pago)
        hasta = (pasarelas.get(plataforma) or {}).get('hasta') if plataforma else None
        cubierta = bool(hasta and v.date and v.date.date().isoformat() <= hasta[:10])
        if not plataforma:
            base = {'monto': cash_neto(v), 'origen': 'reportado'}
        elif eleccion(v) == EQUIPO:
            base = {'monto': cash_neto_de(v.monto, v.metodo_pago), 'origen': EQUIPO}
        elif not cubierta:
            base = {'monto': cash_neto(v), 'origen': 'estimado'}
        else:
            fila = por_venta.get(v.id)
            llego = fila and fila['movimientos']
            base = {'monto': float(fila['neto']) if llego else 0.0, 'origen': BANCOS if llego else 'no_llego'}
        salida[v.id] = {'monto': round(base['monto'], 2), 'origen': base['origen']}
    return salida
