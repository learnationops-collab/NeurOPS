"""Lo que el Meet del taller deja solo (ADR-W556): la grabación y el show up.

El taller se da en la reunión fija de Mario (`evento.meet_url`). Gemini deja la nota y la grabación en su Drive y
`notas_meet` las trae; la de cada taller es la nota «Clase» que empieza más cerca de `inicio_at`. El show up sale
de la asistencia que guarda Meet (conferenceRecords, 30 días), con la autorización aparte `ASISTENCIA` de la
cuenta dueña de la reunión. Ninguno pisa lo que alguien cargó a mano.
"""
import logging
from datetime import datetime, timedelta

from googleapiclient.discovery import build

from app import db
from app.models import MeetingNote, WorkshopEvent
from app.services import workshop_grabaciones_service
from app.services.google_aparte import ASISTENCIA, SinConexion
from app.services.meet_config import codigo_de

logger = logging.getLogger(__name__)

ANTES, DESPUES = timedelta(hours=1), timedelta(hours=3)
DIAS_ATRAS = 25  # Meet guarda la asistencia 30 días


def _nota_clase(evento):
    notas = (MeetingNote.query
             .filter(MeetingNote.meeting_at.between(evento.inicio_at - ANTES, evento.inicio_at + DESPUES),
                     MeetingNote.recording_url.isnot(None))
             .all())
    clases = [n for n in notas if 'clase' in f'{n.kind or ""} {n.title or ""}'.lower()]
    return min(clases, key=lambda n: abs(n.meeting_at - evento.inicio_at)) if clases else None


def grabacion(evento):
    """Carga `grabacion_url` desde la nota del taller. True si la cargó."""
    if evento.grabacion_url or not evento.inicio_at:
        return False
    nota = _nota_clase(evento)
    if not nota:
        return False
    try:
        evento.grabacion_url = workshop_grabaciones_service.normalizar_url(nota.recording_url)
    except workshop_grabaciones_service.UrlInvalida as e:
        logger.warning(f'[WORKSHOP_MEET] Grabación de la nota {nota.id} no sirve: {e}')
        return False
    return True


def _iso(dt):
    return dt.replace(microsecond=0).isoformat() + 'Z'


def asistentes(evento, meet=None):
    """Personas distintas que entraron a la reunión del taller, menos el anfitrión. None si no se puede saber."""
    codigo = codigo_de(evento.meet_url)
    if not codigo or not evento.inicio_at:
        return None
    meet = meet or build('meet', 'v2', credentials=ASISTENCIA.credenciales(), cache_discovery=False)
    filtro = (f'space.meeting_code = "{codigo}" AND start_time >= "{_iso(evento.inicio_at - ANTES)}" '
              f'AND start_time <= "{_iso(evento.inicio_at + DESPUES)}"')
    registros = meet.conferenceRecords().list(filter=filtro).execute().get('conferenceRecords', [])
    if not registros:
        return None
    personas = set()
    for r in registros:
        pagina = None
        while True:
            resp = meet.conferenceRecords().participants().list(parent=r['name'], pageSize=250,
                                                                pageToken=pagina).execute()
            for p in resp.get('participants', []):
                quien = p.get('signedinUser') or p.get('anonymousUser') or p.get('phoneUser') or {}
                personas.add(quien.get('user') or (quien.get('displayName') or '').strip().lower() or p['name'])
            pagina = resp.get('nextPageToken')
            if not pagina:
                break
    return max(len(personas) - 1, 0)


def completar(ahora=None):
    """Grabación y show up de los talleres de los últimos DIAS_ATRAS días que ya terminaron. Nunca lanza."""
    ahora = ahora or datetime.utcnow()
    eventos = (WorkshopEvent.query
               .filter(WorkshopEvent.inicio_at.between(ahora - timedelta(days=DIAS_ATRAS), ahora - DESPUES))
               .all())
    salida = {'grabaciones': 0, 'show_up': 0}
    meet = None
    for e in eventos:
        salida['grabaciones'] += grabacion(e)
        if e.show_up:
            continue
        try:
            meet = meet or build('meet', 'v2', credentials=ASISTENCIA.credenciales(), cache_discovery=False)
            n = asistentes(e, meet)
        except SinConexion:
            continue
        except Exception as ex:  # noqa: BLE001  (un taller sin datos no frena a los otros)
            logger.error(f'[WORKSHOP_MEET] Asistencia del taller {e.id}: {ex}')
            continue
        if n:
            e.show_up = n
            salida['show_up'] += 1
    db.session.commit()
    return salida
