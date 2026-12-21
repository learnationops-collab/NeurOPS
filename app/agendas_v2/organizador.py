"""Las Momentum las organiza team@ (ADR-W127): el evento se crea en un calendario de team@ y se invita al
closer y al alumno. Así la reunión es de team@ y Gemini deja sus notas en el Drive de team@, el que Work lee
(app/services/notas_meet/). Con la cuenta propia del closer (Gmail personal, o una de Workspace sin conectar)
las notas no llegaban: de las 8 Momentum al 09/11/2026, ninguna tenía nota.

Work no tiene un token propio de team@: usa el de cualquier persona de fulfillment que conectó esa cuenta
para sus sesiones (sched_perfiles.datos.academia.cuenta). El calendario («Momentum · closers») se crea una
vez y su id queda en `integrations` (clave CLAVE). Si no hay nadie con team@ conectado, la Momentum se crea
como antes, en el calendario de ventas del closer.

La agenda guarda `agenda_payload.organizador = {cuenta, calendar_id}`: con eso, mover o borrar el evento
usa la cuenta de team@ (`dueno`) y no la del closer, que solo es invitado.
"""
import logging
import os

from app import db

logger = logging.getLogger(__name__)

CLAVE = 'momentum_calendario'
NOMBRE_CALENDARIO = 'Momentum · closers'
ZONA = 'America/La_Paz'


def cuenta():
    return (os.environ.get('MOMENTUM_ORGANIZADOR') or 'team@thelearnation.com').strip().lower()


def _titular():
    """El id de un usuario de Work con team@ conectado y vigente, o None."""
    from app.agendas_v2.modelos import SchedPerfil
    from app.models import GoogleCalendarToken

    for perfil in SchedPerfil.query.all():
        datos = perfil.datos if isinstance(perfil.datos, dict) else {}
        if ((datos.get('academia') or {}).get('cuenta') or '').lower() != cuenta():
            continue
        token = GoogleCalendarToken.query.filter_by(user_id=perfil.user_id).first()
        if token and not token.vencido_en:
            return perfil.user_id
    return None


def cuenta_equipo():
    """(user_id, calendar_id) para crear una Momentum como team@, o None (sin team@ conectado o Google falla)."""
    from app.models import Integration
    from app.services.google_service import GoogleService

    user_id = _titular()
    if not user_id:
        logger.warning(f'[MOMENTUM] Nadie tiene {cuenta()} conectado: la Momentum va al calendario del closer')
        return None
    fila = Integration.query.filter_by(key=CLAVE).first()
    calendar_id = ((fila.payload_config or {}) if fila else {}).get('calendar_id')
    if calendar_id:
        return user_id, calendar_id
    try:
        calendar_id = GoogleService.crear_calendario(user_id, NOMBRE_CALENDARIO, ZONA)
    except Exception as e:  # noqa: BLE001
        logger.error(f'[MOMENTUM] No se pudo crear el calendario de las Momentum en {cuenta()}: {e}')
        return None
    if fila is None:
        fila = Integration(key=CLAVE, name='Calendario de las Momentum (team@)', payload_config={})
        db.session.add(fila)
    fila.payload_config = {'calendar_id': calendar_id, 'cuenta': cuenta()}
    db.session.flush()
    return user_id, calendar_id


def dueno(appt):
    """(user_id, calendar_id) de quien tiene el evento de la agenda: team@ si la organiza, si no su closer."""
    organizador = (appt.agenda_payload or {}).get('organizador') if appt else None
    if organizador and organizador.get('calendar_id'):
        user_id = _titular()
        if user_id:
            return user_id, organizador['calendar_id']
        logger.warning(f'[MOMENTUM] Agenda #{appt.id}: su evento es de {cuenta()} y nadie la tiene conectada')
    return appt.closer_id, appt.calendar_id


def borrar_evento(appt, avisar=False):
    """Borra el evento de la agenda con la cuenta de su dueño."""
    from app.services.google_service import GoogleService

    user_id, calendar_id = dueno(appt)
    return GoogleService.delete_event(user_id, appt.google_event_id, calendar_id, avisar=avisar)


# --- Llamadas de venta que organiza team@ (ADR-W450, ADR-W478) ---------------------------------------------
# Las de todo closer y triage: su llamada se crea como una Momentum (team@ organiza e invita al closer y al lead),
# así sale con grabación, transcripción y notas de Gemini en el Drive de team@, aunque su cuenta sea un Gmail.
# Cada closer tiene su calendario dentro de team@ («Llamadas · nombre»), el que se comparte con los setters.
ROLES_LLAMADAS = ('closer', 'triage')


