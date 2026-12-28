"""Los huecos de Sales Maximization (ADR-W694): las horas en que una persona está disponible para que le agenden y no
tiene ninguna llamada. No se guardan: salen del horario de Disponibilidad menos las llamadas, así que al entrar una
agenda el hueco se achica solo.

Cuentan como ocupado sus llamadas (sin las canceladas ni reprogramadas) y lo que Leadership le bloquea. Su Google
Calendar no se consulta: una lectura por persona haría lento el calendario del equipo.
"""
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import or_
from sqlalchemy.orm import load_only

from app.models import Appointment
from app.agendas_v2 import leadership, operacion, servicio
from app.agendas_v2.nucleo.catalogos import TZ_DEF, a_min
from app.agendas_v2.nucleo.normalizar import franjas

MINIMO_MS = 20 * 60000  # un hueco más corto no alcanza para trabajar
SE_CAYO = ('cancelado', 'cancelada', 'reagendado', 'reagendada')


def personas_por_usuario():
    """{user_id: persona de Team} de las cuentas activas que tienen algún horario cargado."""
    d = servicio.colecciones()
    personas = {p['id']: p for p in d['personas']}
    salida = {}
    for pid, uid in servicio._usuarios_de_personas(d).items():
        p = personas[pid]
        if any(franjas(p.get('horario'), dia) for dia in range(7)):
            salida.setdefault(uid, p)
    return salida


def _horario_en_ms(persona, desde, hasta):
    """Las franjas de su horario semanal que caen entre desde y hasta, en su zona."""
    zona = ZoneInfo(persona.get('tz') or TZ_DEF)
    dia = datetime.fromtimestamp(desde / 1000, zona).date()
    ultimo = datetime.fromtimestamp(hasta / 1000, zona).date()
    salida = []
    while dia <= ultimo:
        base = datetime(dia.year, dia.month, dia.day)
        for r in franjas(persona.get('horario'), (dia.weekday() + 1) % 7):
            a, b = (int((base + timedelta(minutes=a_min(h))).replace(tzinfo=zona).timestamp() * 1000) for h in r[:2])
            a, b = max(a, desde), min(b, hasta)
            if a < b:
                salida.append([a, b])
        dia += timedelta(days=1)
    return servicio.unir_franjas(salida)


def _llamadas(user_ids, desde, hasta):
    """{user_id: [[inicio, fin]]} de lo que le ocupan sus llamadas."""
    filas = (Appointment.query.options(load_only(Appointment.id, Appointment.closer_id, Appointment.start_time,
                                                 Appointment.closer_result, Appointment.agenda_payload))
             .filter(Appointment.closer_id.in_(user_ids),
                     Appointment.start_time >= servicio.ms_a_dt(desde) - timedelta(hours=4),
                     Appointment.start_time < servicio.ms_a_dt(hasta),
                     or_(Appointment.result.is_(None), Appointment.result.notin_(operacion.RESULTADOS_NO_VIGENTES))))
    salida = {}
    for a in filas:
        if (a.closer_result or '').strip().lower() in SE_CAYO:
            continue
        inicio = servicio.dt_a_ms(a.start_time)
        salida.setdefault(a.closer_id, []).append([inicio, inicio + servicio._bloque_min(a) * 60000])
    return salida


def _restar(libres, ocupado):
    """Lo que queda de `libres` sin lo ocupado."""
    for a, b in ocupado:
        libres = [t for x, y in libres for t in ([x, min(y, a)], [max(x, b), y]) if t[0] < t[1]]
    return libres


def bloques(user_ids, desde, hasta, personas=None):
    """{user_id: [[inicio, fin]]} (ms) de los huecos de cada persona entre desde y hasta."""
    personas = personas_por_usuario() if personas is None else personas
    quienes = [u for u in user_ids if u in personas]
    if not quienes:
        return {}
    llamadas = _llamadas(quienes, desde, hasta)
    salida = {}
    for uid in quienes:
        ocupado = llamadas.get(uid, []) + [list(f) for f in leadership.franjas(uid, desde, hasta)]
        libres = _restar(_horario_en_ms(personas[uid], desde, hasta), ocupado)
        salida[uid] = [t for t in libres if t[1] - t[0] >= MINIMO_MS]
    return salida
