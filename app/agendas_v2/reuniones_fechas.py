"""Las fechas de las reuniones del equipo («🎥 Team Meetings» de team@, ADR-W134), una por una.

Las usan la Agenda de la Academia (las de cada persona, `de_persona`) y Learnito, que anuncia las grupales en el
canal de su equipo antes de empezar (`reuniones_learnito/anuncios.py`). Caché en memoria de 2 minutos por rango.
"""
import time
from datetime import timezone

from app.agendas_v2 import reuniones_equipo

CACHE_S = 120
_CACHE = {}
# Los dos dominios propios son la misma persona: el calendario invita con uno y la cuenta puede ser del otro.
DOMINIOS_PROPIOS = ('thelearnation.com', 'neurocogniciones.com')


def _z(dt):
    dt = dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).replace(microsecond=0).isoformat().replace('+00:00', 'Z')


def _ms(iso):
    from datetime import datetime
    return int(datetime.fromisoformat(iso).timestamp() * 1000)


def _fecha(e):
    invitados = sorted({(g.get('email') or '').lower() for g in e.get('attendees') or []
                        if g.get('email') and not g['email'].endswith('calendar.google.com')
                        and g.get('responseStatus') != 'declined'})
    return {
        'id': e['id'],
        'serie': (e.get('recurringEventId') or e['id']).split('_R')[0],
        'titulo': (e.get('summary') or 'Reunión').strip()[:200],
        'inicio': _ms(e['start']['dateTime']),
        'fin': _ms(e['end']['dateTime']),
        'invitados': invitados,
        'meet': e.get('hangoutLink') or e.get('conferenceUrl'),
    }


def fechas(desde, hasta):
    """[{id, serie, titulo, inicio, fin (ms), invitados, meet}] entre dos datetime con zona, o None si no se pudo
    leer el calendario."""
    clave = (_z(desde), _z(hasta))
    guardado = _CACHE.get(clave)
    if guardado and time.time() - guardado[0] < CACHE_S:
        return guardado[1]
    cal = reuniones_equipo.calendario()
    s, _uid = reuniones_equipo._servicio(cal=cal)
    if not s:
        return None
    items, pagina = [], None
    while True:
        r = s.events().list(calendarId=cal, timeMin=clave[0], timeMax=clave[1], singleEvents=True,
                            orderBy='startTime', maxResults=250, pageToken=pagina).execute()
        items += r.get('items') or []
        pagina = r.get('nextPageToken')
        if not pagina:
            break
    out = [_fecha(e) for e in items
           if e.get('status') != 'cancelled' and 'dateTime' in (e.get('start') or {})]
    if len(_CACHE) > 50:
        _CACHE.clear()
    _CACHE[clave] = (time.time(), out)
    return out


def es_invitado(email, invitados):
    """¿Ese email está entre los invitados? Con los dos dominios propios como la misma persona."""
    email = (email or '').strip().lower()
    if email in invitados:
        return True
    local, _, dominio = email.partition('@')
    return dominio in DOMINIOS_PROPIOS and any(f'{local}@{d}' in invitados for d in DOMINIOS_PROPIOS)


def de_persona(email, desde, hasta):
    """Las fechas a las que está invitado, o None si no se pudo leer el calendario."""
    lista = fechas(desde, hasta)
    if lista is None:
        return None
    return [f for f in lista if es_invitado(email, f['invitados'])]
