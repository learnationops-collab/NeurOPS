"""«Pasar a triage»: el closer le manda una agenda futura al triage (plan_segmentos_triage.md §8.4).

Va a la del triage que esté libre a esa hora (su horario de Team, sus agendas y su Google Calendar). Si
están libres las dos, a la que tiene menos agendas por delante. Si no está libre ninguna, igual se le pasa
a la de menos carga: la que la recibe la reagenda (decidido el 26/10).

El evento de Google se mueve: se borra del calendario del closer sin avisarle al lead y se crea en el de la
triage con un Meet nuevo, que le llega al lead como invitación.

La vuelta (triage → closer, «Califica» en triage_service) usa `horarios_closer` para mostrarle a la triage
los huecos del closer, y `sesion_closing_de` para que esa agenda dure una Sesión de Aceleración.
"""

from datetime import datetime
from zoneinfo import ZoneInfo

from app import db
from app.models import Appointment, User
from app.models.user import ROLE_TRIAGE
from app.services import avisos_service, lead_log_service
from app.agendas_v2 import operacion, servicio
from app.agendas_v2.nucleo.catalogos import TZ_DEF, a_min
from app.agendas_v2.nucleo.datos import buscar, es_closer, es_triage, horas_semana, sesion_de
from app.agendas_v2.nucleo.disponibilidad import agenda_opt, slots_persona
from app.agendas_v2.nucleo.normalizar import franjas

# El evento de la llamada de closing: la Sesión de Aceleración.
EVENTO_CLOSING = 'sesion-de-aceleracion'
# El evento de la llamada de triage: la Sesión diagnóstica.
EVENTO_TRIAGE = 'sesion-diagnostica'


def _en_horario(p, t, dur):
    """¿La sesión [t, t+dur) entra en una franja del horario semanal de la persona, en su zona?"""
    local = datetime.fromtimestamp(t / 1000, ZoneInfo(p.get('tz') or TZ_DEF))
    m = local.hour * 60 + local.minute
    return any(a_min(r[0]) <= m and m + dur <= a_min(r[1]) for r in franjas(p.get('horario'), (local.weekday() + 1) % 7))


def _carga(user_id, ahora):
    return Appointment.query.filter(Appointment.closer_id == user_id, Appointment.start_time >= ahora,
                                    *operacion.filtro_vigente()).count()


def candidatas(appt, ahora=None):
    """[(user, libre)] de las personas del triage con usuario activo y horario, la elegida primero.
    Solo las que están en algún grupo de reparto: quien salió del triage (sacada de los grupos) no recibe."""
    ahora = ahora or datetime.utcnow()
    d = servicio.colecciones()
    usuarios = servicio._usuarios_de_personas(d)
    en_grupos = {m for g in d.get('grupos') or [] for m in g.get('miembros') or []}
    personas = {p['id']: p for p in d['personas'] if es_triage(d, p) and p['id'] in usuarios and p['id'] in en_grupos}
    users = {u.id: u for u in User.query.filter(User.id.in_([usuarios[pid] for pid in personas] or [0]),
                                                 User.role == ROLE_TRIAGE, User.is_active.is_(True)).all()}
    personas = {pid: p for pid, p in personas.items() if usuarios[pid] in users}
    if not personas:
        return []
    t, dur = servicio.dt_a_ms(appt.start_time), servicio._bloque_min(appt)
    ocupado = servicio._ocupacion(servicio.dt_a_ms(ahora), {pid: usuarios[pid] for pid in personas})['ocupado']
    filas = [(users[usuarios[pid]], _en_horario(p, t, dur) and not ocupado(pid, t, dur)) for pid, p in personas.items()]
    return sorted(filas, key=lambda f: (not f[1], _carga(f[0].id, ahora), f[0].username))


def _plano(texto):
    import unicodedata
    t = unicodedata.normalize('NFD', str(texto or ''))
    return ''.join(c for c in t if not unicodedata.combining(c)).strip().lower()


def closers_del_reparto():
    """Los nombres (sin tildes, en minúscula) de quienes cierran y están en algún grupo de reparto de Team: los
    únicos a los que se pasa un lead (Mario, 07/12/2026: Facundo, Jean Carlo y Santiago ya no). Vacío si Team no
    tiene grupos: entonces no se filtra."""
    d = servicio.colecciones()
    en_grupos = {m for g in d.get('grupos') or [] for m in g.get('miembros') or []}
    return {_plano(p.get('nombre')) for p in d['personas'] if p['id'] in en_grupos and not es_triage(d, p)}


def sesion_evento(d, p, evento_id):
    """(duración, margen) de las sesiones de esa persona en ese evento: la que ajustó o la del evento."""
    e = buscar(d, 'eventos', evento_id) or {}
    return sesion_de(p, evento_id, e.get('duracion') or servicio.DURACION_AGENDA_OPERACION_MIN, e.get('margen') or 0)


def sesion_closing(d, p):
    """(duración, margen) de la llamada de closing con ese closer: su Sesión de Aceleración (la del evento,
    o la que él ajustó), no la de la llamada de triage, que suele ser más corta."""
    return sesion_evento(d, p, EVENTO_CLOSING)


