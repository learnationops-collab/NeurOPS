"""El resumen del día arriba de los canales Wins y Agendas del chat de la Academia (ADR-W570, Academia ADR-397).

- Ventas (Wins): el cash collected de hoy (FinancialSale del día, mismo criterio que el reporte del closer), cuántas ventas
  y señas, el ranking de closers por cash y las llamadas de venta que faltan hoy, con la próxima.
- Setting (Agendas): las agendas nuevas generadas hoy (Agendas 2.0, sin reagendas, 2ª llamadas ni pases de triage), el
  ranking por quién la trajo (el setter, o el funnel si no hay setter: Workshop, VSL…) y cuántas había ayer a esta hora.

«Hoy» es el día del equipo (ZONA_EQUIPO). La Academia lo pide cada minuto como mucho (lo guarda en caché).
"""
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import or_

from app import db
from app.agendas_v2.operacion import RESULTADOS_NO_VIGENTES, ZONA_EQUIPO

FUNNELS = {'setting': 'Setting', 'workshop': 'Workshop', 'vsl': 'VSL'}


def _plata(n):
    return f"${n:,.0f}".replace(',', '.')


def _limites(dia, zona):
    """(inicio, fin) del día local en UTC naive, como se guardan las fechas."""
    a = datetime.combine(dia, time.min, zona).astimezone(ZoneInfo('UTC')).replace(tzinfo=None)
    return a, a + timedelta(days=1)


def _ventas(inicio, fin, ahora_utc, zona):
    from app.models import Appointment, FinancialSale, User
    from app.services.closer_name_service import identificadores_de_closer
    from app.services.sheets_service import SheetsService

    pagos = FinancialSale.query.filter(
        FinancialSale.date >= inicio, FinancialSale.date < fin,
        or_(FinancialSale.estado == 'Completada', FinancialSale.estado.is_(None), FinancialSale.estado == '')).all()
    cash = sum(p.monto or 0 for p in pagos)
    tipos = [SheetsService.parse_tipo_pago(p.tipo_pago)[1] for p in pagos]
    senas = sum(1 for t in tipos if t == 'seña')

    from app.services.comercial_service import ComercialService

    closers = [u for u in User.query.filter(User.is_active.is_(True)).all() if u.tiene_rol('closer')]
    ranking = []
    for u in closers:
        ids = {str(i).strip().lower() for i in identificadores_de_closer(u.username) if i}
        suma = sum(p.monto or 0 for p in pagos if str(p.email_vendedor or '').strip().lower() in ids)
        # Los closers del equipo (los del selector de la dirección) aunque vayan en cero; quien vendió hoy, siempre.
        del_equipo = u.es_visible_a_direccion and ComercialService.comparable(u.username)
        if del_equipo or suma:
            ranking.append({'nombre': u.username, 'v': round(suma), 'texto': _plata(suma)})
    ranking.sort(key=lambda r: -r['v'])

    ids_closers = [u.id for u in closers]
    faltan = (Appointment.query.filter(
        Appointment.closer_id.in_(ids_closers), Appointment.start_time >= ahora_utc, Appointment.start_time < fin,
        or_(Appointment.result.is_(None), Appointment.result.notin_(RESULTADOS_NO_VIGENTES)))
        .order_by(Appointment.start_time).all()) if ids_closers else []
    proxima = None
    if faltan:
        p = faltan[0]
        quien = next((u.username for u in closers if u.id == p.closer_id), '')
        hora = p.start_time.replace(tzinfo=ZoneInfo('UTC')).astimezone(zona).strftime('%H:%M')
        proxima = f'{hora} · {quien.split(" ")[0]}' if quien else hora
    return {
        'cash': _plata(cash), 'ventas': len(pagos) - senas, 'senas': senas,
        'ranking': ranking[:6], 'llamadas': len(faltan), 'proxima': proxima,
    }


def _nueva(appt):
    """Si la agenda es una agenda nueva de verdad (no reagenda, 2ª llamada, sesión adicional ni pase de triage)."""
    p = appt.agenda_payload or {}
    return not p.get('reprogramada_desde') and p.get('llamada') != 'segunda' and not p.get('pase_triage') and not p.get('sesion_adicional_de')


def _quien(appt, setters):
    if appt.setter_id and appt.setter_id in setters:
        return setters[appt.setter_id], 'setter'
    tipo = (appt.agenda_payload or {}).get('funnel_tipo')
    return FUNNELS.get(tipo) or 'Otra fuente', 'funnel'


