"""«Pasar» el lead a otro closer desde la cabecera de la ficha: quién está libre A LA HORA DE LA LLAMADA.

Pedido de Mario (04/12/2026): el desplegable decía «Libre» por no tener agendas hoy en Work, y al pasarlo
Work lo frenaba porque el closer tenía ocupado ese horario en su Google Calendar. Ahora cada closer dice
Libre u Ocupado leyendo lo mismo que mira el pase (`manual.verificar_horario`): sus agendas de Work y su
Google Calendar, en la ventana de esta llamada. Sin bloquear a nadie: es solo para mostrar.

Si igual se lo pasa a uno ocupado, la ficha pide que ese closer haya confirmado que puede
(`reasignar` con `forzar` y `confirmado`): queda anotado y el evento se crea en su calendario igual.
"""
from datetime import datetime, timedelta

from app.services.ficha_vocabulario import closers_disponibles

LIBRE, OCUPADO, SIN_CALENDARIO = 'libre', 'ocupado', 'sin_calendario'


def _estado(appt, closer_id, ini, fin):
    from app.agendas_v2 import operacion, servicio
    from app.agendas_v2.manual import _sin_la_propia
    from app.models import Appointment

    propia = appt if appt.closer_id == closer_id else None
    franjas = servicio._franjas_frescas(closer_id, ini, fin)
    franjas = _sin_la_propia(franjas, propia)
    if franjas and any(a < fin and ini < b for a, b in franjas):
        return OCUPADO
    otras = Appointment.query.filter(
        Appointment.closer_id == closer_id,
        Appointment.id != appt.id,
        Appointment.start_time < servicio.ms_a_dt(fin),
        Appointment.start_time >= servicio.ms_a_dt(ini) - timedelta(hours=4),
        *operacion.filtro_vigente(),
    ).all()
    if any(servicio.dt_a_ms(a.start_time) + servicio._bloque_min(a) * 60000 > ini for a in otras):
        return OCUPADO
    return LIBRE if franjas is not None else SIN_CALENDARIO


def disponibilidad(appt, datos=None, usuario=None):
    """{'closers': [{id, nombre, pista, estado}]}: la lista del desplegable con el estado a la hora de la
    llamada. Una llamada que ya pasó (o sin hora) deja la pista de siempre, sin estado."""
    from app.agendas_v2.manual import _ventana

    closers = closers_disponibles()
    triage = _triage(appt)
    if not appt.start_time or appt.start_time <= datetime.utcnow():
        return {'closers': closers, 'triage': triage}
    ini, fin = _ventana(appt.start_time, appt.agenda_payload or {})
    for c in closers:
        c['estado'] = _estado(appt, c['id'], ini, fin)
        c['pista'] = {LIBRE: 'Libre', OCUPADO: 'Ocupado a esa hora',
                      SIN_CALENDARIO: 'Sin calendario conectado'}[c['estado']]
    return {'closers': closers, 'triage': triage}


def _triage(appt):
    """Las personas del triage del reparto, cada una Libre u Ocupada a la hora de la llamada (si no pasó)."""
    from app.agendas_v2 import a_triage

    try:
        filas = a_triage.candidatas(appt) if appt.start_time else []
    except Exception:  # noqa: BLE001
        return []
    futura = bool(appt.start_time) and appt.start_time > datetime.utcnow()
    salida = []
    for u, libre in sorted(filas, key=lambda f: f[0].username.lower()):
        estado = (LIBRE if libre else OCUPADO) if futura else None
        salida.append({'id': u.id, 'nombre': u.username, 'estado': estado,
                       'pista': {LIBRE: 'Libre', OCUPADO: 'Ocupada a esa hora'}.get(estado, 'Triage')})
    return salida