def sesion_de_la_persona(d, p):
    """La sesión que atiende esa persona: la diagnóstica si hace triage, la de closing si es closer."""
    return sesion_evento(d, p, EVENTO_TRIAGE if es_triage(d, p) else EVENTO_CLOSING)


def sesion_closing_de(user):
    """{'duracion_min', 'margen_min'} para el payload de la agenda de closing, o None si no está en Equipo."""
    d = servicio.colecciones()
    p = servicio.persona_de_usuario(d, user)
    if not p:
        return None
    dur, margen = sesion_closing(d, p)
    return {'duracion_min': int(dur), 'margen_min': int(margen or 0)}


def sesion_propia_de(user):
    """{'duracion_min', 'margen_min'} de la sesión que atiende esa persona (la diagnóstica, si es del triage),
    o None si no está en Equipo: la agenda que carga a mano dura lo mismo que las de Thalamus."""
    d = servicio.colecciones()
    p = servicio.persona_de_usuario(d, user)
    if not p:
        return None
    dur, margen = sesion_de_la_persona(d, p)
    return {'duracion_min': int(dur), 'margen_min': int(margen or 0)}


def personas_que_atienden():
    """[{id, nombre, rol, tz}] de las cuentas activas con horario en Equipo que toman llamadas (closers y triage):
    a quién se le puede mover una agenda."""
    d = servicio.colecciones()
    usuarios = servicio._usuarios_de_personas(d)
    users = {u.id: u for u in User.query.filter(User.id.in_(list(usuarios.values()) or [0])).all()}
    filas = []
    for p in d['personas']:
        u = users.get(usuarios.get(p['id']))
        triage = es_triage(d, p)
        if u and (triage or es_closer(d, p)) and horas_semana(p) > 0:
            filas.append({'id': u.id, 'nombre': u.username, 'rol': 'triage' if triage else 'closer',
                          'tz': p.get('tz') or TZ_DEF})
    return sorted(filas, key=lambda f: f['nombre'].lower())


def horarios_closer(closer_id, dias=7, ahora=None):
    """Inicios libres (ISO UTC) del closer en los próximos `dias` para la llamada de closing que le agenda
    el triage: su horario de Team, sus agendas y su Google, como la página pública. [] si no está en Equipo."""
    return horarios_de(closer_id, dias, ahora, EVENTO_CLOSING)


def horarios_de(persona_id, dias=14, ahora=None, evento_id=None):
    """Inicios libres (ISO UTC) de esa persona (closer o triage) en los próximos `dias`, para la sesión que
    atiende (`evento_id`, o la suya según su rol): su horario de Team, sus agendas y su Google."""
    ahora = ahora or datetime.utcnow()
    user = db.session.get(User, int(persona_id)) if persona_id else None
    d = servicio.colecciones()
    p = servicio.persona_de_usuario(d, user) if user else None
    if not p:
        return []
    dur, margen = sesion_evento(d, p, evento_id) if evento_id else sesion_de_la_persona(d, p)
    o = agenda_opt({'reservas': {'modo': 'dias', 'n': dias, 'tipo': 'corridos', 'desde': '', 'hasta': ''},
                    'antel': {'n': 1, 'u': 'h'}, 'paso': {'n': 15, 'u': 'min'}}, dur)
    ahora_ms = servicio.dt_a_ms(ahora)
    ocupado = servicio._ocupacion(ahora_ms, {p['id']: user.id})['ocupado']
    slots = slots_persona(p, dur, o, ahora=ahora_ms, ocupado=ocupado, margen=margen)
    return [servicio.ms_a_dt(t).isoformat() + 'Z' for t in slots]


def horarios_de_varios(persona_ids, dias=14, ahora=None, antelacion_min=15):
    """{user_id: [inicios libres ISO UTC]} de varias personas con una sola lectura de ocupación (sus agendas
    y su Google): para reprogramar «con cualquiera» del grupo sin pedir los horarios de a uno. Desde
    `antelacion_min` minutos: la pantalla filtra después con la anticipación que elige cada uno."""
    ahora = ahora or datetime.utcnow()
    d = servicio.colecciones()
    users = User.query.filter(User.id.in_(list(persona_ids) or [0])).all()
    pares = [(u, servicio.persona_de_usuario(d, u)) for u in users]
    pares = [(u, p) for u, p in pares if p]
    if not pares:
        return {}
    ahora_ms = servicio.dt_a_ms(ahora)
    ocupado = servicio._ocupacion(ahora_ms, {p['id']: u.id for u, p in pares})['ocupado']
    salida = {}
    for u, p in pares:
        dur, margen = sesion_de_la_persona(d, p)
        o = agenda_opt({'reservas': {'modo': 'dias', 'n': dias, 'tipo': 'corridos', 'desde': '', 'hasta': ''},
                        'antel': {'n': antelacion_min, 'u': 'min'}, 'paso': {'n': 15, 'u': 'min'}}, dur)
        slots = slots_persona(p, dur, o, ahora=ahora_ms, ocupado=ocupado, margen=margen)
        salida[u.id] = [servicio.ms_a_dt(t).isoformat() + 'Z' for t in slots]
    return salida


