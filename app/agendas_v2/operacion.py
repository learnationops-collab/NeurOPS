"""Agendas 2.0 escribe en la operacion: una reserva tomada desde el link publico es una agenda como
cualquier otra de NeurOPS. Mismo camino que la «Nueva agenda» manual del closer (app/api/closer.py):

  1. Cliente: se busca (email, telefono, instagram) o se crea, con BookingService.find_or_create_client.
     Guarda el ultimo formulario en `clients.formulario_payload`, tambien si no califico.
  2. Appointment: BookingService.create_appointment (notifica al closer y a admin, sincroniza el Lead),
     con la agenda completa en `appointments.agenda_payload`.
  3. FinancialAgenda: el espejo de siempre, BookingService.sync_appointment_to_financial_agenda (que
     ademas reconcilia duplicados), con el payload en `raw_data['agendas_v2']`.
  4. Evento en el Google Calendar del closer con Meet, invitando al lead. Va DESPUES de guardar: si
     Google falla, la agenda ya existe y se avisa a admin y al closer.
  5. Aviso al canal de ventas de Discord: ver avisos_discord.py.

Si el lead ya tiene una agenda futura abierta, no se crea otra: se REPROGRAMA esa (como hace la
ingesta de n8n), aunque cambie el closer.
"""

import re
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from flask import current_app
from sqlalchemy import func, or_
from sqlalchemy.orm.attributes import flag_modified

from app import db
from app.models import Appointment, Client, User
from app.services import avisos_service
from app.models.financial import FinancialAgenda
from app.agendas_v2.desplazar import TOMA_HORARIOS, desplazable
from app.agendas_v2.nucleo.catalogos import PAISES, pais_de, pais_por_telefono, zona_valida

# Resultados de una Appointment que ya no ocupan el horario del closer. Incluye las dos grafias que
# hay en la base: las que pone el closer (Cancelada/Reprogramada) y las del sync de n8n (Cancelado/Reagendado).
RESULTADOS_NO_VIGENTES = ('Cancelada', 'Cancelado', 'Reprogramada', 'Reagendada', 'Reagendado')
# Una agenda que empezo hace menos de esto todavia cuenta como "futura abierta" para reprogramar.
MARGEN_REPROGRAMAR = timedelta(hours=2)
# El nombre del evento de Google cuando la agenda es de una triage (Marlon, 27/10/2026).
SESION_TRIAGE = 'Sesión diagnóstica'


def filtro_vigente():
    """Appointment que sigue ocupando su horario: sin procesar y no cancelada ni reprogramada."""
    return (
        Appointment.closer_processed.is_(False),
        or_(Appointment.result.is_(None), Appointment.result.notin_(RESULTADOS_NO_VIGENTES)),
    )


def _o_none(x):
    x = (x or '').strip()
    return x or None


def _cliente(payload):
    from app.services.booking_service import BookingService

    lead = payload['lead']
    cliente = BookingService.find_or_create_client(
        nombre=_o_none(lead.get('nombre')) or 'Desconocido',
        email=_o_none(lead.get('email')),
        instagram=_o_none(lead.get('instagram')),
        phone=_o_none(lead.get('telefono')),
    )
    # El formulario más reciente manda: un cliente que vuelve a agendar actualiza su nombre y su
    # contacto con lo que acaba de escribir (pedido del 06/10/2026). Ahora se lo encuentra por cualquier
    # dato de su persona (también un instagram o un mail secundario), así que el email nuevo puede ser de
    # otro cliente: ese no se pisa (`clients.email` es único). El principal de la persona no cambia acá.
    nuevo = {
        'full_name': _o_none(lead.get('nombre')),
        'email': (_o_none(lead.get('email')) or '').strip().lower() or None,
        'phone': _o_none(lead.get('telefono')),
        'instagram': (_o_none(lead.get('instagram')) or '').strip().lstrip('@').lower() or None,
    }
    if nuevo['email'] and BookingService._email_de_otro(nuevo['email'], cliente.id):
        nuevo['email'] = None
    for campo, valor in nuevo.items():
        if valor and getattr(cliente, campo) != valor:
            setattr(cliente, campo, valor)
    # `enviado`: cuándo lo completó (las estadísticas del workshop cuentan aplicaciones por fecha).
    cliente.formulario_payload = {**payload, 'enviado': datetime.utcnow().isoformat()}
    flag_modified(cliente, 'formulario_payload')
    cliente.grupo = _grupo(payload) or cliente.grupo
    return cliente


