"""Lo que dibuja la tarjeta de una venta (templates/reports/venta.html). Rediseño de Mario (07/12/2026): que se
entienda qué tipo de pago es (una seña no es un pago completo), cuánto falta y cuándo entra cada cuota, y quién
la trajo: closer, setter, triage (si pasó por triage) y la fuente (un setter, el workshop…).
"""
from datetime import datetime
from zoneinfo import ZoneInfo

from app import db

DIAS = ('Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom')
MAX_CUOTAS = 4  # las que entran en la línea de pagos; el resto va como «+N»

# (ícono, rótulo del sello, cómo se dice lo que entró) por tipo canónico (SheetsService.parse_tipo_pago).
SELLO = {
    'seña': ('mano', 'Seña', 'Dejó de seña'),
    'completo': ('check', 'Pago completo', 'Pagó todo'),
    'parcial': ('dinero', 'Primer pago', 'Primer pago'),
    'cuota': ('cal', 'Cuota', 'Pagó la cuota'),
    'upsell': ('flecha', 'Upsell', 'Ingresó'),
    'renovacion': ('antes', 'Renovación', 'Renovó con'),
}


def plata(n):
    return f"${n:,.0f}".replace(',', '.') if n is not None else '-'


def cuentas(pago):
    """{cuotas [(fecha, monto)] pendientes, saldo, total, pagado} de la venta del pago; vacío si no hay venta."""
    from app.models import FinancialSale, InstallmentPlan, Sale

    venta = db.session.get(Sale, pago.sale_id) if pago.sale_id else None
    if venta is None:
        return {'venta': None, 'cuotas': [], 'saldo': None, 'total': None, 'pagado': None}
    cuotas = (InstallmentPlan.query.filter_by(sale_id=venta.id, estado='pendiente')
              .order_by(InstallmentPlan.fecha_vencimiento).all())
    total = float(venta.agreed_total) if venta.agreed_total else None
    pagado = float(db.session.query(db.func.coalesce(db.func.sum(FinancialSale.monto), 0))
                   .filter(FinancialSale.sale_id == venta.id).scalar() or 0)
    return {'venta': venta, 'cuotas': [(c.fecha_vencimiento, c.monto) for c in cuotas],
            'saldo': max(0.0, total - pagado) if total else None, 'total': total, 'pagado': pagado}


def agenda(pago, venta):
    """La llamada de la venta: la de la venta (Sale.appointment_id) o la última ya empezada del cliente."""
    from app.models import Appointment

    if venta and venta.appointment_id:
        ap = db.session.get(Appointment, venta.appointment_id)
        if ap:
            return ap
    if not pago.client_id:
        return None
    return (Appointment.query.filter(Appointment.client_id == pago.client_id, Appointment.start_time.isnot(None),
                                     Appointment.start_time <= datetime.utcnow())
            .order_by(Appointment.start_time.desc()).first())


def triage_de(ap):
    """El usuario del triage si la llamada de closing salió de un pase de triage; None si no."""
    from app.agendas_v2.avisos_discord import _pase_de_triage

    if ap is None:
        return None
    try:
        pase = _pase_de_triage(ap.agenda_payload or {})
    except Exception:  # noqa: BLE001 - una agenda vieja sin datos del pase no frena el aviso
        return None
    return pase[0].closer if pase else None


def fuente(ap, setter, origen_texto):
    """«Workshop», «Setting · Elías» o el origen que escribió el closer (VSL, Referido…)."""
    from app.agendas_v2.avisos_discord import FUNNELS

    payload = (ap.agenda_payload or {}) if ap else {}
    funnel = FUNNELS.get(payload.get('funnel_tipo'), str(payload.get('funnel_tipo') or '').capitalize())
    if origen_texto:
        return origen_texto
    if setter:
        return f"{funnel or 'Setting'} · {setter.username}"
    return funnel or str(payload.get('origen') or '').capitalize() or 'Sin dato'


def segmento(ap):
    from app.agendas_v2.avisos_discord import RGB_SEGMENTO, _segmento_visual

    if ap is None:
        return None
    seg = _segmento_visual(ap.agenda_payload or {})
    letra = (ap.segmento or '').strip().upper()
    if seg is None and letra in RGB_SEGMENTO:
        seg = {'letra': letra, 'rgb': RGB_SEGMENTO[letra], 'puntos': None, 'anillo': 100}
    return seg


def _cuando(fecha, hoy):
    dias = (fecha - hoy).days
    if dias == 0:
        return 'hoy'
    if dias == 1:
        return 'mañana'
    if dias < 0:
        return f'vencida hace {-dias} días'
    return f'en {dias} días'


def linea_de_pagos(pago, tipo, cuotas, zona):
    """Los nodos de la línea: lo que entró hoy (hecho) y las cuotas que vienen, con su fecha y en cuántos días."""
    hoy = datetime.now(ZoneInfo(zona)).date()
    rotulo = SELLO.get(tipo, (None, 'Pago', ''))[1]
    nodos = [{'fecha': 'Hoy', 'monto': plata(pago.monto), 'sub': rotulo, 'hecho': True}]
    for f, monto in cuotas[:MAX_CUOTAS]:
        nodos.append({'fecha': f"{DIAS[f.weekday()]} {f.strftime('%d/%m')}", 'monto': plata(monto),
                      'sub': _cuando(f, hoy), 'hecho': False, 'vencida': f < hoy})
    resto = len(cuotas) - MAX_CUOTAS
    if resto > 0:
        nodos.append({'fecha': f'+{resto}', 'monto': plata(sum(m for _, m in cuotas[MAX_CUOTAS:])),
                      'sub': f"cuota{'s' if resto > 1 else ''} más", 'hecho': False})
    return nodos


def titulo_del_plan(cuotas, zona):
    if not cuotas:
        return ''
    hoy = datetime.now(ZoneInfo(zona)).date()
    n = len(cuotas)
    primera = cuotas[0][0]
    return (f"Resto en {n} cuota{'s' if n > 1 else ''} · la primera {primera.strftime('%d/%m')}, "
            f"{_cuando(primera, hoy)}")


def persona(rol, usuario, icono, color, vacio=None):
    if usuario is None and vacio is None:
        return None
    return {'rol': rol, 'nombre': usuario.username if usuario else vacio, 'icono': icono, 'color': color,
            'vacio': usuario is None}
