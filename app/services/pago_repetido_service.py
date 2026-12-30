"""¿Este pago ya está cargado? (ADR-W710). Antes de guardar uno igual se le pregunta a quien lo carga: volver a
guardar un reporte sumaba otro pago y el plan se calculaba con la plata de más.

Igual es: misma persona, mismo programa y mismo monto, con menos de una semana entre los dos. El tipo no cuenta:
al volver a reportar, la seña puede venir como primer pago. La respuesta vuelve en el pedido: `mismo_pago` (el id
del que ya está) u `otro_pago: true`.
"""
from datetime import datetime, timedelta

from app import db
from app.services.ficha_acciones_service import ErrorDeAccion

DIAS = 7


class PagoRepetido(ErrorDeAccion):
    """409: el pedido está bien, pero falta que digan si es el mismo pago. `repetido` lleva el que ya está."""
    codigo = 409

    def __init__(self, pago):
        monto = f'{float(pago.monto):,.2f}'.removesuffix('.00')
        super().__init__(f'Ya hay un pago de ${monto} del {pago.date:%d/%m}. ¿Es el mismo?')
        self.repetido = {'pago_id': pago.id, 'monto': pago.monto, 'fecha': pago.date.date().isoformat()}


def _de_la_persona(cliente):
    from app.models import FinancialSale

    filtro = FinancialSale.client_id == cliente.id
    if cliente.person_uuid:
        filtro = db.or_(filtro, FinancialSale.person_uuid == cliente.person_uuid)
    return FinancialSale.query.filter(filtro)


def _buscar(cliente, programa, monto, cuando):
    from app.models import FinancialSale
    from app.services.comercial_vocabulario import venta_completada
    from app.services.sheets_service import SheetsService

    margen = timedelta(days=DIAS)
    cerca = _de_la_persona(cliente).filter(
        FinancialSale.date.between(cuando - margen, cuando + margen)).order_by(FinancialSale.id.desc())
    return next((p for p in cerca if abs(float(p.monto or 0) - monto) < 0.01 and venta_completada(p)
                 and SheetsService.parse_tipo_pago(p.tipo_pago)[0] == programa), None)


def revisar(appt, datos, tipo_pago, monto, cuando=None):
    """El pago ya cargado si dijeron que es el mismo; None si es uno nuevo. Levanta `PagoRepetido` si hay que preguntar."""
    from app.services.sheets_service import SheetsService

    cliente = appt.client
    if cliente is None or datos.get('otro_pago') is True:
        return None
    if datos.get('mismo_pago'):
        pago = _de_la_persona(cliente).filter_by(id=datos['mismo_pago']).first()
        if pago is None:
            raise ErrorDeAccion('Ese pago ya no está cargado: volvé a guardar.')
        return pago
    monto = SheetsService._parse_float(monto)
    if not monto:
        return None
    pago = _buscar(cliente, SheetsService.parse_tipo_pago(tipo_pago)[0], monto, cuando or datetime.utcnow())
    if pago is not None:
        raise PagoRepetido(pago)
    return None


def reusar(appt, pago, venta):
    """La respuesta de `_declarar` cuando el pago ya estaba: no se carga otro ni sale otra tarjeta en Wins. Sí se
    actualiza lo que el reporte puede corregir: el total acordado y que la persona asistió."""
    from app.services.closer_service import CloserService
    from app.services.sale_service import fijar_total
    from app.services.sheets_service import SheetsService

    programa, tipo = SheetsService.parse_tipo_pago(venta.get('tipo_pago'))
    _, tipo_cargado = SheetsService.parse_tipo_pago(pago.tipo_pago)
    total = SheetsService._parse_float(venta.get('precio_total'))
    if total and total > 0 and tipo not in ('renovacion', 'upsell'):
        fijar_total(appt.client, total, programa)
    agenda = venta['appointment_id'] if 'appointment_id' in venta else appt.id
    if agenda:
        CloserService.mark_sale_appointment_as_show_up(
            appt.client_id, registered_at=CloserService.sale_registered_at(pago) or datetime.utcnow(),
            appointment_id=appt.id, sale_id=pago.id, report_today=True)
    db.session.commit()
    aviso = None
    if tipo != tipo_cargado:
        aviso = f'El pago ya estaba cargado como «{pago.tipo_pago}» y quedó así. Si no es correcto, cambialo en Historial › Pagos.'
    return {'id': appt.id, 'liquidacion': None, 'status': 'success', 'warning': aviso, 'client_id': appt.client_id,
            'pago_id': pago.id, 'pago_repetido': True}


def plan_sin_duplicar(plan, pago):
    """El plan del pedido con lo cobrado de verdad: la pantalla le había sumado este pago, que ya estaba contado.
    Las cuotas parejas se reparten de nuevo; si el closer puso montos distintos, la última toma la diferencia."""
    from app.services.deuda_service import cobrado_por_venta

    if not pago.sale_id:
        return plan
    plan = {**plan, 'cobrado_hoy': cobrado_por_venta([pago.sale_id])[0].get(pago.sale_id, 0.0)}
    try:
        montos = [float(m) for m in plan.get('montos') or []]
    except (TypeError, ValueError):
        montos = []
    if montos and max(montos) - min(montos) < 0.05:
        plan['montos'] = None
    return plan


def cuota_ya_cobrada(cuota, pago):
    """¿El pago ya había dejado una cuota pagada? Volver a guardar no puede marcar otra."""
    from app.models import InstallmentPlan

    desde = (pago.created_at or pago.date) - timedelta(days=1)
    return cuota.estado == 'pagado' or any(
        abs(float(c.monto or 0) - float(pago.monto or 0)) < 0.01
        for c in InstallmentPlan.query.filter(
            InstallmentPlan.client_id == cuota.client_id, InstallmentPlan.programa_code == cuota.programa_code,
            InstallmentPlan.estado == 'pagado', InstallmentPlan.fecha_pago >= desde))