def registrar_descalificado(payload):
    """Un lead que no califico: queda como cliente, con su formulario, sin agenda."""
    cliente = _cliente(payload)
    db.session.commit()
    return cliente


def agenda_de(cliente_id, inicio):
    """La agenda de Agendas 2.0 vigente de ese cliente a esa hora (el mismo lead que confirma dos veces)."""
    return Appointment.query.filter(
        Appointment.client_id == cliente_id,
        Appointment.start_time == inicio,
        Appointment.agenda_payload.isnot(None),
        *filtro_vigente(),
    ).first()


def _de_su_persona(**datos):
    """El cliente de la persona con esos datos (cualquiera de sus mails o teléfonos), o None."""
    from app.services import person_service
    return person_service.cliente_de(person_service.buscar(**datos), crear=False)


def cliente_por_email(email):
    email = (email or '').strip().lower()
    if not email:
        return None
    return _de_su_persona(email=email) or Client.query.filter(func.lower(Client.email) == email).first()


def cliente_por_telefono(telefono):
    """El cliente con ese WhatsApp (+país…). Como find_or_create_client, por los últimos 8 dígitos: es el
    mismo cliente al que después se le suma la agenda. Si hay varios, el del número exacto."""
    dig = re.sub('[^0-9]', '', telefono or '')
    if len(dig) < 8:
        return None
    de_persona = _de_su_persona(phone=dig)
    if de_persona is not None:
        return de_persona
    candidatos = Client.query.filter(Client.phone.like(f'%{dig[-8:]}%')).order_by(Client.id).limit(20).all()
    exacto = next((c for c in candidatos if re.sub('[^0-9]', '', c.phone or '') == dig), None)
    return exacto or (candidatos[0] if candidatos else None)


# Orígenes de link (?o=) que solos no dicen de dónde vino el lead: la fuente se guarda con este nombre.
# «free» es el diagnóstico Learn System de la Academia (academy.thelearnation.com/free; Mario, Ventas 03/12/2026).
NOMBRE_DE_ORIGEN = {'free': 'Diagnóstico /free'}
# Funnels cuyo nombre es del equipo: {id: nombre de la fuente}. El lead no lo ve (servicio.vista_publica) y sus agendas
# llevan esta fuente, no el slug. Cash Protocol: protocolo_casos.FUNNEL_CASH (ADR-W677).
FUNNELS_RESERVADOS = {'aceleracion': 'Cash Protocol'}


def _fuente(payload, setter):
    """Lo que va en Appointment.origin / FinancialAgenda.nombre («Fuente»), según el tipo del funnel:
    - setting: el setter del link ('setting', «sin dueño», si el link no es de un setter activo);
    - vsl: 'vsl'; workshop: 'workshop', o 'workshop_landing' si el origen es la grabación (?o=grabacion,
      replay o landing). Son los valores que ya leen el panel del workshop, el mazo y la ficha;
    - otro: el origen del link (?o=) o el funnel."""
    from app.services.fuente_service import FUENTE_SETTING, FUENTE_VSL, FUENTE_WORKSHOP_LANDING,         FUENTE_WORKSHOP_VIVO, es_workshop_landing

    # Un recurso con nombre (/free) que pasó un setter sigue siendo esa fuente; el setter va en setter_id.
    if payload.get('origen') in NOMBRE_DE_ORIGEN:
        return NOMBRE_DE_ORIGEN[payload['origen']]
    if setter:
        return setter.username
    if payload.get('funnel_id') in FUNNELS_RESERVADOS:
        return FUNNELS_RESERVADOS[payload['funnel_id']]
    tipo = payload.get('funnel_tipo')
    if tipo == 'setting':
        return FUENTE_SETTING
    if tipo == 'vsl':
        return FUENTE_VSL
    if tipo == 'workshop':
        return FUENTE_WORKSHOP_LANDING if es_workshop_landing(f"workshop {payload.get('origen') or ''}")             else FUENTE_WORKSHOP_VIVO
    origen = payload.get('origen')
    return NOMBRE_DE_ORIGEN.get(origen, origen) or payload.get('funnel_slug') or 'agendas 2.0'