def _validar(appt, ahora):
    if appt.closer and appt.closer.role == ROLE_TRIAGE:
        raise ValueError('Esta agenda ya es del triage.')
    if appt.origin == 'Momentum':
        raise ValueError('Una Momentum es una sesión del closer con su alumno: no pasa al triage.')
    if appt.agenda_triage_id:
        # Ya calificó en el triage: devolverla la contaba como una llamada de triage sin reportar de quien
        # la recibía y le sacaba el pase a quien la había calificado (13/11/2026).
        raise ValueError('Este lead ya pasó por el triage y calificó: reagendala o pasala a otro closer.')
    if not servicio._vigente(appt):
        raise ValueError('La agenda ya no está vigente.')
    if not appt.start_time:
        raise ValueError('La agenda no tiene horario.')


def _payload_con_lead(appt):
    """El evento invita al lead del payload. Las agendas que no son de Agendas 2.0 no lo traen: va el cliente."""
    payload = dict(appt.agenda_payload or {})
    if not (payload.get('lead') or {}).get('email') and appt.client:
        payload['lead'] = {**(payload.get('lead') or {}), 'nombre': appt.client.full_name, 'email': appt.client.email}
    return payload


def pasar(appt, usuario, ahora=None, motivo=None, triage_id=None):
    """Le pasa la agenda a la triage elegida y mueve su evento de Google. Devuelve lo que muestra la ficha.
    `motivo`: la pasa Work y no una persona (`usuario` None), con ese porqué (una C/D desplazada, desplazar.py).
    `triage_id`: la que eligió quien la pasa desde la ficha; sin él, la libre con menos carga.
    Una llamada que ya pasó (un no show) también se le pasa (Mario, 07/12/2026): sin mirar el horario ni tocar
    Google, para que el triage siga al lead."""
    from app.services.booking_service import BookingService
    from app.services.google_service import GoogleService

    ahora = ahora or datetime.utcnow()
    _validar(appt, ahora)
    filas = candidatas(appt, ahora)
    if triage_id:
        filas = [f for f in filas if f[0].id == int(triage_id)]
    if not filas:
        raise ValueError('No hay nadie del triage con su cuenta activa en Equipo.')
    triage, libre = filas[0]
    futura = appt.start_time > ahora
    if futura and not libre:
        # Cero superposiciones (Estrategia 16/11): sin una triage libre a esa hora no se pasa. La desplazada
        # sigue con el closer y le llega el aviso para reagendarla (desplazar.pasar_al_triage).
        raise ValueError(f'{triage.username} no tiene libre ese horario: elegí otra o reagendala primero.' if triage_id
                         else 'Ninguna persona del triage tiene libre ese horario: reagendala primero o dejala con el closer.')

    anterior = appt.closer.username if appt.closer else 'sin asignar'
    from app.agendas_v2 import organizador

    # Con la cuenta de quien tiene el evento: team@ si lo organiza (ADR-W450).
    closer_anterior_id = appt.closer_id
    dueno_id, dueno_cal = organizador.dueno(appt)
    viejo = (dueno_id, appt.google_event_id, dueno_cal) if appt.google_event_id else None
    appt.closer_id = triage.id
    if futura:  # una que ya pasó deja su evento como está
        appt.google_event_id = None
    appt.agenda_payload = _payload_con_lead(appt)
    nombre = (appt.client.full_name if appt.client else None) or 'un lead'
    cuando = appt.start_time.strftime('%d/%m/%Y %H:%M')
    if motivo:
        # La triage la toma a la misma hora: no hay nada que reagendar, se le saca la marca de desplazada.
        appt.desplazada_por_id = None
        nota = f'{motivo} Pasa al triage: de {anterior} a {triage.username}.'
        tipo, asunto = 'agenda_desplazada', f'Agenda del triage: {nombre}'
        texto = f'{motivo} Te llega la agenda de {nombre} del {cuando} UTC.'
    else:
        nota = f'Pasada al triage: de {anterior} a {triage.username} (por {usuario.username}).'
        tipo, asunto = 'agenda_nueva', f'Agenda del triage: {nombre}'
        texto = f'{anterior} te pasó la agenda de {nombre} del {cuando} UTC.'
    lead_log_service.nota(nota, usuario, appt=appt)
    avisos_service.avisar(tipo, 'user', triage.id, asunto, texto, 'appointment', appt.id, person_uuid=appt.person_uuid)
    db.session.commit()
    BookingService.sync_appointment_to_financial_agenda(appt)
    db.session.commit()

    if not futura:
        return {'id': appt.id, 'closer_id': triage.id, 'closer_name': triage.username, 'libre': True,
                'con_evento': False}
    if viejo:
        GoogleService.delete_event(*viejo)
    servicio._google_cache.pop(closer_anterior_id, None)
    servicio._google_cache.pop(triage.id, None)
    con_evento = operacion.crear_evento(appt, appt.agenda_payload.get('evento_nombre') or 'Llamada')
    return {'id': appt.id, 'closer_id': triage.id, 'closer_name': triage.username, 'libre': libre,
            'con_evento': con_evento}