def _agendas(inicio, ahora_utc):
    from app.models import Appointment, User

    hoy = [a for a in Appointment.query.filter(Appointment.created_at >= inicio, Appointment.created_at < ahora_utc,
                                               Appointment.agenda_payload.isnot(None)).all() if _nueva(a)]
    ayer_ini = inicio - timedelta(days=1)
    ayer = sum(1 for a in Appointment.query.filter(Appointment.created_at >= ayer_ini,
                                                   Appointment.created_at < ahora_utc - timedelta(days=1),
                                                   Appointment.agenda_payload.isnot(None)).all() if _nueva(a))
    ids = {a.setter_id for a in hoy if a.setter_id}
    setters = {u.id: u.username for u in User.query.filter(User.id.in_(ids)).all()} if ids else {}
    cuenta = {}
    for a in hoy:
        nombre, clase = _quien(a, setters)
        fila = cuenta.setdefault(nombre, {'nombre': nombre, 'clase': clase, 'v': 0})
        fila['v'] += 1
    # Los setters activos aparecen aunque vayan en cero (el ranking es de ellos).
    from app.services.comercial_service import ComercialService

    for u in User.query.filter_by(role='setter', is_active=True).all():
        if u.es_visible_a_direccion and ComercialService.comparable(u.username) and u.username not in cuenta:
            cuenta[u.username] = {'nombre': u.username, 'clase': 'setter', 'v': 0}
    ranking = sorted(cuenta.values(), key=lambda r: (-r['v'], r['clase'] != 'setter', r['nombre']))
    de_setters = sum(r['v'] for r in ranking if r['clase'] == 'setter')
    return {'total': len(hoy), 'de_setters': de_setters, 'de_funnels': len(hoy) - de_setters,
            'ranking': ranking[:6], 'ayer': ayer}


def resumen():
    zona = ZoneInfo(ZONA_EQUIPO)
    ahora = datetime.now(zona)
    inicio, fin = _limites(ahora.date(), zona)
    ahora_utc = ahora.astimezone(ZoneInfo('UTC')).replace(tzinfo=None)
    return {'dia': ahora.strftime('%d/%m'), 'fecha': ahora.date().isoformat(), 'hora': ahora.strftime('%H:%M'),
            'ventas': _ventas(inicio, fin, ahora_utc, zona), 'agendas': _agendas(inicio, ahora_utc)}


MAX_DIAS = 62


def agendas_por_dia(desde, hasta):
    """Las agendas nuevas de cada día entre `desde` y `hasta` (date, días del equipo), para el calendario de Agendas en el
    chat de la Academia (ADR-W588, Academia ADR-421). Mismo criterio que `_agendas`: agendas nuevas de Agendas 2.0 por
    `created_at`, sin reagendas, 2ª llamadas, sesiones adicionales ni pases de triage. Hoy cuenta hasta ahora. Cada día
    trae el total, de setters / de funnels y el ranking de quién las trajo (solo quien trajo alguna). Hasta 62 días."""
    from app.models import Appointment, User

    zona = ZoneInfo(ZONA_EQUIPO)
    ahora = datetime.now(zona)
    hoy = ahora.date()
    hasta = min(hasta, hoy)
    desde = max(desde, hasta - timedelta(days=MAX_DIAS - 1))
    if desde > hasta:
        return {'hoy': hoy.isoformat(), 'dias': []}
    inicio, _ = _limites(desde, zona)
    _, fin = _limites(hasta, zona)
    fin = min(fin, ahora.astimezone(ZoneInfo('UTC')).replace(tzinfo=None))
    citas = [a for a in Appointment.query.filter(Appointment.created_at >= inicio, Appointment.created_at < fin,
                                                 Appointment.agenda_payload.isnot(None)).all() if _nueva(a)]
    ids = {a.setter_id for a in citas if a.setter_id}
    setters = {u.id: u.username for u in User.query.filter(User.id.in_(ids)).all()} if ids else {}
    por_dia = {}
    for a in citas:
        dia = a.created_at.replace(tzinfo=ZoneInfo('UTC')).astimezone(zona).date()
        nombre, clase = _quien(a, setters)
        fila = por_dia.setdefault(dia, {}).setdefault(nombre, {'nombre': nombre, 'clase': clase, 'v': 0})
        fila['v'] += 1
    dias = []
    d = desde
    while d <= hasta:
        filas = sorted(por_dia.get(d, {}).values(), key=lambda r: (-r['v'], r['clase'] != 'setter', r['nombre']))
        total = sum(r['v'] for r in filas)
        de_setters = sum(r['v'] for r in filas if r['clase'] == 'setter')
        dias.append({'fecha': d.isoformat(), 'total': total, 'de_setters': de_setters,
                     'de_funnels': total - de_setters, 'ranking': filas[:6]})
        d += timedelta(days=1)
    return {'hoy': hoy.isoformat(), 'dias': dias}