def _espejo_de(appt, inicio_anterior):
    """La FinancialAgenda de esa cita ANTES de moverla (mismo cruce que el espejo, +/-36 h)."""
    from app.services.booking_service import BookingService

    filtros = BookingService.filtros_de_agenda_del_cliente(appt.client)
    if not filtros or not inicio_anterior:
        return None
    return FinancialAgenda.query.filter(
        FinancialAgenda.duplicada_de_id.is_(None),
        or_(*filtros),
        FinancialAgenda.date >= inicio_anterior - timedelta(hours=36),
        FinancialAgenda.date <= inicio_anterior + timedelta(hours=36),
    ).first()


def _grupo(payload):
    """La prioridad de Thalamus del lead va al campo `grupo` (el «grupo 1/2/3» de Calendly) del cliente y
    de la agenda: es lo que el closer ve en su mazo y en la ficha."""
    return (payload.get('prioridad_nombre') or '')[:50] or None


def _payload_en_espejo(fa, payload):
    if not fa:
        return
    fa.raw_data = {**(fa.raw_data or {}), 'agendas_v2': payload}
    flag_modified(fa, 'raw_data')
    fa.grupo = _grupo(payload) or fa.grupo


def proxima_de(cliente_id, ahora):
    """La próxima agenda vigente del cliente (cualquier sistema), o None. Una agenda que el closer
    canceló directo en Google Calendar no cuenta, aunque en NeurOPS siga abierta (no se la toca)."""
    from app.services.google_service import GoogleService

    candidatas = (
        Appointment.query.filter(
            Appointment.client_id == cliente_id,
            Appointment.start_time >= ahora - MARGEN_REPROGRAMAR,
            *filtro_vigente(),
        )
        .order_by(Appointment.start_time)
        .all()
    )
    for appt in candidatas:
        if appt.google_event_id and GoogleService.evento_cancelado(appt.closer_id, appt.google_event_id):
            continue
        return appt
    return None


def registrar_agenda(payload, closer, setter, inicio, ahora=None, decision=None, ignorar_ids=(), asegurar=None,
                     cliente=None, fuente=None, setter_id=None):
    """Crea (o reprograma) la agenda en la operacion. `inicio`: datetime UTC sin zona.
    `decision`: lo que eligió el lead que ya tenía una agenda próxima: 'reprogramar' la reagenda (reagenda.py);
    cualquier otra cosa ('adicional') crea otra y le avisa al closer, que decide si cancela la
    anterior. Nunca se borra ni se mueve una agenda sin que el lead lo haya pedido.
    `ignorar_ids`: agendas del closer a esa hora que ya no están en su Google Calendar (no la frenan).
    `asegurar()`: vuelve a bloquear al closer y devuelve (choca, ignorar_ids). Se llama justo antes de
    escribir, porque buscar la agenda previa lee Google y puede haber hecho commit (soltando el bloqueo).
    `cliente`, `fuente`, `setter_id`: los de una agenda manual (manual.py): el cliente ya existe y su
    formulario no se toca; la fuente y el setter van tal cual.
    Devuelve (appointment, evento_a_borrar): evento_a_borrar es (user_id, google_event_id) del evento
    viejo de una agenda reprogramada, o None; (None, None) si el horario ya no está libre. Hace commit."""
    from app.services.booking_service import BookingService

    ahora = ahora or datetime.utcnow()
    cliente = cliente or _cliente(payload)
    db.session.flush()

    previa = proxima_de(cliente.id, ahora)

    if asegurar:
        choca, ignorar_ids = asegurar()
        if choca:
            db.session.rollback()
            return None, None

    if previa and decision == 'reprogramar':
        from app.agendas_v2.reagenda import reagendar

        return reagendar(previa, cliente, payload, closer, setter, setter_id, inicio, ignorar_ids)

    if previa:
        payload = {**payload, 'sesion_adicional_de': {'agenda_id': previa.id, 'inicio': previa.start_time.isoformat() + 'Z'}}
    appt = BookingService.create_appointment(
        client_id=cliente.id,
        closer_id=closer.id,
        start_time_utc=inicio,
        origin=fuente or _fuente(payload, setter),
        setter_id=setter.id if setter else setter_id,
        ignorar_ids=ignorar_ids,
    )
    if not appt:
        # create_appointment solo falla si el closer ya tiene una cita a esa MISMA hora.
        db.session.rollback()
        return None, None
    appt.agenda_payload = payload
    if previa:
        db.session.flush()
        avisos_service.avisar(
            'sesion_adicional', *avisos_service.destino(['admin'], [closer.id, previa.closer_id]),
            'Sesión adicional: revisá la agenda anterior',
            f'{cliente.full_name or "Un lead"} ya tenía una agenda el '
            f'{previa.start_time.strftime("%d/%m/%Y %H:%M")} UTC y pidió una sesión adicional el '
            f'{inicio.strftime("%d/%m/%Y %H:%M")} UTC. Decidí si cancelás la anterior.',
            'appointment', appt.id, person_uuid=appt.person_uuid,
        )
    db.session.commit()
    _payload_en_espejo(BookingService.sync_appointment_to_financial_agenda(appt, cita_nueva=True), payload)
    db.session.commit()
    return appt, None


