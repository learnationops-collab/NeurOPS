"""El evento de Google sigue a la agenda cuando Work la cambia en la misma fila (reagenda del Resultado
de triage o del closer, corrección de fecha o de closer, reasignar, Tablero de Agendas).

Antes esos caminos solo cambiaban `start_time`: el evento quedaba a la hora vieja y movidas.py lo leía
como «movido en Google» y devolvía la agenda a esa hora con otra fila (Gerardo Morales, 05/11/2026).

Se llama DESPUÉS del commit: si el guardado falla, Google no se toca. Y nunca rompe al que llama.
"""

import logging
import re
from datetime import datetime, timedelta

from app import db

logger = logging.getLogger(__name__)

# Lo que dejan `_mover_la_llamada` y `PATCH /closer/appointments/<id>` en la bitácora (hora UTC).
_REAGENDA = re.compile(r'reagendó la cita: (\d{2}/\d{2}/\d{4} \d{2}:\d{2}) → (\d{2}/\d{2}/\d{4} \d{2}:\d{2})')
_FORMATO = '%d/%m/%Y %H:%M'
# En el payload: la hora a la que Work dejó el evento al día. Una movida posterior es del closer.
AL_DIA = 'evento_al_dia'


def _vigente(appt):
    from app.agendas_v2.operacion import RESULTADOS_NO_VIGENTES

    return not appt.closer_processed and (appt.result or '') not in RESULTADOS_NO_VIGENTES


def _soltar(appt):
    appt.google_event_id = None
    appt.calendar_evento_id = appt.calendar_id = appt.calendar_vinculo = None


def seguir(appt, dueno_anterior_id=None, ahora=None):
    """Deja el evento de la agenda a su hora y en el calendario de su dueño. `dueno_anterior_id`: quien
    tenía el evento si la agenda cambió de manos. Con el mismo dueño se mueve el evento (Google avisa al
    lead); si no se puede o cambió el dueño, se borra el viejo y se crea otro. Una llamada que ya pasó no
    se toca: no se le manda nada al lead por corregir el registro. Una en curso que cambia de dueño sí, sin
    avisarle al lead: sale del calendario del anterior y queda en el del nuevo, sin invitación. Devuelve True si el evento quedó al día."""
    ahora = ahora or datetime.utcnow()
    if not appt or not appt.start_time or not appt.closer_id or not _vigente(appt):
        return False
    en_curso = appt.start_time <= ahora
    # Una llamada que ya empezó y cambia de closer (Mario, 04/12/2026: la pasó a Marlon 5 minutos después de
    # empezar y le quedó en su calendario): el evento pasa al calendario del nuevo sin avisarle nada al lead.
    if en_curso and not (dueno_anterior_id and dueno_anterior_id != appt.closer_id and _sin_terminar(appt, ahora)):
        return False
    try:
        return _seguir(appt, dueno_anterior_id or appt.closer_id, en_curso=en_curso, anterior_id=dueno_anterior_id)
    except Exception as e:  # noqa: BLE001  (la agenda ya está guardada: Google no puede romper la respuesta)
        db.session.rollback()
        logger.error(f'[EVENTO] No se pudo poner al día el evento de la agenda #{appt.id}: {e}')
        return False


def _sin_terminar(appt, ahora):
    return appt.start_time + timedelta(minutes=int((appt.agenda_payload or {}).get('duracion_min') or 60)) > ahora


def _pasar_invitacion(appt, dueno_evento, calendario, anterior_id):
    """La Momentum de team@ invita al closer: si cambió de manos, invita al nuevo y saca al anterior. Antes
    seguía invitado el anterior y el nuevo no la veía en su calendario (Marlon, 24/11/2026: movió otra
    llamada encima de una Momentum que no tenía). Sin avisos: el lead no recibe nada por un cambio interno."""
    from app.models import User
    from app.services.google_service import GoogleService

    from app.agendas_v2 import organizador

    nuevo, viejo = db.session.get(User, appt.closer_id), db.session.get(User, anterior_id)
    poner = organizador.invitado(nuevo) or ''
    # El anterior puede estar invitado por su correo o por su calendario de llamadas (ADR-W566).
    sacar = organizador.invitaciones_de(viejo)
    try:
        service = GoogleService.get_service(dueno_evento)
        evt = service.events().get(calendarId=calendario, eventId=appt.google_event_id).execute()
        invitados = [i for i in evt.get('attendees') or [] if (i.get('email') or '').lower() not in sacar]
        if poner and not any((i.get('email') or '').lower() == poner for i in invitados):
            invitados.append({'email': poner})
        service.events().patch(calendarId=calendario, eventId=appt.google_event_id,
                               body={'attendees': invitados}, sendUpdates='none').execute()
    except Exception as e:  # noqa: BLE001  (la agenda ya cambió de closer: Google no la frena)
        logger.error(f'[EVENTO] Momentum #{appt.id}: no se pudo pasar la invitación al closer nuevo: {e}')


