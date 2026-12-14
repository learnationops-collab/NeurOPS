"""Un lead A o B puede tomar el horario de una agenda C o D (docs/pendientes_santi_reunion_26_10.md §1).

El evento de una C/D se crea «Disponible» en el Google del closer (operacion.crear_evento; las viejas,
scripts/cd_disponibles.py): el closer ve qué horarios puede soltar y Google no los cuenta como ocupados.
En Work la C/D sigue ocupando su horario (servicio.sigue_en_google), salvo para un lead A/B: para él, la
que empieza dentro de más de ANTELACION cuenta como libre, y si su evento no está «Disponible» (uno de
Calendly) se descuenta solo si es lo único que ocupa ese rato (un evento propio del closer la sigue
bloqueando). Una Momentum de la Academia también va por encima de las C/D (api/external/agenda.py). Si el lead la toma, la C/D sigue en pie marcada `desplazada_por_id` y se le avisa al closer
para que la reagende. Un C o D no desplaza a nadie, y una agenda sin segmento no se desplaza.

Apagado desde el 14/12/2026 (ADR-W579, Mario: «si ya tiene un horario que siga guardado y que escoja otro el
nuevo lead»): con TOMA_HORARIOS en False nadie toma el horario de otro (ni un A/B ni una Momentum) y los
eventos nuevos nacen ocupados. Las C/D de antes siguen «Disponible» en Google y bloquean igual en Work
(desplazable, servicio.sigue_en_google).
"""

import logging
import time
from datetime import datetime, timedelta, timezone

from app import db

logger = logging.getLogger(__name__)


TOMA_HORARIOS = False  # ADR-W579
QUE_DESPLAZAN = ('A', 'B')
DESPLAZABLES = ('C', 'D')
MOMENTUM = 'Momentum'  # origen de la Momentum (api/external/agenda.ORIGEN_MOMENTUM)
ANTELACION = timedelta(hours=2)
CACHE_S = 120

# {user_id: (vence (monotonic), desde_ms, hasta_ms, eventos)}: lo leído de Google por closer.
_cache = {}


def _ms(dt):
    return int(dt.replace(tzinfo=timezone.utc).timestamp() * 1000)


def _dt(ms):
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).replace(tzinfo=None)


def desplaza(seg):
    """¿Ese lead (el segmento de nucleo/segmento.py, o None) puede tomar el horario de un C/D?"""
    return TOMA_HORARIOS and bool(seg) and seg.get('segmento') in QUE_DESPLAZAN


def desplazable(appt):
    """¿Un lead A/B puede tomar el horario de esa agenda? Una C/D de un closer, salvo la que pasó el triage
    (ya la aprobaron), la llamada del propio triage (sus llamadas son C/D por diseño) y la Momentum: es una
    sesión del closer con su alumno y nunca va al triage, aunque el alumno tenga el segmento C/D de cuando
    era lead."""
    from app.models.user import ROLE_TRIAGE

    return (appt.segmento in DESPLAZABLES and not appt.agenda_triage_id and appt.origin != MOMENTUM
            and not (appt.closer and appt.closer.role == ROLE_TRIAGE))


def _eventos(user_id, desde, hasta):
    from app.services.google_service import GoogleService

    ahora = time.monotonic()
    guardado = _cache.get(user_id)
    if guardado and guardado[0] > ahora and guardado[1] <= desde and guardado[2] >= hasta:
        return guardado[3]
    eventos = GoogleService.eventos_para_traza(user_id, _dt(desde), _dt(hasta))
    if eventos is None:
        return None
    if len(_cache) > 500:
        _cache.clear()
    _cache[user_id] = (ahora + CACHE_S, desde, hasta, eventos)
    return eventos


def _ocupa_solo(appt, eventos, inicio, fin):
    """¿El evento de esa agenda es lo único que ocupa [inicio, fin) en el Google del closer?"""
    propios = {appt.calendar_evento_id, appt.google_event_id} - {None}
    for e in eventos:
        if e['id'] in propios or e['estado'] == 'cancelled' or e['disponible']:
            continue
        if any(i['propio'] and i['respuesta'] == 'declined' for i in e['invitados']):
            continue
        if e['inicio'] is None or e['fin'] is None:
            return False
        if e['inicio'] < fin and inicio < e['fin']:
            return False
    return True