INDICACIONES_POR_DEFECTO = (
    'Entrá a la videollamada con el link de Google Meet de esta invitación a la hora indicada, '
    'desde un lugar tranquilo y con buena conexión.'
)


def _descripcion(payload):
    """La descripción del evento, que también ve el lead en su invitación: solo las indicaciones para
    la sesión que configura la dirección en el evento (Thalamus › Events › Indicaciones). Los datos y
    las respuestas del lead NO van acá: el closer los ve en NeurOPS."""
    return (payload.get('indicaciones') or '').strip() or INDICACIONES_POR_DEFECTO


def crear_evento(appt, nombre_evento, evento_a_borrar=None, invitar=True):
    """Evento en el Calendar del closer con Meet e invitacion al lead. Nunca rompe la agenda: si
    Google falla, se avisa a admin y al closer para crearlo a mano. `invitar=False`: sin el lead (una
    llamada en curso que cambia de closer, ver evento_sigue)."""
    from app.services.google_service import GoogleService

    if evento_a_borrar:
        try:
            GoogleService.delete_event(*evento_a_borrar)
        except Exception as e:  # noqa: BLE001  (el evento viejo no puede frenar la agenda nueva)
            current_app.logger.warning(f'[AGENDAS 2.0] No se pudo borrar el evento viejo {evento_a_borrar}: {e}')

    payload = dict(appt.agenda_payload or {})
    # El evento nuevo es de quien lo crea acá: no hereda el organizador del anterior (team@).
    payload.pop('organizador', None)
    payload.pop('meet_notas', None)
    lead = payload.get('lead') or {}
    closer = db.session.get(User, appt.closer_id)
    if closer and closer.tiene_rol('triage'):
        nombre_evento = SESION_TRIAGE
    fin = appt.start_time + timedelta(minutes=int(payload.get('duracion_min') or 60))
    titulo = f'{nombre_evento}: {lead.get("nombre") or "Lead"} y {closer.username if closer else "Learnation"}'
    email = _o_none(lead.get('email')) if invitar else None
    from app.agendas_v2 import organizador

    # Las de closers y triage las organiza team@ e invita al closer (ADR-W450, ADR-W478).
    equipo = organizador.calendario_de_llamadas(closer) if organizador.organiza_llamadas(closer) else None
    try:
        # Con la toma de horarios prendida, una C/D queda «Disponible» en Google (desplazar.py; apagada, ADR-W579).
        evento_id, meet = GoogleService.crear_evento_con_meet(
            equipo[0] if equipo else appt.closer_id, appt.start_time, fin, titulo, _descripcion(payload),
            invitado_email=email, disponible=TOMA_HORARIOS and desplazable(appt),
            otros_invitados=organizador.invitados(closer) if equipo else None, calendar_id=equipo[1] if equipo else None,
        )
    except Exception as e:  # noqa: BLE001  (Google puede fallar de mil formas; la agenda ya esta guardada)
        current_app.logger.error(f'[AGENDAS 2.0] Sin evento de Calendar para la agenda #{appt.id}: {e}')
        avisos_service.avisar(
            'agenda_sin_evento', *avisos_service.destino(['admin'], [appt.closer_id]),
            'Agenda sin evento de Google Calendar',
            f'La agenda de {lead.get("nombre") or "un lead"} '
            f'del {appt.start_time.strftime("%d/%m/%Y %H:%M")} UTC '
            f'se guardó, pero no se pudo crear el evento en el Calendar del closer ({e}). '
            'Creálo a mano con link de Meet e invitá al lead.',
            'appointment', appt.id, person_uuid=appt.person_uuid,
        )
        db.session.commit()
        return False
    appt.google_event_id = evento_id
    if equipo:
        from app.services import meet_config

        # Como la Momentum: sin vínculo (movidas la buscaría en el calendario del closer y la daría por
        # borrada); mover o borrar el evento va con la cuenta de team@ (organizador.dueno).
        appt.calendar_evento_id = appt.calendar_vinculo = None
        appt.calendar_id = equipo[1]
        appt.agenda_payload = {**payload, 'meet': meet,
                               'organizador': {'cuenta': organizador.cuenta(), 'calendar_id': equipo[1]},
                               'meet_notas': meet_config.activar_artefactos(meet)}
        db.session.commit()
        return True
    # El vínculo para seguirla en su Calendar (trazabilidad.py).
    appt.calendar_evento_id, appt.calendar_vinculo = evento_id, 'propio'
    appt.calendar_id = GoogleService._calendario(appt.closer_id)
    appt.agenda_payload = {**payload, 'meet': meet}
    db.session.commit()
    return True


