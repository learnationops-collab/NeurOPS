"""Etapa comercial de cada vencimiento. La numeración contable del plan no cambia."""
from collections import defaultdict

from app.models import FinancialSale, Sale
from app.services import deuda_service
from app.services.comercial_vocabulario import venta_completada
from app.services.fuente_service import SETTERS, normalizar
from app.services.lead_cobro_service import UMBRAL_DEUDA
from app.services.sheets_service import SheetsService

NOMBRES = {normalizar(s): s for s in SETTERS}


class PlanCobro:
    def __init__(self, ventas, planes, por_cliente):
        self.planes = planes
        self.por_venta = defaultdict(list)
        self.por_cliente = por_cliente
        for pago in FinancialSale.query.filter(FinancialSale.sale_id.in_(ventas)):
            if venta_completada(pago):
                self.por_venta[pago.sale_id].append(pago)
        self.saldadas = set()
        # Una misma persona puede deber en otro programa aun cuando este ya esté saldado.
        for venta in Sale.query.filter(Sale.id.in_(ventas)):
            pagos = self.por_venta[venta.id]
            saldo = deuda_service.saldo(venta, sum(p.monto or 0 for p in pagos),
                                         completo=any(deuda_service.es_pago_completo(p) for p in pagos))
            if saldo <= UMBRAL_DEUDA:
                self.saldadas.add(venta.id)

    def etapa(self, cid, cuota, programa):
        venta = cuota.sale_id if cuota else None
        programa = cuota.programa_code if cuota else programa
        plan = self.planes.get((cid, programa, venta), {})
        pagos = self.por_venta[venta] if venta else self.por_cliente.get(cid, ())
        tipos, setters = [], set()
        for p in pagos:
            codigo, tipo = SheetsService.parse_tipo_pago(p.tipo_pago)
            if (p.monto or 0) > 0 and (venta or not programa or not codigo or codigo == programa):
                tipos.append(tipo)
                nombre = NOMBRES.get(normalizar(p.setter))
                if nombre:
                    setters.add(nombre)

        pagadas = plan.get('pagadas', 0)
        parciales = tipos.count('parcial')
        abonadas = parciales + tipos.count('cuota')
        sena = 'seña' in tipos and not (abonadas or pagadas)
        # Un parcial ya cubre la primera cuota de Split. Los planes solo enumeran
        # los vencimientos posteriores, incluso cuando se rearmó el saldo.
        inicio = max(int(parciales > 0), abonadas - pagadas)
        numero = cuota.numero_cuota if cuota else 1
        return {
            'setter_venta': next(iter(setters)) if len(setters) == 1 else None,
            'tras_sena': sena,
            'ya_pago': bool(pagadas or 'cuota' in tipos),
            'pagos_anteriores': bool(pagadas or 'cuota' in tipos or abonadas + tipos.count('seña') > 1),
            'cuotas_plan': plan.get('total', 0),
            'numero_pago': numero + inicio,
            'total_pagos': plan.get('total', 0) + inicio if plan else None,
        }
