"""El Meet de un taller nuevo, creado por la API de Google Calendar con el título que se elija (ADR-W620).

El evento va al calendario principal de la cuenta que tiene conectada la asistencia de Meet (la de Mario): así esa
cuenta es la dueña de la reunión y al terminar se lee la asistencia exacta (ADR-W614). Esa cuenta tiene que ser
también un usuario de Work con Google Calendar conectado.
"""
import logging
from datetime import timedelta

from app.models import GoogleCalendarToken
from app.models.user import User

logger = logging.getLogger(__name__)

DURACION = timedelta(hours=2)
LARGO_TITULO = 120


class MeetNoCreado(ValueError):
    pass


def _organizador():
    """El usuario de Work cuya cuenta de Google es la de la asistencia de Meet, con su calendario conectado."""
    from app.services.google_aparte import ASISTENCIA
    email = (ASISTENCIA.estado().get('email') or '').strip().lower()
    if not email:
        raise MeetNoCreado('Falta conectar la asistencia de Meet (Integraciones): el Meet se crea en esa cuenta')
    usuario = User.query.filter(User.email.ilike(email)).first()
    if usuario is None or not GoogleCalendarToken.query.filter_by(user_id=usuario.id).first():
        raise MeetNoCreado(f'La cuenta {email} tiene que tener Google Calendar conectado en Work para crear el Meet')
    return usuario


def crear(evento, titulo):
    """Crea el evento con Meet a la hora del taller y le deja el link. No commitea."""
    from app.services.google_service import GoogleService
    titulo = (titulo or '').strip()[:LARGO_TITULO]
    if not titulo:
        raise MeetNoCreado('Falta el título del evento')
    if not evento.inicio_at:
        raise MeetNoCreado('Falta la hora del taller para crear el Meet')
    usuario = _organizador()
    try:
        _, meet = GoogleService.crear_evento_con_meet(usuario.id, evento.inicio_at, evento.inicio_at + DURACION, titulo,
                                                      'Taller en vivo de Learnation.', calendar_id='primary')
    except Exception as error:
        logger.error(f'[TALLER] No se pudo crear el Meet de {evento.date}: {error}')
        raise MeetNoCreado('Google no creó el evento: probá de nuevo o pegá el link del Meet a mano')
    if not meet:
        raise MeetNoCreado('Google creó el evento pero sin Meet: pegá el link a mano')
    evento.meet_url = meet
    return meet
