"""Sesiones que se acuerdan en el Ágora (ADR-W586; en grupo y las que se repiten, ADR-W587): cuando se acepta la propuesta,
la Academia pide acá la reunión. Va al calendario «🎥 Team Meetings» de team@ como una reunión de una sola vez, con Meet de
team@ y notas, transcripción y grabación automáticas, igual que las series del equipo (asegurar_notas). Por estar ahí
aparece sola en la Agenda de cada uno (reuniones_fechas). Acá no se guarda nada: la Academia guarda el event_id.
Las que se repiten (`repetir` = {frecuencia: weekly|weekdays, tz}) son una serie semanal en la zona de quien propuso, así
la hora no se corre con el horario de verano; `asegurar_notas` y Leadership (rituals) la toman como cualquier serie.
"""
import logging
import re
import uuid
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from app.agendas_v2 import organizador, reuniones_equipo, reuniones_fechas
from app.agendas_v2.reuniones_equipo import MARCA_MEET, _codigo

logger = logging.getLogger(__name__)


def _escritor():
    """(service, calendar_id) de team@ con permiso para escribir en Team Meetings. Lanza si no se puede."""
    from app.services.google_service import GoogleService

    uid = organizador._titular()
    if not uid:
        raise RuntimeError(f'{organizador.cuenta()} no está conectada en Work')
    s = GoogleService.get_service(uid)
    cal = reuniones_equipo.calendario()
    if not s or s.calendarList().get(calendarId=cal).execute().get('accessRole') not in ('owner', 'writer'):
        raise RuntimeError(f'{organizador.cuenta()} no puede editar Team Meetings')
    return s, cal


BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']  # weekday() de Python: 0 = lunes


def _horario(inicio, duracion, repetir=None):
    """start/end (y recurrence si se repite). Sin repetir, en UTC; repitiendo, la hora local de la zona de la serie."""
    fin = inicio + timedelta(minutes=duracion)
    if not repetir:
        return {'start': {'dateTime': inicio.isoformat(), 'timeZone': 'UTC'},
                'end': {'dateTime': fin.isoformat(), 'timeZone': 'UTC'}}
    tz = repetir['tz']
    a, b = inicio.astimezone(ZoneInfo(tz)), fin.astimezone(ZoneInfo(tz))
    dias = 'MO,TU,WE,TH,FR' if repetir['frecuencia'] == 'weekdays' else BYDAY[a.weekday()]
    return {'start': {'dateTime': a.replace(tzinfo=None).isoformat(), 'timeZone': tz},
            'end': {'dateTime': b.replace(tzinfo=None).isoformat(), 'timeZone': tz},
            'recurrence': [f'RRULE:FREQ=WEEKLY;BYDAY={dias}']}


def _limpiar_cache():
    reuniones_fechas._CACHE.clear()


def crear(inicio, duracion, titulo, descripcion, invitados, repetir=None):
    """inicio: datetime con zona. → {event_id, calendar_id, meet, notas (bool)}. Lanza si Google no la crea; si solo
    fallan las notas automáticas, la reunión queda igual (notas False)."""
    from app.services.meet_config import activar_artefactos

    s, cal = _escritor()
    cuerpo = {
        'summary': titulo, 'description': descripcion,
        **_horario(inicio, duracion, repetir),
        'attendees': [{'email': e} for e in invitados],
        'guestsCanModify': False,
        'conferenceData': {'createRequest': {'requestId': uuid.uuid4().hex,
                                             'conferenceSolutionKey': {'type': 'hangoutsMeet'}}},
    }
    ev = s.events().insert(calendarId=cal, body=cuerpo, conferenceDataVersion=1, sendUpdates='all').execute()
    meet = ev.get('hangoutLink')
    notas = bool(meet) and activar_artefactos(meet)
    if notas:
        try:
            s.events().patch(calendarId=cal, eventId=ev['id'], sendUpdates='none',
                             body={'extendedProperties': {'private': {MARCA_MEET: _codigo(ev)}}}).execute()
        except Exception as e:  # noqa: BLE001  (la marca solo evita que asegurar_notas la repita)
            logger.warning(f'[SESIONES AGORA] Sin marca de Meet en {ev["id"]}: {e}')
    _limpiar_cache()
    return {'event_id': ev['id'], 'calendar_id': cal, 'meet': meet, 'notas': notas}


def mover(event_id, inicio, duracion, repetir=None):
    """Cambia el horario (de toda la serie, si se repite); el Meet sigue. Google les avisa a los invitados."""
    s, cal = _escritor()
    s.events().patch(calendarId=cal, eventId=event_id, sendUpdates='all', body=_horario(inicio, duracion, repetir)).execute()
    _limpiar_cache()


def borrar(event_id):
    """La cancela; Google les avisa a los invitados. Una serie que ya tuvo fechas se corta hoy (lo pasado queda, con sus
    notas); si no tuvo ninguna, se borra entera. Una que ya no estaba cuenta como borrada."""
    s, cal = _escritor()
    try:
        ev = s.events().get(calendarId=cal, eventId=event_id).execute()
        reglas = ev.get('recurrence') or []
        inicio = datetime.fromisoformat((ev.get('start') or {}).get('dateTime', '').replace('Z', '+00:00') or '2999-01-01T00:00:00+00:00')
        if reglas and inicio < datetime.now(timezone.utc):
            hasta = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
            cortadas = [re.sub(r';UNTIL=[^;]+', '', r) + f';UNTIL={hasta}' if r.startswith('RRULE') else r for r in reglas]
            s.events().patch(calendarId=cal, eventId=event_id, sendUpdates='all', body={'recurrence': cortadas}).execute()
            _limpiar_cache()
            return
        s.events().delete(calendarId=cal, eventId=event_id, sendUpdates='all').execute()
    except Exception as e:  # noqa: BLE001
        if 'deleted' not in str(e).lower() and '404' not in str(e) and '410' not in str(e):
            raise
    _limpiar_cache()
