"""Con qué pago se convirtió cada seña (19/10/2026).

Una seña se convierte con un pago posterior del mismo contacto: un completo o un parcial, como
siempre, o una CUOTA. Los closers suelen cargar el resto de la seña como «RR - Cuota» (Erika
Moreira: seña de $50 «paga completo mañana» y $1.950 como cuota cuatro días después; 6 de 14 señas
desde julio en prod). La cuota cuenta con la misma ventana que el ticket promedio
(`ticket_service.es_primera_cuota`): a menos de un mes de la seña. Una cuota más tarde es de otra
venta.

Convertida con una cuota, la seña es «Pago completo» si entre las dos llegan al precio del
programa (el de su venta, `deuda_service`, o el de lista de `SalesConsistencyService`), y si no «Pago parcial».
"""
from datetime import date

from sqlalchemy import func

from app import db
from app.models import Client, FinancialSale
from app.services.comercial_service import ComercialService, _limpiar_email, _limpiar_ig
from app.services.sales_consistency_service import SalesConsistencyService
from app.services.sheets_service import SheetsService
from app.services.ticket_service import es_primera_cuota

COMPLETO, PARCIAL = 'completo', 'parcial'


PERSONA = 'p:'


def claves_de_fila(fila):
    """Con qué se buscan los pagos de la seña: su persona (plan_personas, 20/10/2026) o, si la fila
    todavía no tiene, el mail y el instagram copiados."""
    if fila.get('person_uuid'):
        return [f"{PERSONA}{fila['person_uuid']}"]
    return [c for c in (_limpiar_email(fila['email']), _limpiar_ig(fila['ig'])) if c]


def _claves_de_pago(v):
    """Las mismas que `claves_de_fila`: la persona del pago o, sin persona, su copia."""
    if v.person_uuid:
        return {f'{PERSONA}{v.person_uuid}'}
    return {_limpiar_email(v.mail_cliente), _limpiar_ig(v.instagram)} - {None}


def _dia_de(fila):
    return date.fromisoformat(fila['fecha'][:10]) if fila['fecha'] else None


def pagos_posteriores(claves):
    """{clave: [(venta, tipo)]} con los completos, parciales y cuotas cobrados de esos contactos."""
    if not claves:
        return {}
    personas = [c[len(PERSONA):] for c in claves if c.startswith(PERSONA)]
    contactos = [c for c in claves if not c.startswith(PERSONA)]
    filas = FinancialSale.query.filter(
        db.or_(db.and_(FinancialSale.person_uuid.is_(None),
                       db.or_(func.lower(FinancialSale.mail_cliente).in_(contactos),
                              func.lower(func.replace(FinancialSale.instagram, '@', '')).in_(contactos))),
               FinancialSale.person_uuid.in_(personas))
    ).all()
    salida = {}
    for v in filas:
        if (v.estado or '').strip().lower() not in ('', 'completada', 'confirmada') or not v.date:
            continue
        _, tipo, es_venta = ComercialService.clasificar_venta(v)
        if not es_venta and tipo != 'cuota':
            continue
        for clave in _claves_de_pago(v):
            if clave in claves:
                salida.setdefault(clave, []).append((v, tipo))
    return salida


def _precio(fila, venta):
    """El total del programa: el de la venta (`Sale`) del pago que convirtió la seña, o el de su
    venta 'new' vigente; si no hay, el de lista."""
    from app.services import deuda_service
    codigo = (SheetsService.parse_tipo_pago(fila.get('tipo_pago_raw'))[0]
              or SheetsService.parse_tipo_pago(venta.tipo_pago)[0])
    total = deuda_service.total_de(venta.sale) if getattr(venta, 'sale', None) is not None else None
    if total is None:
        client = db.session.get(Client, fila['client_id']) if fila.get('client_id') else None
        total = deuda_service.total_acordado(client, codigo)
    return total if total is not None else SalesConsistencyService.PROGRAM_DEFAULT_TOTALS.get(codigo, 0.0)


def conversion_de(fila, pagos):
    """(venta, COMPLETO o PARCIAL) con la que se convirtió la seña `fila`, o (None, None).

    `pagos` es lo de `pagos_posteriores`. Gana el primer pago que la convierte: un completo o
    parcial posterior, o una cuota a menos de un mes."""
    dia = _dia_de(fila)
    candidatos = []
    for clave in claves_de_fila(fila):
        for v, tipo in pagos.get(clave, ()):
            dia_pago = v.date.date()
            if tipo == 'cuota':
                if dia and es_primera_cuota(dia, dia_pago):
                    candidatos.append((v, tipo))
            elif not dia or dia_pago >= dia:
                candidatos.append((v, tipo))
    if not candidatos:
        return None, None
    venta, tipo = min(candidatos, key=lambda c: (c[0].date, c[0].id))
    if tipo == 'cuota':
        pagado = float(fila['monto'] or 0.0) + float(venta.monto or 0.0)
        precio = _precio(fila, venta)
        tipo = COMPLETO if precio and pagado >= precio - 0.01 else PARCIAL
    return venta, tipo


def tipo_de_cuota_nueva(person_uuid, client_id, codigo, monto, dia, total_declarado=None):
    """COMPLETO o PARCIAL si la cuota que se está cargando es el primer pago después de una seña
    del mismo programa a menos de un mes (la convierte); None si es una cuota de verdad.

    Se guarda ya con ese tipo: como cuota el tracker la contaba como cobro de cuota y Marlon la
    corregía a mano (Fernanda Carmona, 11/12/2026)."""
    if not person_uuid or not codigo:
        return None
    pagos = FinancialSale.query.filter(FinancialSale.person_uuid == person_uuid, FinancialSale.date.isnot(None)) \
        .order_by(FinancialSale.date, FinancialSale.id).all()
    pagos = [(p, SheetsService.parse_tipo_pago(p.tipo_pago)) for p in pagos
             if (p.estado or '').strip().lower() in ('', 'completada', 'confirmada')]
    senas = [p for p, (cod, tipo) in pagos if tipo == 'seña' and cod in (codigo, None)]
    if not senas or not es_primera_cuota(senas[-1].date.date(), dia):
        return None
    sena = senas[-1]
    if any(p.date >= sena.date and p.id != sena.id and tipo in (COMPLETO, PARCIAL, 'cuota') for p, (_, tipo) in pagos):
        return None  # la seña ya se había convertido: esta es una cuota más
    precio = total_declarado or _precio({'tipo_pago_raw': sena.tipo_pago, 'client_id': client_id}, sena)
    pagado = float(sena.monto or 0.0) + float(monto or 0.0)
    return COMPLETO if precio and pagado >= precio - 0.01 else PARCIAL