def _seguir(appt, dueno_evento, en_curso=False, anterior_id=None):
    from app.agendas_v2 import operacion, organizador
    from app.agendas_v2.a_triage import _payload_con_lead
    from app.services import avisos_service
    from app.services.google_service import GoogleService

    payload = _payload_con_lead(appt)
    # La Momentum que organiza team@ (organizador.py) se mueve con esa cuenta: el closer es invitado. No se
    # vincula (calendar_evento_id): movidas la buscaría en el calendario del closer y la daría por borrada.
    organizada = bool(payload.get('organizador'))
    calendario = appt.calendar_id
    if organizada:
        dueno_evento, calendario = organizador.dueno(appt)
        if appt.google_event_id and anterior_id and anterior_id != appt.closer_id:
            _pasar_invitacion(appt, dueno_evento, calendario, anterior_id)
        if en_curso:  # la organiza team@ e invita al closer: no hay evento propio que pasar
            return False
    if appt.google_event_id and (organizada or dueno_evento == appt.closer_id):
        fin = appt.start_time + timedelta(minutes=int(payload.get('duracion_min') or 60))
        try:
            # La agenda es vigente: su evento también, aunque Work lo hubiera borrado al marcarla «Cancelado»
            # (Manuel Sánchez, 04/12/2026: movido pero borrado, movidas.py la canceló de nuevo).
            GoogleService.mover_evento(dueno_evento, appt.google_event_id, appt.start_time, fin,
                                       calendar_id=calendario, revivir=True)
            if not organizada:
                appt.calendar_evento_id, appt.calendar_vinculo = appt.google_event_id, 'propio'
            _al_dia(appt)
            db.session.commit()
            return True
        except Exception as e:  # noqa: BLE001  (sigue con borrar y crear)
            logger.warning(f'[EVENTO] No se pudo mover el evento de la agenda #{appt.id}: {e}')
    if appt.google_event_id:
        con_lead = bool((payload.get('lead') or {}).get('email')) and not en_curso
        if not GoogleService.delete_event(dueno_evento, appt.google_event_id, calendario, avisar=con_lead):
            avisos_service.avisar(
                'agenda_sin_evento', *avisos_service.destino(['admin'], [dueno_evento]),
                'Evento viejo sin borrar en Google Calendar',
                f'La agenda de {(payload.get("lead") or {}).get("nombre") or "un lead"} cambió de hora o de dueño, '
                'pero su evento anterior no se pudo borrar de Google Calendar. Borralo a mano para que el lead '
                'no tenga dos invitaciones.',
                'appointment', appt.id, person_uuid=appt.person_uuid,
            )
    # Un evento ajeno (n8n, Calendly) no se toca, pero se suelta: si no, movidas lo seguiría a la hora vieja.
    _soltar(appt)
    payload.pop('organizador', None)
    appt.agenda_payload = payload
    db.session.commit()
    creado = operacion.crear_evento(appt, payload.get('evento_nombre') or 'Llamada', invitar=not en_curso)
    if creado:
        _al_dia(appt)
        db.session.commit()
    return creado


def _al_dia(appt):
    appt.agenda_payload = {**(appt.agenda_payload or {}), AL_DIA: appt.start_time.isoformat() + 'Z'}


def quedo_atras(appt, inicio_evento):
    """¿El evento quedó en la hora de la que Work movió la agenda la última vez, sin que Work lo pusiera al
    día después? Es el evento que no siguió a una reagenda hecha en Work (antes de este arreglo, o si Google
    falló). Si Work ya lo había dejado al día, la movida es del closer y se sigue como siempre."""
    from app.models import LeadEventLog

    if (appt.agenda_payload or {}).get(AL_DIA) == appt.start_time.isoformat() + 'Z':
        return False
    log = (LeadEventLog.query.filter_by(appointment_id=appt.id, action_type='reschedule')
           .order_by(LeadEventLog.id.desc()).first())
    m = _REAGENDA.search(log.description or '') if log else None
    if not m:
        return False
    vieja, nueva = (datetime.strptime(x, _FORMATO) for x in m.groups())
    return abs((nueva - appt.start_time).total_seconds()) < 60 and abs((vieja - inicio_evento).total_seconds()) < 60
