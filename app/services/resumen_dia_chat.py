"""El resumen del día arriba de los canales Wins y Agendas del chat de la Academia (ADR-W570, Academia ADR-397).

- Ventas (Wins): el cash collected de hoy (FinancialSale del día, mismo criterio que el reporte del closer), cuántas ventas
  y señas, las llamadas de venta que faltan hoy, con la próxima; el acumulado del mes contra el mes anterior hasta el
  mismo día y hora, y el ranking de closers (y Mario) por lo del mes, con lo de hoy (ADR-W632).
- Setting (Agendas): las agendas nuevas generadas hoy (Agendas 2.0, sin reagendas, 2ª llamadas ni pases de triage), el
  ranking por quién la trajo (el setter, o el funnel si no hay setter: Workshop, VSL…) y cuántas había ayer a esta hora.

«Hoy» es el día del equipo (ZONA_EQUIPO). La Academia lo pide cada minuto como mucho (lo guarda en caché).
"""
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from collections import defaultdict

from sqlalchemy import and_, or_

from app import db
from app.agendas_v2.operacion import RESULTADOS_NO_VIGENTES, ZONA_EQUIPO

FUNNELS = {'setting': 'Setting', 'workshop': 'Workshop', 'vsl': 'VSL'}


def _plata(n):
    return f"${n:,.0f}".replace(',', '.')


def _limites(dia, zona):
    """(inicio, fin) del día local en UTC naive, como se guardan las fechas."""
    a = datetime.combine(dia, time.min, zona).astimezone(ZoneInfo('UTC')).replace(tzinfo=None)
    return a, a + timedelta(days=1)


# Quien vende sin ser del equipo de closers que ve la dirección (admin u operador) y igual va en el ranking de Wins
# (ADR-W632, pedido de Mario el 23/12): una fila por persona, que junta sus cuentas.
SIEMPRE_EN_WINS = {'mario buhler': ('mario buhler', 'mario cierra', 'mario')}

MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre',
                'noviembre', 'diciembre']


def _pagos(inicio, fin):
    from app.models import FinancialSale

    return FinancialSale.query.filter(
        FinancialSale.date >= inicio, FinancialSale.date < fin,
        or_(FinancialSale.estado == 'Completada', FinancialSale.estado.is_(None), FinancialSale.estado == '')).all()


def _mismo_momento_del_mes_pasado(ahora):
    """El mismo día y hora del mes anterior (el 31 cae en el último día de un mes más corto)."""
    import calendar

    anio, mes = (ahora.year, ahora.month - 1) if ahora.month > 1 else (ahora.year - 1, 12)
    return ahora.replace(year=anio, month=mes, day=min(ahora.day, calendar.monthrange(anio, mes)[1]))