def invitado(user):
    """A quién invita team@ por `user` (closer o staff): su calendario de destino si eligió uno que no es el
    principal (Google lo deja como invitado y el evento cae ahí), si no su correo (ADR-W566). Con el correo,
    la invitación iba a su calendario principal (Marlon, 12/12/2026)."""
    from app.models import GoogleCalendarToken

    if not user:
        return None
    t = GoogleCalendarToken.query.filter_by(user_id=user.id).first()
    cal = ((t.google_calendar_id if t else '') or '').strip().lower()
    email = (user.email or '').strip().lower()
    # Con team@ conectada como su cuenta (sesiones de la Academia), su calendario de destino es de team@ y la
    # persona quedaría sin invitar: ahí va su correo. La cuenta conectada puede no ser la de Work (Mario).
    con_equipo = _con_equipo(user.id)
    return cal if not con_equipo and cal != 'primary' and '@' in cal and cal != email else (email or None)


def _con_equipo(user_id):
    """¿Tiene team@ conectada como su cuenta de Google (sesiones de la Academia)?"""
    from app.agendas_v2.modelos import SchedPerfil

    perfil = SchedPerfil.query.filter_by(user_id=user_id).first()
    datos = perfil.datos if perfil and isinstance(perfil.datos, dict) else {}
    return ((datos.get('academia') or {}).get('cuenta') or '').lower() == cuenta()


def llamadas_propias(user_id):
    """El calendario de llamadas de team@ de quien tiene team@ como su cuenta, o None. A esa persona se la invita
    por correo y la llamada no cae en ningún calendario que su disponibilidad revise: se lee este directo
    (Dari, 17/12/2026: un onboarding se reservó encima de una triage)."""
    from app.models import Integration

    if not _con_equipo(user_id):
        return None
    fila = Integration.query.filter_by(key=f'llamadas_calendario_{user_id}').first()
    return ((fila.payload_config or {}) if fila else {}).get('calendar_id')


def empresa(user):
    """La cuenta de la empresa de `user` (`email_empresa`), o None. Con ella Meet graba sus llamadas (ADR-W619)."""
    return ((getattr(user, 'email_empresa', None) or '').strip().lower() or None) if user else None


def invitados(user):
    """A quién invita team@ por `user`: `invitado` y, si la tiene, su cuenta de la empresa (ADR-W619)."""
    return [x for x in dict.fromkeys((invitado(user), empresa(user))) if x]


def invitaciones_de(user):
    """Todas las formas en que `user` puede estar invitado: su correo, su calendario de destino y su cuenta de la
    empresa."""
    return {x for x in ((user.email or '').strip().lower() if user else '', invitado(user) or '', empresa(user) or '') if x}


def organiza_llamadas(closer):
    """¿Las llamadas de venta de `closer` (User) las organiza team@?"""
    return bool(closer and closer.email and any(closer.tiene_rol(r) for r in ROLES_LLAMADAS))


def calendario_de_llamadas(closer):
    """(user_id de team@, calendar_id) del calendario de llamadas de `closer` dentro de team@; lo crea la primera
    vez. None si nadie tiene team@ conectado o Google falla: la llamada va al calendario del closer, como siempre."""
    from app.models import Integration
    from app.services.google_service import GoogleService

    user_id = _titular()
    if not user_id:
        logger.warning(f'[LLAMADAS TEAM] Nadie tiene {cuenta()} conectado: la llamada va al calendario del closer')
        return None
    clave = f'llamadas_calendario_{closer.id}'
    fila = Integration.query.filter_by(key=clave).first()
    calendar_id = ((fila.payload_config or {}) if fila else {}).get('calendar_id')
    if calendar_id:
        return user_id, calendar_id
    try:
        calendar_id = GoogleService.crear_calendario(user_id, f'Llamadas · {closer.username}', closer.timezone or ZONA)
    except Exception as e:  # noqa: BLE001
        logger.error(f'[LLAMADAS TEAM] No se pudo crear el calendario de llamadas de #{closer.id}: {e}')
        return None
    if fila is None:
        fila = Integration(key=clave, name=f'Calendario de llamadas de {closer.username} (team@)', payload_config={})
        db.session.add(fila)
    fila.payload_config = {'calendar_id': calendar_id, 'cuenta': cuenta()}
    db.session.flush()
    return user_id, calendar_id