ZONA_EQUIPO = 'America/La_Paz'


def zona_del_lead(lead):
    """(zona, país) del lead para mostrarle la hora al equipo. Manda el país del WhatsApp: la zona del
    navegador puede caer en la del equipo (Bolivia) aunque el número sea de otro país. Cualquier otra zona es la
    que el lead vio al agendar y se respeta, con su bandera: un número de Perú puede estar en España (ADR-W674)."""
    tz = lead.get('tz')
    if tz != ZONA_EQUIPO and zona_valida(tz):
        return ZoneInfo(tz), next(p for p in PAISES if any(z[0] == tz for z in p['z']))
    pais = pais_por_telefono(lead.get('telefono')) or pais_de(lead.get('pais'))
    # «Otro país» de un código que no está en la lista: la zona que eligió el lead.
    zonas = [z[0] for z in pais['z']] or ([tz] if zona_valida(tz) else [ZONA_EQUIPO])
    try:
        return ZoneInfo(tz if tz in zonas else zonas[0]), pais
    except Exception:  # noqa: BLE001
        return ZoneInfo(ZONA_EQUIPO), pais_de('BO')


BANDERAS = {
    'AR': '🇦🇷', 'BO': '🇧🇴', 'BR': '🇧🇷', 'CL': '🇨🇱', 'CO': '🇨🇴', 'CR': '🇨🇷', 'CU': '🇨🇺', 'DO': '🇩🇴',
    'EC': '🇪🇨', 'ES': '🇪🇸', 'GT': '🇬🇹', 'HN': '🇭🇳', 'MX': '🇲🇽', 'NI': '🇳🇮', 'PA': '🇵🇦', 'PE': '🇵🇪',
    'PY': '🇵🇾', 'SV': '🇸🇻', 'US': '🇺🇸', 'UY': '🇺🇾', 'VE': '🇻🇪',
}
DIAS = ('lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo')


def _hora(local):
    return local.strftime('%I:%M').lstrip('0') + (' am' if local.hour < 12 else ' pm')


