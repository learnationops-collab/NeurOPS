"""El plan de pago de cada persona y las listas de Cash que salen de sus ventas (ADR-W693).

`plan_de(venta, pagos, cuotas)` dice cómo pagó (`completo`, `split` o `sena`), cuánto era, cuánto entró (neto) y qué
cuotas le quedan, con el número que ya usa el tablero del closer (`plan_cobro.PlanCobro`). La deuda es la de
`deuda_service`: una cuota nunca pide más que lo que falta pagar.

`Ventas` lee en lote las ventas activas con sus pagos, y de ahí salen:
  · `senas()`: quienes solo dejaron una seña y todavía deben el resto, tengan o no fechas cargadas;
  · `upsells()`: quienes terminaron de pagar hace poco y tienen un programa más arriba al que pasar.
"""
from collections import defaultdict
from datetime import date

from app.models import FinancialSale, Sale
from app.services import deuda_service
from app.services.comercial_vocabulario import venta_completada
from app.services.commission_service import cash_neto
from app.services.lead_cobro_service import UMBRAL_DEUDA
from app.services.sheets_service import SheetsService

# A qué programa puede pasar quien ya pagó todo, según el más alto que tiene; y hasta cuántos meses después de comprar.
SIGUIENTE = {'AL': 'RR', 'RR': 'SI'}
ESCALONES = ('LT', 'AL', 'RR', 'SI', 'EL')
MESES_UPSELL = 12


def _tipo(pago):
    return SheetsService.parse_tipo_pago(pago.tipo_pago)[1]


def _cuando(pago):
    t = pago.date or pago.created_at
    return t.date().isoformat() if t else None


def _saldo(venta, pagos):
    return deuda_service.saldo(venta, sum(p.monto or 0 for p in pagos), completo=any(_tipo(p) == 'completo' for p in pagos))


def solo_sena(pagos):
    """¿Lo único que pagó es la seña?"""
    return bool(pagos) and all(_tipo(p) == 'seña' for p in pagos)


def plan_de(venta, pagos, cuotas=(), deuda=0.0):
    """`cuotas`: las pendientes de `cuotas_por_cobrar`, de la más vieja a la más nueva. Los cobros agendados repiten la
    próxima cuota, así que valen solo cuando no hay ninguna del plan. `deuda`: lo que debe quien todavía no tiene la
    venta cargada (la cuenta vieja, por inscripciones)."""
    pagos = sorted(pagos, key=lambda p: _cuando(p) or '')
    cobrado = sum(p.monto or 0 for p in pagos)
    falta = _saldo(venta, pagos) if venta is not None else deuda
    if not pagos:
        tipo = None
    elif any(_tipo(p) == 'completo' for p in pagos) or (falta <= UMBRAL_DEUDA and len(pagos) == 1):
        tipo = 'completo'
    else:
        tipo = 'sena' if solo_sena(pagos) and falta > UMBRAL_DEUDA else 'split'
    total = cobrado if tipo == 'completo' else (deuda_service.total_de(venta) if venta is not None else None) or cobrado + falta
    pendientes, resto = [], falta
    for c in [x for x in cuotas if not x['agendado']] or list(cuotas):
        monto = min(c['monto'] or resto, resto)
        if monto <= UMBRAL_DEUDA:
            continue
        resto -= monto
        pendientes.append({'n': c['numero_pago'], 'monto': round(monto, 2), 'vence': c['fecha_vencimiento'], 'dias': c['dias']})
    de = max([c['total_pagos'] or 0 for c in cuotas] + [c['n'] for c in pendientes], default=0) if pendientes else 0
    return {'tipo': tipo, 'total': round(total, 2), 'entro': round(sum(cash_neto(p) for p in pagos), 2),
            'avance': round(min(1.0, cobrado / total), 4) if total else None, 'falta': round(falta, 2),
            'pagos': [[_tipo(p), round(cash_neto(p), 2), _cuando(p)] for p in pagos], 'cuotas': pendientes, 'de': de or None}


class Ventas:
    """Las ventas activas de cada persona con sus pagos completados, leídas una vez."""

    def __init__(self):
        self.pagos = defaultdict(list)
        for p in FinancialSale.query.filter(FinancialSale.sale_id.isnot(None)):
            if venta_completada(p):
                self.pagos[p.sale_id].append(p)
        self.por_persona, self.por_cliente = defaultdict(list), defaultdict(list)
        for v in Sale.query.filter(Sale.status == 'active').order_by(Sale.sold_at, Sale.id):
            if v.person_uuid:
                self.por_persona[v.person_uuid].append(v)
            if v.client_id:
                self.por_cliente[v.client_id].append(v)

    def de(self, client_id, person_uuid):
        return self.por_persona.get(person_uuid) or self.por_cliente.get(client_id) or []

    def saldo(self, venta):
        return _saldo(venta, self.pagos.get(venta.id, ()))

    def plan(self, client_id, person_uuid, cuotas=(), deuda=0.0):
        """El plan que se muestra: el de la venta que debe (la del programa de su próxima cuota, si debe varias) o, sin
        deuda, el de su última venta pagada."""
        suyas = self.de(client_id, person_uuid)
        deben = [v for v in suyas if self.saldo(v) > UMBRAL_DEUDA]
        programa = cuotas[0].get('programa_code') if cuotas else None
        elegida = next((v for v in reversed(deben) if v.program_code == programa), deben[-1] if deben else None) \
            or next((v for v in reversed(suyas) if self.pagos.get(v.id)), suyas[-1] if suyas else None)
        plan = plan_de(elegida, self.pagos.get(elegida.id, ()) if elegida is not None else (), cuotas, deuda)
        plan['programa'] = elegida.program_code if elegida is not None else programa
        return plan

    def senas(self):
        """{client_id: venta} de quienes solo dejaron la seña de su última venta y deben el resto."""
        salida = {}
        for suyas in [*self.por_persona.values(), *(vs for vs in self.por_cliente.values() if not vs[0].person_uuid)]:
            # Una seña vieja de quien después compró otra cosa no se cobra.
            ultima = next((v for v in reversed(suyas) if self.pagos.get(v.id)), None)
            if ultima is not None and ultima.client_id and solo_sena(self.pagos[ultima.id]) and self.saldo(ultima) > UMBRAL_DEUDA:
                salida[ultima.client_id] = ultima
        return salida

    def upsells(self, hoy=None):
        """{client_id: programa al que puede pasar} de quienes no deben nada y compraron en los últimos `MESES_UPSELL` meses."""
        hoy, salida = hoy or date.today(), {}
        for suyas in [*self.por_persona.values(), *(vs for vs in self.por_cliente.values() if not vs[0].person_uuid)]:
            pagadas = [v for v in suyas if self.pagos.get(v.id)]
            if not pagadas or any(self.saldo(v) > UMBRAL_DEUDA for v in suyas):
                continue
            ultima = pagadas[-1]
            tope = max((v.program_code for v in pagadas if v.program_code in ESCALONES), key=ESCALONES.index, default=None)
            if tope in SIGUIENTE and ultima.client_id and (hoy - ultima.sold_at.date()).days <= MESES_UPSELL * 30.44:
                salida[ultima.client_id] = SIGUIENTE[tope]
        return salida