def _ventas(inicio, fin, ahora_utc, zona):
    """Hoy y el mes (ADR-W632): el cash de hoy, ventas, señas y llamadas que faltan; el acumulado del mes contra el mes
    anterior hasta el mismo día y hora; y el ranking con lo de hoy y lo del mes de cada closer (y Mario)."""
    from app.models import Appointment, User
    from app.services.closer_name_service import resolver_nombre_closer
    from app.services.comercial_service import ComercialService
    from app.services.setter_assignment_service import normalizar_nombre
    from app.services.sheets_service import SheetsService

    utc = ZoneInfo('UTC')
    ahora = ahora_utc.replace(tzinfo=utc).astimezone(zona)
    ini_mes, _ = _limites(ahora.date().replace(day=1), zona)
    antes = _mismo_momento_del_mes_pasado(ahora)
    ini_antes, _ = _limites(antes.date().replace(day=1), zona)
    fin_antes = antes.astimezone(utc).replace(tzinfo=None)

    del_mes = _pagos(ini_mes, fin)
    pagos = [p for p in del_mes if p.date and p.date >= inicio]
    cash = sum(p.monto or 0 for p in pagos)
    tipos = [SheetsService.parse_tipo_pago(p.tipo_pago)[1] for p in pagos]
    senas = sum(1 for t in tipos if t == 'seña')
    cash_mes = sum(p.monto or 0 for p in del_mes)
    cash_antes = sum(p.monto or 0 for p in _pagos(ini_antes, fin_antes))

    # Quién vendió cada pago, por su nombre normalizado (la misma resolución que la lista de ventas).
    quien = {}
    for p in del_mes:
        quien.setdefault(p.email_vendedor, normalizar_nombre(resolver_nombre_closer(p.email_vendedor)))

    def suma(lista, nombres):
        return sum(p.monto or 0 for p in lista if quien.get(p.email_vendedor) in nombres)

    activos = User.query.filter(User.is_active.is_(True)).all()
    closers = [u for u in activos if u.tiene_rol('closer')]
    fijos = {normalizar_nombre(u.username): u for u in activos if normalizar_nombre(u.username) in SIEMPRE_EN_WINS}
    ranking = []
    for u in closers:
        clave = normalizar_nombre(u.username)
        if clave in SIEMPRE_EN_WINS or any(clave in otras for k, otras in SIEMPRE_EN_WINS.items() if k in fijos):
            continue
        hoy_v, mes_v = suma(pagos, {clave}), suma(del_mes, {clave})
        # Los closers del equipo (los del selector de la dirección) aunque vayan en cero; quien vendió este mes, siempre.
        del_equipo = u.es_visible_a_direccion and ComercialService.comparable(u.username)
        if del_equipo or hoy_v or mes_v:
            ranking.append({'nombre': u.username, 'v': round(hoy_v), 'texto': _plata(hoy_v), 'mes': round(mes_v), 'mes_texto': _plata(mes_v)})
    for clave, u in fijos.items():
        nombres = set(SIEMPRE_EN_WINS[clave])
        hoy_v, mes_v = suma(pagos, nombres), suma(del_mes, nombres)
        ranking.append({'nombre': u.username, 'v': round(hoy_v), 'texto': _plata(hoy_v), 'mes': round(mes_v), 'mes_texto': _plata(mes_v)})
    ranking.sort(key=lambda r: (-r['mes'], -r['v'], r['nombre']))

    ids_closers = [u.id for u in closers]
    faltan = (Appointment.query.filter(
        Appointment.closer_id.in_(ids_closers), Appointment.start_time >= ahora_utc, Appointment.start_time < fin,
        or_(Appointment.result.is_(None), Appointment.result.notin_(RESULTADOS_NO_VIGENTES)))
        .order_by(Appointment.start_time).all()) if ids_closers else []
    proxima = None
    if faltan:
        p = faltan[0]
        nombre = next((u.username for u in closers if u.id == p.closer_id), '')
        hora = p.start_time.replace(tzinfo=utc).astimezone(zona).strftime('%H:%M')
        proxima = f'{hora} · {nombre.split(" ")[0]}' if nombre else hora
    return {
        'cash': _plata(cash), 'ventas': len(pagos) - senas, 'senas': senas,
        'ranking': ranking[:7], 'llamadas': len(faltan), 'proxima': proxima,
        'mes': {'cash': _plata(cash_mes), 'n': round(cash_mes), 'antes': round(cash_antes), 'antes_texto': _plata(cash_antes),
                'dia': antes.day, 'mes_antes': MESES[antes.month - 1], 'mes_nombre': MESES_LARGOS[ahora.month - 1]},
    }


def _nueva(appt):
    """Si la agenda es una agenda nueva de verdad (no reagenda, 2ª llamada, sesión adicional ni pase de triage)."""
    p = appt.agenda_payload or {}
    return not p.get('reprogramada_desde') and p.get('llamada') != 'segunda' and not p.get('pase_triage') and not p.get('sesion_adicional_de')


# Una persona que ya tenía agenda en estos días antes cuenta el día de la primera (comercial_agendas.REAGENDA_DIAS).
REAGENDA_DIAS = 60


