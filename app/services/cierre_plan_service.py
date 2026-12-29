"""Cierra el plan de cuotas de una venta que ya se pagó entera (ADR-W703).

Un pago se guarda sin tocar el plan, salvo que quien lo carga elija qué cuota cobra. Si la venta queda paga
con un pago completo, con uno que cubre varias cuotas o porque se corrigió el total acordado, las cuotas que
sobran seguían pendientes: el alumno figuraba con deuda y la Academia se la reclamaba.
"""
import logging
from datetime import datetime

from app import db
from app.models import FinancialSale, InstallmentPlan, Sale
from app.services import deuda_service

logger = logging.getLogger(__name__)

TOLERANCIA = 1.0  # centavos de conversión entre lo acordado y lo cobrado


def _pagada_por(pago, cuotas):
    """¿Alguna cuota ya se marcó pagada al cargar este pago (o después)?"""
    return any(c.estado == 'pagado' and c.fecha_pago and pago.created_at and c.fecha_pago >= pago.created_at
               for c in cuotas)


def cerrar_si_esta_paga(sale_id):
    """Si la venta no debe nada, la próxima cuota queda pagada con el último pago (si ese pago todavía no
    marcó ninguna) y las demás pendientes se sacan. Devuelve cuántas dejaron de estar pendientes. Nunca
    levanta: el pago ya está guardado."""
    try:
        return _cerrar(sale_id)
    except Exception as e:
        db.session.rollback()
        logger.error(f'[PLAN] No se pudo cerrar el plan de la venta {sale_id}: {e}')
        return 0


def _cerrar(sale_id):
    venta = db.session.get(Sale, sale_id) if sale_id else None
    if venta is None or venta.status != 'active':
        return 0
    cuotas = InstallmentPlan.query.filter_by(sale_id=venta.id).order_by(InstallmentPlan.numero_cuota).all()
    pendientes = [c for c in cuotas if c.estado != 'pagado']
    if not pendientes:
        return 0
    cobrado, completas = deuda_service.cobrado_por_venta([venta.id])
    completo = venta.id in completas
    if venta.id not in cobrado or (not completo and deuda_service.total_de(venta) is None):
        return 0
    if deuda_service.saldo(venta, cobrado[venta.id], completo=completo) > TOLERANCIA:
        return 0

    from app.services import lead_log_service
    from app.services.comercial_vocabulario import venta_completada
    from app.services.installment_service import _avisar_a_la_academia

    pagos = FinancialSale.query.filter_by(sale_id=venta.id).order_by(FinancialSale.date, FinancialSale.id).all()
    ultimo = [p for p in pagos if venta_completada(p)][-1]
    planes = {(c.client_id, c.programa_code) for c in pendientes}
    antes = ', '.join(f'{c.numero_cuota} (${c.monto:.2f}, {c.fecha_vencimiento})' for c in pendientes)
    sobran = list(pendientes)
    if not _pagada_por(ultimo, cuotas):
        cobrada = sobran.pop(0)
        cobrada.monto = round(float(ultimo.monto or 0), 2)
        cobrada.estado = 'pagado'
        cobrada.fecha_pago = datetime.utcnow()
    appt = pendientes[0].appointment
    for cuota in sobran:
        db.session.delete(cuota)
    if appt is not None:
        lead_log_service.evento(appt, 'plan_cerrado', f'La venta quedó paga y se cerró su plan. Estaban pendientes: {antes}.')
    db.session.commit()
    logger.info(f'[PLAN] Venta {venta.id} paga: se cerraron las cuotas {antes}')
    for client_id, programa in planes:
        _avisar_a_la_academia(client_id, programa)
    return len(pendientes)