def _hora_del_closer(inicio_utc, local_lead, closer):
    """« (lead) · 8:00 pm (tuya)» si en la zona del closer la hora es otra; con el día si también cambia."""
    zona = getattr(closer, 'timezone', None)
    if not zona or not zona_valida(zona):
        return ''
    suya = inicio_utc.astimezone(ZoneInfo(zona))
    if suya.utcoffset() == local_lead.utcoffset():
        return ''
    dia = '' if suya.date() == local_lead.date() else f' del {DIAS[suya.weekday()]} {suya.day}'
    return f' (lead) · {_hora(suya)}{dia} (tuya)'


def aviso_whatsapp(appt, para=None):
    """Los 8 datos de la plantilla del aviso al closer (la misma del flujo de n8n): día y hora en la zona
    del lead, con su bandera, como los mandaba n8n. Si el closer está en otra zona, la hora suma la suya
    («6:00 pm 🇲🇽 (lead) · 8:00 pm (tuya)»): con una sola hora parecía que la agenda estaba mal. `para`: quien
    lo recibe, si no es el closer (la copia al triage); «(tuya)» va en su zona."""
    payload = appt.agenda_payload or {}
    lead = payload.get('lead') or {}
    closer = db.session.get(User, appt.closer_id)
    setter = db.session.get(User, appt.setter_id) if appt.setter_id else None
    zona, pais = zona_del_lead(lead)
    inicio = appt.start_time.replace(tzinfo=ZoneInfo('UTC'))
    local = inicio.astimezone(zona)
    reprogramada = ' (reprogramada)' if payload.get('reprogramada_desde') else ''
    return {
        'closer': closer.username if closer else '',
        'lead': (lead.get('nombre') or 'Lead') + reprogramada,
        'telefono': lead.get('telefono'),
        'instagram': ('@' + lead['instagram']) if lead.get('instagram') else None,
        'dia': f'{DIAS[local.weekday()]} {local.day}',
        'hora': f'{_hora(local)} {BANDERAS.get(pais["c"], "🌍")}{_hora_del_closer(inicio, local, para or closer)}',
        'grupo': payload.get('prioridad_nombre'),
        'fuente': (setter.username if setter else payload.get('origen') or payload.get('funnel_slug')),
    }


def avisar_whatsapp(appt):
    """Avisa la agenda al WhatsApp del closer. Devuelve True si salió. Nunca lanza."""
    from app.whatsapp.avisos_equipo import AvisoDeAgenda

    closer = db.session.get(User, appt.closer_id)
    if not closer or not closer.two_chat_number:
        current_app.logger.warning(f'[AGENDAS 2.0] El closer de la agenda #{appt.id} no tiene WhatsApp: no se le avisa.')
        return False
    try:
        datos = aviso_whatsapp(appt)
        AvisoDeAgenda.enviar(closer.two_chat_number, **datos)
    except Exception as e:  # noqa: BLE001  (WhatsApp nunca puede frenar una agenda)
        current_app.logger.error(f'[AGENDAS 2.0] No se pudo avisar por WhatsApp la agenda #{appt.id}: {e}')
        return False
    _copia_al_triage(appt)
    return True


def confirmar_por_whatsapp(appt):
    """El primer mensaje de Dari al lead, a los segundos de agendar (ADR-W644)."""
    from app.automatizaciones import confirmacion_auto
    confirmacion_auto.programar(appt)


def _copia_al_triage(appt):
    """El triage confirma las agendas de los closers (ADR-W200): le llega el mismo WhatsApp, con el nombre del
    closer y la hora «(tuya)» en su zona. No la suya (ya la recibió) ni las Momentum, que confirma el closer
    (ADR-W202, ADR-W205)."""
    from app.whatsapp.avisos_equipo import AvisoDeAgenda

    if 'momentum' in (appt.origin or '').lower():
        return
    triage = [u for u in User.query.filter(User.is_active.is_(True), User.two_chat_number.isnot(None),
                                           User.whatsapp_confirmado_en.isnot(None), User.id != appt.closer_id).all()
              if u.tiene_rol('triage')]
    for u in triage:
        try:
            AvisoDeAgenda.enviar(u.two_chat_number, **aviso_whatsapp(appt, para=u))
        except Exception as e:  # noqa: BLE001
            current_app.logger.error(f'[AGENDAS 2.0] No se pudo copiar al triage {u.username} la agenda #{appt.id}: {e}')
