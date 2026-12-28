"""El triage confirma todas las agendas de los closers (ADR-W194, extendido a todo el rol en ADR-W200).

En Confirmaciones del mazo, cada cuenta ve solo sus agendas (`closer_id`). Quien tiene el rol triage ve todas las
agendas con closer, confirmadas o no: las confirmadas quedan en su columna «Confirmado», así ve todo lo del día. El
closer las sigue viendo en su tablero y puede confirmarlas él como respaldo.

Las Momentum de otros closers no entran (ADR-W202): son sesiones del closer con su alumno, las confirma él. Se
reconocen por el origen: 'Momentum' (Academia y manual) y 'momentum-sessions' (el link de Agendas 2.0).
"""
from datetime import timedelta

from sqlalchemy import func, or_

from app.models import Appointment, User


def confirma_por_todos(usuario):
    return bool(usuario and usuario.tiene_rol('triage'))


def triage_id():
    """Quien confirma las agendas del equipo (hoy, Dari), o None."""
    fila = User.query.filter(User.role == 'triage', User.is_active.is_(True)).order_by(User.id).first()
    return fila.id if fila else None


def _no_es_momentum():
    return or_(Appointment.origin.is_(None), ~func.lower(Appointment.origin).like('%momentum%'))


def acotar(query, usuario):
    """El filtro de Confirmaciones de `usuario`: sus agendas o, si es triage, todas las que tienen closer menos las
    Momentum de otros. Recibe la consulta ya filtrada por fecha y estado."""
    if not confirma_por_todos(usuario):
        return query.filter(Appointment.closer_id == usuario.id)
    return query.filter(Appointment.closer_id.isnot(None),
                        or_(Appointment.closer_id == usuario.id, _no_es_momentum()))


# --- «Ya pasaron» (ADR-W580) -------------------------------------------------------------------------------
# Pasada la hora, la llamada de un closer sale del tablero de Confirmar del triage y va a «Ya pasaron», aparte:
# quien confirmó sabe si el lead no vino, canceló o reagendó y por qué, y lo marca desde Confirmación. El closer
# sigue reportando la suya y ve ese motivo en la ficha. Se miran DIAS_PASADAS para atrás.
DIAS_PASADAS = 14
_CERRADAS = ('Cancelado', 'Cancelada', 'Reagendado', 'Reagendada')


def sin_pasadas_de_otros(query, usuario, ahora):
    """El tablero de Confirmar del triage sin las llamadas de otros closers cuya hora ya pasó."""
    if not confirma_por_todos(usuario):
        return query
    return query.filter(or_(Appointment.closer_id == usuario.id, Appointment.start_time > ahora))


def pasadas_de_closers(usuario, ahora):
    """Las llamadas de otros closers que ya pasaron y nadie reportó, de los últimos DIAS_PASADAS días."""
    return Appointment.query.filter(
        Appointment.closer_id.isnot(None), Appointment.closer_id != usuario.id, _no_es_momentum(),
        Appointment.start_time <= ahora, Appointment.start_time >= ahora - timedelta(days=DIAS_PASADAS),
        Appointment.closer_processed == False,  # noqa: E712
        or_(Appointment.closer_result.in_(('Pendiente', '')), Appointment.closer_result.is_(None)),
        or_(Appointment.result.notin_(_CERRADAS), Appointment.result.is_(None), Appointment.result == ''))