def libres(elegibles, ahora):
    """{user_id: [(appointment_id, inicio, fin)]} (ms) de las agendas C/D que un lead A/B puede tomar,
    de los closers elegibles ({persona_id: user_id}). Un closer cuyo Google no se pudo leer no libera nada."""
    from app.agendas_v2 import operacion
    from app.agendas_v2.servicio import _bloque_min
    from app.models import Appointment

    usuarios = set((elegibles or {}).values())
    if not TOMA_HORARIOS or not usuarios:
        return {}
    filas = Appointment.query.filter(
        Appointment.closer_id.in_(list(usuarios)),
        Appointment.segmento.in_(DESPLAZABLES),
        Appointment.desplazada_por_id.is_(None),
        Appointment.start_time >= _dt(ahora) + ANTELACION,
        *operacion.filtro_vigente(),
    ).all()
    por_closer = {}
    for a in filter(desplazable, filas):
        inicio = _ms(a.start_time)
        por_closer.setdefault(a.closer_id, []).append((a, inicio, inicio + _bloque_min(a) * 60000))
    out = {}
    for user_id, citas in por_closer.items():
        eventos = _eventos(user_id, min(c[1] for c in citas), max(c[2] for c in citas))
        if eventos is None:
            continue
        out[user_id] = [(a.id, ini, fin) for a, ini, fin in citas if _ocupa_solo(a, eventos, ini, fin)]
    return out


def restar(franjas, huecos):
    """Las franjas [(inicio, fin)] sin los tramos de `huecos` [(_, inicio, fin)]."""
    out = list(franjas)
    for _, h0, h1 in huecos:
        nuevo = []
        for a, b in out:
            if b <= h0 or h1 <= a:
                nuevo.append((a, b))
                continue
            if a < h0:
                nuevo.append((a, h0))
            if h1 < b:
                nuevo.append((h1, b))
        out = nuevo
    return out


def que_pisa(huecos, inicio, fin):
    """Ids de las agendas libres que se cruzan con [inicio, fin) (ms)."""
    return [i for i, a, b in huecos if a < fin and inicio < b]


def marcar(appt, ids):
    """La agenda `appt` (de un lead A/B o una Momentum) tomó el horario de esas agendas C/D: quedan marcadas.
    No hace commit. Después del commit, pasar_al_triage."""
    from app.models import Appointment

    for a in Appointment.query.filter(Appointment.id.in_(list(ids))).all():
        a.desplazada_por_id = appt.id


def _motivo(a, appt):
    nuevo = (appt.client.full_name if appt.client else None) or 'un lead'
    que = 'su Momentum' if appt.origin == 'Momentum' else f'segmento {appt.segmento or "?"}'
    return f'El horario del {a.start_time.strftime("%d/%m/%Y %H:%M")} UTC con {a.closer.username if a.closer else "el closer"} lo tomó {nuevo} ({que}).'


def pasar_al_triage(appt):
    """Las C/D que desplazó `appt` pasan al triage (a_triage.pasar): a la triage libre a esa hora, que la
    conserva, o a la de menos carga, que la reagenda. Si no se puede (no hay triage), sigue con el closer y
    a él y a los admins les llega el aviso para reagendarla. Hace commit; un error no frena la agenda nueva."""
    from app.agendas_v2 import a_triage
    from app.models import Appointment
    from app.services import avisos_service, lead_log_service

    for a in Appointment.query.filter(Appointment.desplazada_por_id == appt.id).all():
        motivo = _motivo(a, appt)
        try:
            a_triage.pasar(a, None, motivo=motivo)
            continue
        except ValueError as e:
            db.session.rollback()
            logger.warning(f'[DESPLAZAR] La agenda #{a.id} no pasó al triage: {e}')
        except Exception as e:  # noqa: BLE001  (Google o la base: la agenda nueva ya quedó)
            db.session.rollback()
            logger.error(f'[DESPLAZAR] No se pudo pasar la agenda #{a.id} al triage: {e}')
            continue
        nombre = (a.client.full_name if a.client else None) or 'un lead'
        lead_log_service.nota(f'{motivo} Esta agenda (segmento {a.segmento}) sigue en pie: hay que reagendarla.',
                              a.closer_id, appt=a)
        avisos_service.avisar(
            'agenda_desplazada', *avisos_service.destino(['admin'], [a.closer_id]), 'Agenda para reagendar',
            f'{motivo} La agenda de {nombre} ({a.segmento}) sigue en pie: reagendala.',
            'appointment', a.id, person_uuid=a.person_uuid,
        )
        db.session.commit()