def _nuevas(inicio, fin):
    """Las agendas nuevas creadas en [inicio, fin) (UTC naive), contadas como en los números de Dirección (Revisar,
    Analizar; ADR-W115 y agendas_vigentes), no solo por las marcas de la agenda (`_nueva`):

    - sin el marcador que deja cualificar un lead en el mazo del setter (`no_es_marcador`): no es una reserva;
    - sin las filas que no cuentan (`agendas_vigentes.vigentes`): la reemplazada por una reagenda y la repetida en el
      mismo horario;
    - una persona que ya tenía agenda (cita o fila del tablero) en los `REAGENDA_DIAS` anteriores a ese día no suma: es
      una reagenda que la sincronización creó sin la marca;
    - una persona suma una sola vez por día.

    Antes contaba cada cita con `agenda_payload` sin esas marcas, y un día con reagendas o cualificados sumaba de más."""
    from app.models import Appointment, FinancialAgenda
    from app.services.agendas_vigentes import persona_de, vigentes
    from app.services.comercial_cruces import no_es_marcador

    zona = ZoneInfo(ZONA_EQUIPO)
    citas = Appointment.query.filter(Appointment.created_at >= inicio, Appointment.created_at < fin,
                                     Appointment.agenda_payload.isnot(None), no_es_marcador()) \
        .order_by(Appointment.created_at, Appointment.id).all()
    citas = vigentes([a for a in citas if _nueva(a)])
    if not citas:
        return []

    # Cuándo tuvo agenda antes cada persona (desde REAGENDA_DIAS antes del primer día hasta el fin).
    desde = inicio - timedelta(days=REAGENDA_DIAS)
    uuids = {a.person_uuid for a in citas if a.person_uuid}
    clientes = {a.client_id for a in citas if not a.person_uuid and a.client_id}
    previas = defaultdict(list)
    filas = Appointment.query.filter(
        or_(Appointment.person_uuid.in_(uuids or ['']),
            and_(Appointment.person_uuid.is_(None), Appointment.client_id.in_(clientes or [0]))),
        Appointment.created_at >= desde, Appointment.created_at < fin, no_es_marcador(),
    ).with_entities(Appointment.person_uuid, Appointment.client_id, Appointment.created_at).all()
    for uuid, cliente, creada in filas:
        previas[('p', uuid) if uuid else ('c', cliente)].append(creada)
    if uuids:
        for uuid, creada in FinancialAgenda.query.filter(
                FinancialAgenda.person_uuid.in_(uuids), FinancialAgenda.created_at >= desde,
                FinancialAgenda.created_at < fin, FinancialAgenda.duplicada_de_id.is_(None),
        ).with_entities(FinancialAgenda.person_uuid, FinancialAgenda.created_at).all():
            previas[('p', uuid)].append(creada)

    vistas, nuevas = set(), []
    for a in citas:
        persona = persona_de(a)
        dia = a.created_at.replace(tzinfo=ZoneInfo('UTC')).astimezone(zona).date()
        ini_dia, _ = _limites(dia, zona)
        if (persona, dia) in vistas or any(ini_dia - timedelta(days=REAGENDA_DIAS) <= c < ini_dia for c in previas[persona]):
            continue
        vistas.add((persona, dia))
        nuevas.append(a)
    return nuevas


def _quien(appt, setters):
    if appt.setter_id and appt.setter_id in setters:
        return setters[appt.setter_id], 'setter'
    tipo = (appt.agenda_payload or {}).get('funnel_tipo')
    return FUNNELS.get(tipo) or 'Otra fuente', 'funnel'


def _agendas(inicio, ahora_utc):
    from app.models import User

    hoy = _nuevas(inicio, ahora_utc)
    ayer = len(_nuevas(inicio - timedelta(days=1), ahora_utc - timedelta(days=1)))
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
    `created_at` contadas con `_nuevas`. Hoy cuenta hasta ahora. Cada día
    trae el total, de setters / de funnels y el ranking de quién las trajo (solo quien trajo alguna). Hasta 62 días."""
    from app.models import User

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
    citas = _nuevas(inicio, fin)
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
