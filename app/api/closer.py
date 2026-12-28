from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from app.api.errores import error_interno
from app.agendas_v2 import sin_horario
from app.services import segunda_llamada_opciones
from app.services.closer_service import CloserService
from app.models import db, Appointment, Client, SurveyAnswer, SurveyQuestion, FeatureToggle
from datetime import date, timedelta, datetime
from sqlalchemy import func, or_

bp = Blueprint('closer_api', __name__)

# Barrido automático del backlog de confirmaciones nunca atendidas (ver
# CloserService.archive_stale_backlog y bitácora del 4 de agosto de 2026).
# No hay scheduler/cron en este proyecto, así que se dispara oportunistamente
# desde el endpoint más frecuentado del mazo del closer (/deck/counts), con un
# límite de una vez cada 6h por proceso para no ejecutar el barrido en cada
# petición (en el caso normal, sin nada que archivar, es una consulta barata).
_LAST_BACKLOG_SWEEP_TS = [0.0]
_BACKLOG_SWEEP_INTERVAL_SECONDS = 6 * 3600
_BACKLOG_SWEEP_DAYS = 30

# Toggle del bloqueo de envío del reporte diario cuando el closer arrastra trabajo de días
# anteriores (confirmaciones sin gestionar, llamadas sin registrar, seguimientos sin hacer).
# Se maneja como FeatureToggle en vez de constante en código para poder suspenderlo y
# reactivarlo desde Operaciones → Configuración sin un deploy — que es justo el caso de uso:
# se suspende mientras el equipo se pone al día y se vuelve a activar después.
# SIN FILA EN LA TABLA = SUSPENDIDO (mismo criterio que el resto de los toggles del proyecto:
# `bool(toggle and toggle.is_active)`), así que el bloqueo arranca apagado.
REPORT_BACKLOG_BLOCK_TOGGLE_KEY = 'bloqueo_reporte_backlog'


def _backlog_block_enabled():
    toggle = FeatureToggle.query.filter_by(key=REPORT_BACKLOG_BLOCK_TOGGLE_KEY).first()
    return bool(toggle and toggle.is_active)

def _maybe_auto_archive_backlog():
    import time
    now = time.time()
    if now - _LAST_BACKLOG_SWEEP_TS[0] < _BACKLOG_SWEEP_INTERVAL_SECONDS:
        return
    _LAST_BACKLOG_SWEEP_TS[0] = now
    try:
        result = CloserService.archive_stale_backlog(days=_BACKLOG_SWEEP_DAYS)
        if result['count']:
            print(f"[Auto Backlog Cleanup] {result['count']} citas archivadas sin reporte (>{_BACKLOG_SWEEP_DAYS} días sin confirmar)")
    except Exception as e:
        print(f"[Auto Backlog Cleanup Error] {e}")


def _user_day_bounds_utc(user, day):
    """Convierte el rango [00:00, 23:59:59.999999] del día calendario `day` en la
    zona horaria del usuario a límites UTC naive reales, para filtrar Appointment.start_time."""
    from app.services.user_time_service import limites_dia_utc
    return limites_dia_utc(user, day)

def _cliente_por_persona(datos):
    """El cliente para estos datos ({name, email, instagram, phone}) con la regla de la venta
    (`sheets_service.post_to_sheets`): primero la persona y su cliente; sin ningún dato que la
    identifique, el cruce de siempre de `BookingService`."""
    from app.services import person_service
    from app.services.booking_service import BookingService

    existente = None
    if person_service.claves(email=datos.get('email'), instagram=datos.get('instagram'), phone=datos.get('phone')):
        person = person_service.resolver(datos.get('name') or None, datos.get('email'), datos.get('instagram'),
                                         datos.get('phone'), fuente='ficha')
        existente = person_service.cliente_de(person)
        db.session.commit()
    return BookingService.create_or_update_client(datos, client_id=existente.id if existente else None)


@bp.route('/leads/search', methods=['GET'])
@login_required
def search_closer_leads():
    # El operador la usa para elegir el cliente destino al fusionar en Formularios (10/10/2026).
    if current_user.role not in ['closer', 'admin', 'setter', 'triage', 'operator', 'director_comercial']:
        return jsonify({"message": "Forbidden"}), 403
        
    query_str = request.args.get('q', '')
    if len(query_str) < 2: return jsonify([]), 200
    
    # Clientes por nombre, email, instagram o teléfono, por su persona, por cualquier dato suyo (un mail o
    # instagram secundario, docs/plan_personas.md) y por su perfil de Instagram: sin tildes ni mayúsculas y
    # por partes del nombre (ver `busqueda_personas`).
    from app.services import busqueda_personas
    filtro = busqueda_personas.filtro_clientes(query_str)
    if filtro is None:
        return jsonify([]), 200
    leads = Client.query.filter(filtro).order_by(Client.id.desc()).limit(20).all()

    results = []
    seen_emails = set()
    seen_instagrams = set()
    seen_phones = set()
    seen_personas = set()

    for l in leads:
        if l.person_uuid and l.person_uuid in seen_personas:
            continue
        if l.person_uuid:
            seen_personas.add(l.person_uuid)
        # Deduplicar contra otras filas Client duplicadas para la misma persona real (la
        # deduplicación automática de clientes no atrapa el 100% de los casos — ver
        # ClientDedupService) — de lo contrario el mismo cliente aparece varias veces en la
        # búsqueda, uno por cada fila duplicada.
        email_norm = l.email.strip().lower() if l.email else None
        ig_norm = l.instagram.strip().replace('@', '').lower() if l.instagram else None
        phone_norm = l.phone.strip()[-8:] if l.phone and len(l.phone.strip()) >= 8 else None
        if (email_norm and email_norm in seen_emails) or (ig_norm and ig_norm in seen_instagrams) or (phone_norm and phone_norm in seen_phones):
            continue
        if email_norm:
            seen_emails.add(email_norm)
        if ig_norm:
            seen_instagrams.add(ig_norm)
        if phone_norm:
            seen_phones.add(phone_norm)

        # Buscar cita más reciente en Appointment local
        appt = Appointment.query.filter_by(client_id=l.id).order_by(Appointment.start_time.desc()).first()
        appt_data = None
        if appt:
            setter_name = ""
            if appt.setter:
                setter_name = appt.setter.username or appt.setter.name or ""
            appt_data = {
                "id": appt.id,
                "start_time": appt.start_time.isoformat() if appt.start_time else None,
                "setter_name": setter_name,
                "examen": appt.examen or "",
                "result": appt.result or "",
                "closer_result": appt.closer_result or ""
            }
        else:
            # Buscar en agendas de Google Sheets (FinancialAgenda) por instagram o email
            from app.models.financial import FinancialAgenda
            from app.services import agenda_contacto_service

            fin_filtro = agenda_contacto_service.filtro(l.person_uuid, instagram=l.instagram, mail=l.email)
            if fin_filtro is not None:
                fin_agenda = FinancialAgenda.query.filter(fin_filtro).order_by(FinancialAgenda.date.desc()).first()
                if fin_agenda:
                    appt_data = {
                        "start_time": fin_agenda.date.isoformat() if fin_agenda.date else None,
                        "setter_name": fin_agenda.nombre or "",
                        "examen": ""
                    }
                    
        results.append({
            "id": l.id,
            "person_uuid": l.person_uuid,
            "username": l.full_name or l.email,
            "email": l.email,
            "phone": l.phone,
            "instagram": l.instagram,
            "grupo": l.grupo or "Grupo sin asignar",
            "appointment": appt_data
        })
        
    # Buscar en agendas de Google Sheets (FinancialAgenda) por coincidencia de nombre, email, instagram o teléfono
    from app.models.financial import FinancialAgenda
    from app.services import agenda_contacto_service
    fin_leads = agenda_contacto_service.precargar(FinancialAgenda.query.filter(
        FinancialAgenda.person_uuid.in_(busqueda_personas.personas(query_str)))
        .order_by(FinancialAgenda.date.desc()).limit(20).all())

    for fa in fin_leads:
        if fa.person_uuid and fa.person_uuid in seen_personas:
            continue
        contacto = fa.contacto()
        fa_email = contacto['mail'].strip().lower() if contacto['mail'] else None
        fa_ig = contacto['instagram'].strip().replace('@', '').lower() if contacto['instagram'] else None
        
        # Omitir duplicados ya listados como Client
        if (fa_email and fa_email in seen_emails) or (fa_ig and fa_ig in seen_instagrams):
            continue
            
        if fa_email:
            seen_emails.add(fa_email)
        if fa_ig:
            seen_instagrams.add(fa_ig)
            
        if fa.person_uuid:
            seen_personas.add(fa.person_uuid)
        results.append({
            "id": None,
            "person_uuid": fa.person_uuid,
            "username": contacto['lead'],
            "email": contacto['mail'],
            "phone": contacto['whatsapp'],
            "instagram": contacto['instagram'],
            "appointment": {
                "start_time": fa.date.isoformat() if fa.date else None,
                "setter_name": fa.nombre or "",
                "examen": ""
            }
        })
        
    return jsonify(results), 200


@bp.route('/leads/<int:client_id>/stage', methods=['GET'])
@login_required
def get_lead_stage(client_id):
    """Clasifica en qué etapa está un cliente (confirmación pendiente, llamada por reportar,
    seguimiento en curso o llamada cerrada/cobranza) para que el buscador global abra el modal
    correspondiente en vez del resumen genérico. Ver CloserFollowUpService.get_client_lead_stage."""
    if current_user.role not in ['closer', 'admin', 'setter', 'triage']:
        return jsonify({"message": "Forbidden"}), 403

    from app.services.closer_followup_service import CloserFollowUpService
    result = CloserFollowUpService.get_client_lead_stage(client_id, con_triage=current_user.tiene_rol('triage'))
    if result is None:
        return jsonify({"message": "Cliente no encontrado"}), 404
    # La persona del cliente (docs/plan_personas.md, Etapa 2a), para que el frontend la identifique.
    result['person_uuid'] = db.session.query(Client.person_uuid).filter(Client.id == client_id).scalar()
    return jsonify(result), 200


def _ocupado(appt, closer_id, inicio):
    """409 si mover `appt` a `inicio` o pasársela a `closer_id` pisa algo ocupado (manual.asegurar_libre); None si no."""
    from app.agendas_v2.manual import AgendaManualError, asegurar_libre

    try:
        asegurar_libre(appt, closer_id, inicio)
    except AgendaManualError as e:
        return jsonify({"error": e.mensaje, "codigo": e.codigo}), 409
    return None


@bp.route('/appointments/<int:id>', methods=['PATCH'])
@login_required
def update_appointment(id):
    if current_user.role not in ['closer', 'admin', 'setter']:
        return jsonify({"message": "Forbidden"}), 403
    
    appt = Appointment.query.get_or_404(id)
    # Cualquier closer puede configurar cualquier lead, no solo el suyo asignado (decisión del
    # usuario: bloquear por dueño solo generaba fricción sin necesidad real de aislamiento entre
    # closers). Los setters siguen limitados a lo que ellos mismos agendaron.
    if current_user.role not in ('admin', 'closer') and appt.setter_id != current_user.id:
        return jsonify({"message": "Forbidden"}), 403

    data = request.get_json() or {}
    old_start_time = appt.start_time
    if 'start_time' in data:
        try:
            # Format usually comes as ISO from frontend
            nuevo_inicio = datetime.fromisoformat(data['start_time'].replace('Z', ''))
        except ValueError:
            return jsonify({"error": "Invalid date format"}), 400
        if nuevo_inicio != old_start_time:
            ocupado = _ocupado(appt, appt.closer_id, nuevo_inicio)
            if ocupado:
                return ocupado
        appt.start_time = nuevo_inicio

    db.session.commit()
    if 'start_time' in data and old_start_time != appt.start_time:
        from app.agendas_v2 import evento_sigue
        evento_sigue.seguir(appt)

    # Este endpoint reemplaza start_time EN LA MISMA fila (no crea una agenda nueva) sin dejar
    # ningún rastro de la fecha anterior en ningún otro lado — se detectó revisando un caso real
    # donde, tras reagendar desde un seguimiento, no había forma de saber cuál había sido la
    # fecha original. Se deja el registro acá, después del commit, para no bloquear el
    # reagendado si el log llegara a fallar.
    if 'start_time' in data and old_start_time != appt.start_time:
        from app.services.booking_service import BookingService
        old_str = old_start_time.strftime('%d/%m/%Y %H:%M') if old_start_time else 'sin fecha'
        new_str = appt.start_time.strftime('%d/%m/%Y %H:%M')
        BookingService.log_lead_event(
            appt.id, current_user.id, 'reschedule',
            f"{current_user.username} reagendó la cita: {old_str} → {new_str}."
        )

    return jsonify({"message": "Agenda actualizada con éxito"}), 200

@bp.route('/appointments/<int:id>', methods=['GET'])
@login_required
def get_appointment(id):
    if current_user.role not in ['closer', 'admin', 'setter']:
        return jsonify({"message": "Forbidden"}), 403
    
    appt = Appointment.query.get_or_404(id)
    if current_user.role != 'admin' and appt.closer_id != current_user.id and appt.setter_id != current_user.id:
        return jsonify({"message": "Forbidden"}), 403
        
    return jsonify({
        "id": appt.id,
        "lead_name": appt.client.full_name if appt.client else 'Sin Nombre',
        "client_id": appt.client_id,
        "person_uuid": appt.client.person_uuid if appt.client else None,
        "start_time": appt.start_time.isoformat(),
        "last_stage": appt.last_stage,
        "result": appt.result,
        "closer_result": appt.closer_result,
        "is_rescheduled": appt.is_rescheduled,
        "phone": appt.client.phone if appt.client else '',
        "type": appt.origin or 'Manual'
    }), 200

@bp.route('/appointments', methods=['POST'])
@login_required
def create_appointment():
    # El triage también carga a mano las agendas que tomó por fuera de Thalamus (la suya, como el closer).
    if current_user.role not in ['closer', 'admin', 'setter', 'triage']:
        return jsonify({"message": "Forbidden"}), 403
    
    data = request.get_json() or {}
    start_time_str = data.get('start_time')
    lead_id = data.get('lead_id')
    client_data = data.get('client_data')

    if not start_time_str:
        return jsonify({"error": "Faltan datos requeridos (start_time)"}), 400

    if not lead_id and not client_data:
        return jsonify({"error": "Debe seleccionar un cliente o crear uno nuevo"}), 400
        
    try:
        from app.services.booking_service import BookingService
        
        if not lead_id and client_data:
            client = _cliente_por_persona(client_data)
            lead_id = client.id

        start_time = None
        try:
            start_time = datetime.fromisoformat(start_time_str.replace('Z', ''))
        except Exception:
            for fmt in ('%Y-%m-%dT%H:%M:%S', '%Y-%m-%dT%H:%M', '%Y-%m-%d %H:%M:%S', '%Y-%m-%d %H:%M', '%Y-%m-%d'):
                try:
                    start_time = datetime.strptime(start_time_str.split('.')[0].replace('Z', ''), fmt)
                    break
                except Exception:
                    pass

        if not start_time:
            return jsonify({"error": "Formato de fecha inválido (start_time)"}), 400

        cliente = Client.query.get(lead_id)
        if not cliente:
            return jsonify({"error": "No se encontró el cliente indicado para esta agenda."}), 400

        from app.models import User
        target_closer_id = current_user.id if current_user.role in ('closer', 'triage') else (data.get('closer_id') or current_user.id) # Fallback mostly for admins/setters to pick closer
        closer = User.query.get(target_closer_id)
        if not closer:
            return jsonify({"error": "No se encontró el closer de esta agenda."}), 400

        # Mismo camino que una reserva de Thalamus: Meet con invitación al lead, payload, avisos y la
        # pregunta de qué hacer si el lead ya tiene una agenda abierta (app/agendas_v2/manual.py).
        from app.agendas_v2 import a_triage, manual
        try:
            appt, con_evento = manual.agendar(
                cliente, closer, start_time, current_user, via='nueva_agenda',
                fuente=data.get('origin') or 'Manual Closer', decision=data.get('si_ya_tiene'),
                sesion=a_triage.sesion_propia_de(closer) if closer.role == 'triage' else None)
        except manual.AgendaManualError as e:
            return jsonify({"error": e.mensaje, "codigo": e.codigo, **e.datos}), 409

        return jsonify({"message": "Agenda creada", "id": appt.id, "con_evento": con_evento}), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400
@bp.route('/appointments/<int:id>/process', methods=['POST'])
@login_required
def process_agenda(id):
    # Reportar una agenda es del closer (la ficha tampoco deja al setter): setter y triage podían marcar
    # «No Show» en la agenda de cualquier closer.
    if current_user.role not in ['closer', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    data = request.get_json() or {}
    if 'role' not in data:
        data['role'] = 'closer' if current_user.role == 'closer' else 'setter'
    try:
        CloserService.process_agenda(current_user.id, id, data, is_admin=(current_user.role == 'admin'))
        return jsonify({"message": "Agenda procesada"}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400

@bp.route('/leads/<int:id>/comments', methods=['GET'], strict_slashes=False)
@login_required
def get_lead_comments(id):
    if current_user.role not in ['closer', 'admin', 'setter', 'triage']:
        return jsonify({"message": "Forbidden"}), 403
        
    from flask import current_app
    from app.models import Client
    from datetime import datetime

    def _format_date(dt):
        if not dt:
            return datetime.utcnow().isoformat()
        if isinstance(dt, str):
            return dt
        if hasattr(dt, 'isoformat'):
            return dt.isoformat()
        return str(dt)

    try:
        from app.services import avisos_service, lead_log_service

        client = Client.query.get(id)
        avisos_service.marcar_leidos(current_user, client.person_uuid if client else None)
        
        combined = []
        seen_texts = set()

        # 1. Observaciones, dolores y objeciones históricas registradas en la ficha del lead
        if client:
            obs_val = getattr(client, 'observaciones', None)
            if obs_val and str(obs_val).strip():
                txt = f"[Observación Call Confirmer Histórica]: {str(obs_val).strip()}"
                combined.append({
                    "id": f"obs_{client.id}",
                    "text": txt,
                    "author": "Call Confirmer",
                    "created_at": _format_date(client.created_at)
                })
                seen_texts.add(txt.lower())

            dol_val = getattr(client, 'dolores', None)
            if dol_val and str(dol_val).strip():
                txt = f"[Dolores Registrados]: {str(dol_val).strip()}"
                if txt.lower() not in seen_texts:
                    combined.append({
                        "id": f"dol_{client.id}",
                        "text": txt,
                        "author": "Sistema",
                        "created_at": _format_date(client.created_at)
                    })
                    seen_texts.add(txt.lower())

            obj_val = getattr(client, 'objeciones', None)
            if obj_val and str(obj_val).strip():
                txt = f"[Objeciones Registradas]: {str(obj_val).strip()}"
                if txt.lower() not in seen_texts:
                    combined.append({
                        "id": f"obj_{client.id}",
                        "text": txt,
                        "author": "Sistema",
                        "created_at": _format_date(client.created_at)
                    })
                    seen_texts.add(txt.lower())

        # 2. Las notas del log de la persona (docs/plan_notas_avisos_settings.md)
        for e in lead_log_service.notas_de(client.person_uuid if client else None):
            if e.description.strip().lower() not in seen_texts:
                combined.append({
                    "id": f"log_{e.id}",
                    "text": e.description.strip(),
                    "author": e.user.username if e.user else "Sistema",
                    "created_at": _format_date(e.created_at)
                })
                seen_texts.add(e.description.strip().lower())

        # Ordenar cronológicamente descendente
        combined.sort(key=lambda x: str(x["created_at"]), reverse=True)
        puuid = client.person_uuid if client else None
        for item in combined:
            item["person_uuid"] = puuid
        return jsonify(combined), 200

    except Exception as err:
        current_app.logger.error(f"[GET LEAD COMMENTS ERROR]: {err}")
        return jsonify([]), 200

@bp.route('/leads/<int:id>/comments', methods=['POST'], strict_slashes=False)
@login_required
def add_lead_comment(id):
    if current_user.role not in ['closer', 'admin', 'setter', 'triage']:
        return jsonify({"message": "Forbidden"}), 403
        
    data = request.get_json() or {}
    text = data.get('text')
    if not text: return jsonify({"error": "Texto requerido"}), 400
    
    from app.models import Client
    from app.models.crm import LeadEventLog
    from app.services import avisos_service, lead_log_service

    client = Client.query.get(id)
    if not client:
        return jsonify({"error": "Cliente no encontrado"}), 404
    entrada = lead_log_service.nota(text, current_user, cliente=client)
    db.session.flush()

    # A quién se avisa (avisos_service): los elegidos o, si no, quien escribió la última nota de este lead
    # que no sea uno mismo (responderle).
    destinatarios = [int(u) for u in (data.get('target_user_ids') or [])]
    if not destinatarios:
        ultima = (LeadEventLog.query.filter(LeadEventLog.person_uuid == client.person_uuid,
                                            LeadEventLog.action_type.in_(lead_log_service.TIPOS_NOTA),
                                            LeadEventLog.user_id.isnot(None),
                                            LeadEventLog.user_id != current_user.id,
                                            LeadEventLog.id != entrada.id)
                  .order_by(LeadEventLog.created_at.desc()).first()) if client.person_uuid else None
        destinatarios = [ultima.user_id] if ultima else []
    if destinatarios:
        avisos_service.avisar('nota', 'grupo', destinatarios,
                              f"Nota sobre {client.full_name or client.instagram or 'un lead'}",
                              f'{current_user.username}: {text}', origen='log', origen_id=entrada.id,
                              person_uuid=client.person_uuid)

    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return error_interno(e)

    return jsonify({"message": "Comentario agregado", "comment": {
        "id": entrada.id,
        "text": entrada.description,
        "author": current_user.username,
        "created_at": entrada.created_at.isoformat()
    }}), 201

# GET /stats («Tus Estadísticas» del closer) se retiró el 10/10/2026: su única pantalla,
# closer/dashboard/StatisticsPage, estaba importada en App.jsx y ninguna ruta la dibujaba. Las
# métricas del closer salen de `CloserService.get_comprehensive_stats` por el dashboard del closer
# y por /public/closer-stats.


def _latest_enrollment_date(client_id):
    """Fecha de ingreso al programa de un cliente: su venta 'new' más vieja (`sale_service.fecha_de_ingreso`),
    o None."""
    if not client_id:
        return None
    from app.services.sale_service import fecha_de_ingreso
    fecha = fecha_de_ingreso(db.session.get(Client, client_id))
    return fecha.isoformat() if fecha else None


def _ventas_de(clientes):
    """{client_id: cuántas ventas tiene su persona} para el «✓ N cierres» de las listas de agendas
    (`closer_ventas_service.cantidades`; antes, sus inscripciones)."""
    from app.services.closer_ventas_service import cantidades
    return cantidades(clientes)


def _normalize_phone_digits(phone):
    # Últimos 8 dígitos (suficiente para no confundir dos números distintos, pero tolera que un
    # lado tenga el código de país y el otro no, o distinto formato de espacios/guiones/'+').
    import re
    if not phone:
        return None
    digits = re.sub(r'\D', '', str(phone))
    return digits[-8:] if len(digits) >= 8 else None

def _normalize_instagram_handle(ig):
    if not ig or not isinstance(ig, str):
        return None
    v = ig.strip().lstrip('@').lower()
    return v or None

def _form_data_has_useful_answers(fd):
    # Client.form_data casi siempre existe como columna (server_default), pero para la mayoría
    # de los leads guarda solo el literal `null` o metadatos de contacto sin ninguna respuesta
    # real de calificación — sin esto, cualquier fd no-vacío se mostraba como "completado".
    if not isinstance(fd, dict):
        return False
    ignore = {'nombre', 'telefono', 'instagram', 'fuente_form', 'submitted_at'}
    return any(k not in ignore and fd.get(k) not in (None, '', 'n/a') for k in fd)

def _recover_form_data_by_contact(client):
    # El formulario de calificación de n8n (Client.form_data) a veces queda en un Client distinto
    # del que terminó vinculado a la Appointment real (ej. el matching por instagram/teléfono al
    # momento de la sumisión no encontró al cliente porque todavía no existía, o el formato del
    # teléfono no coincidía exactamente) — acá se reintenta el cruce en el momento de mostrar el
    # modal, tolerando formatos de teléfono distintos (comparando solo los últimos 8 dígitos).
    if not client:
        return None
    email = (client.email or '').strip().lower() or None
    ig = _normalize_instagram_handle(client.instagram)
    phone_digits = _normalize_phone_digits(client.phone)
    if not email and not ig and not phone_digits:
        return None

    from app.models import Client
    from sqlalchemy import func, or_

    # Otro cliente de la misma persona (un duplicado sin fusionar) también tiene su formulario.
    filters = [Client.person_uuid == client.person_uuid] if client.person_uuid else []
    if email:
        filters.append(func.lower(Client.email) == email)
    if ig:
        filters.append(func.lower(Client.instagram) == ig)
    if phone_digits:
        filters.append(Client.phone.like(f"%{phone_digits}%"))
    if not filters:
        return None

    candidates = Client.query.filter(Client.id != client.id, Client.form_data.isnot(None), or_(*filters)).all()

    best_fd, best_submitted = None, ''
    for cand in candidates:
        fd = cand.form_data if isinstance(cand.form_data, dict) else None
        if not _form_data_has_useful_answers(fd):
            continue
        submitted = fd.get('submitted_at') or ''
        if best_fd is None or submitted > best_submitted:
            best_fd, best_submitted = fd, submitted
    return best_fd

def _format_appointment_for_deck(a, recover_form=False):
    # Formatear cita para el mazo Closer con datos de contacto y triage
    from app.models import SurveyAnswer, SurveyQuestion
    survey_answers = []
    if a.client_id:
        answers_query = db.session.query(SurveyAnswer, SurveyQuestion).join(SurveyQuestion).filter(SurveyAnswer.client_id == a.client_id).all()
        for answer, question in answers_query:
            survey_answers.append({
                "question": question.text,
                "answer": answer.answer
            })

    # Respuestas del formulario de calificación que llega por n8n. Viven en Client.form_data (JSON
    # suelto, ver POST /public/financial-agendas/form), NO en SurveyAnswer — esa tabla es la
    # encuesta propia de la página de reserva, otro origen distinto. La pestaña "Formulario" del
    # modal solo leía survey_answers, así que un lead que sí había respondido el formulario de n8n
    # aparecía como si no hubiera respondido nada.
    # Una agenda de Agendas 2.0 trae su propio formulario (agenda_payload): ver formulario_lead.py.
    from app.services.formulario_lead import form_data_de
    form_data = form_data_de(a.client, a)
    # Si el cliente vinculado a esta cita no tiene respuestas útiles, se intenta recuperar el
    # formulario real desde otro Client con el mismo teléfono/correo/instagram (ver
    # _recover_form_data_by_contact). Solo se activa cuando `recover_form=True` (vista de un lead
    # puntual en el modal) — evitar esta búsqueda extra por cada tarjeta del mazo cuando se listan
    # muchas citas a la vez (GET /deck), donde sería un N+1 innecesario.
    form_data_recovered = False
    if recover_form and a.client and not _form_data_has_useful_answers(form_data):
        recovered = _recover_form_data_by_contact(a.client)
        if recovered:
            form_data = recovered
            form_data_recovered = True
    # Resolver dinámicamente el resultado real del confirmer sin depender de campos corrompidos históricos
    from app.models.financial import FinancialAgenda
    from app.agendas_v2.manual import tipo_de_llamada
    from sqlalchemy import or_
    from datetime import timedelta

    # Etapas del pipeline propio de confirmaciones del Closer (ovLead / step('confirm')).
    # Una vez que el Closer tomó acción sobre el lead acá, ese estado es autoritativo y
    # no debe ser pisado por el estado (potencialmente desactualizado) de FinancialAgenda.
    CLOSER_CONFIRM_STAGES = ('por_confirmar', 'conversando', 'confirmado')

    a_result_lower = a.result.strip().lower() if a.result else ''
    confirmer_result = "Pendiente"
    if a.result and a_result_lower not in ('show up', 'no show', 'cerrada', 'cerrado', '2th call', '2da call', 'follow up', 'show_up', 'no_show', 'cerrado/a'):
        confirmer_result = a.result
    if a.client and a.start_time and a_result_lower not in CLOSER_CONFIRM_STAGES:
        client = a.client
        start_search = a.start_time - timedelta(hours=12)
        end_search = a.start_time + timedelta(hours=12)
        
        from app.services import agenda_contacto_service
        filtro = agenda_contacto_service.filtro(client.person_uuid, instagram=client.instagram, mail=client.email)

        agenda = None
        if filtro is not None:
            agenda = FinancialAgenda.query.filter(
                filtro,
                FinancialAgenda.date >= start_search,
                FinancialAgenda.date <= end_search
            ).first()
            
        if agenda:
            estado_clean = str(agenda.estado).strip().lower() if agenda.estado else ""
            if estado_clean in ('pendiente', '', 'agendado', 'confirmado', 'sin respuesta', 'contactado', 'cancelada', 'reagendada'):
                if estado_clean in ('pendiente', ''):
                    confirmer_result = 'Pendiente'
                elif estado_clean == 'agendado':
                    confirmer_result = 'Agendado'
                elif estado_clean == 'confirmado':
                    confirmer_result = 'Confirmado'
                elif estado_clean == 'sin respuesta':
                    confirmer_result = 'Sin respuesta'
                elif estado_clean == 'contactado':
                    confirmer_result = 'Contactado'
                elif estado_clean == 'cancelada':
                    confirmer_result = 'Cancelada'
                elif estado_clean == 'reagendada':
                    confirmer_result = 'Reagendada'
                else:
                    confirmer_result = agenda.estado
            else:
                # Si el estado de la agenda es de Closer (ej. No Show), y a.result no es de Closer, lo usamos
                if a.result and a.result.strip().lower() not in ('show up', 'no show', 'cerrada', 'cerrado', '2th call', '2da call'):
                    confirmer_result = a.result
            
    return {
        "id": a.id,
        "client_id": a.client_id,
        "person_uuid": a.client.person_uuid if a.client else None,
        "lead_name": a.client.full_name or "Sin Nombre" if a.client else "Sin Cliente",
        "email": a.client.email if a.client else "",
        "phone": a.client.phone if a.client else "",
        "instagram": a.client.instagram if a.client else "",
        "grupo": (a.client.grupo if a.client else None) or "Grupo sin asignar",
        "start_time": a.start_time.isoformat() if a.start_time else None,
        "origin": a.origin,
        "result": confirmer_result,
        "closer_result": a.closer_result or "Pendiente",
        # Si se presentó la oferta: la tarjeta de Reportar saca de acá la tasa de presentación.
        "offer_presented": a.offer_presented,
        "is_rescheduled": a.is_rescheduled,
        # 'primera', 'segunda' o 'momentum': la tarjeta lo dice y las métricas lo separan.
        "tipo_llamada": tipo_de_llamada(a),
        "ig_chat_link": a.ig_chat_link or "",
        "keyword": a.keyword or "",
        "setter_notes": a.setter_notes or "",
        "closer_notes": a.closer_notes or "",
        "linked_call": a.linked_call or "",
        "setter_id": a.setter_id,
        "setter_name": a.setter.username if a.setter else "Sin Setter",
        "survey_answers": survey_answers,
        "form_data": form_data,
        "form_data_recovered": form_data_recovered,
        "setter_processed": a.setter_processed,
        "closer_processed": a.closer_processed,
        "fecha_seguimiento": getattr(a, 'fecha_seguimiento', None),
        "fecha_seguimiento_cobro": getattr(a, 'fecha_seguimiento_cobro', None),
        "seguimiento_realizado": bool(getattr(a, 'seguimiento_realizado', False)) if getattr(a, 'seguimiento_realizado', None) is not None else False,
        "seguimiento_tipo": getattr(a, 'seguimiento_tipo', None),
        "seguimiento_sub": getattr(a, 'seguimiento_sub', None),
        "seguimiento_intento": getattr(a, 'seguimiento_intento', None) or 1,
        "pre_call_reminder_at": a.pre_call_reminder_at.isoformat() if getattr(a, 'pre_call_reminder_at', None) else None,
        "followup_reminder_enabled": bool(getattr(a, 'followup_reminder_enabled', False)),
        "followup_reminder_time": getattr(a, 'followup_reminder_time', None),
        "examen": a.examen or "",
        # Fecha de ingreso al programa (su primera venta 'new') — distinta de start_time
        # (que es la fecha de la cita/agenda). Solo existe si el cliente ya compró.
        "enrollment_date": _latest_enrollment_date(a.client_id),
        # Closer dueño actual del lead, para el selector de "Reasignar a otro closer" en el modal.
        "closer_id": a.closer_id,
        "closer_name": a.closer.username if a.closer else None
    }

@bp.route('/deck', methods=['GET'])
@login_required
def get_closer_deck():
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
        
    date_range = request.args.get('date_range', 'all')
    step = request.args.get('step')
    start_date = None
    today = date.today()
    if date_range == 'today':
        start_date = datetime.combine(today, datetime.min.time())
    elif date_range == 'week':
        start_date = datetime.combine(today - timedelta(days=7), datetime.min.time())
    elif date_range == 'month':
        start_date = datetime.combine(today - timedelta(days=30), datetime.min.time())
    
    from sqlalchemy import or_
    
    selected_date_str = request.args.get('selected_date') or today.isoformat()

    if step == 'confirmations':
        # Pipeline de confirmación: citas sin procesar por el closer, desde hoy en adelante
        # (sin límite superior) — pre-contacto para llamadas que todavía no ocurrieron. Las
        # vencidas (de días anteriores) NO deben aparecer acá: eso es intencional, confirmado
        # por el usuario. Antes (4 de agosto) esta vista también absorbía el backlog de vencidas
        # con una ventana de 30 días, porque en ese momento "Llamadas" las excluía por completo
        # y quedaban huérfanas. Ya no es necesario: "Llamadas" ahora incluye todo lo vencido sin
        # procesar sin importar el estado de confirmación en que haya quedado (ver bitácora), así
        # que el backlog vive únicamente ahí — evita que la misma cita aparezca duplicada en las
        # dos pestañas.
        try:
            today_local = datetime.strptime(selected_date_str, '%Y-%m-%d').date()
        except ValueError:
            today_local = date.today()
        start_utc, _ = _user_day_bounds_utc(current_user, today_local)
        # Las canceladas y reagendadas desde Confirmación (`result`) no se confirman más: salen
        # del tablero, igual que en Llamadas. Antes caían en "Por confirmar" (02/10/2026).
        query = Appointment.query.filter(
            Appointment.start_time >= start_utc,
            Appointment.closer_processed == False,
            or_(Appointment.closer_result == 'Pendiente', Appointment.closer_result == None, Appointment.closer_result == ''),
            or_(
                Appointment.result.notin_(['Cancelado', 'Cancelada', 'Reagendado', 'Reagendada']),
                Appointment.result == None,
                Appointment.result == ''
            )
        )
    elif step == 'calls':
        # Llamadas cuyo horario ya llegó (o es de hoy) y el closer nunca reportó qué pasó
        # realmente (Show up / No Show / Canceló), de la fecha seleccionada hacia atrás.
        # Antes exigía `result` ya en 'Confirmado'/2da call explícito, lo que dejaba afuera
        # para siempre cualquier cita atascada en un estado intermedio de confirmación
        # (Contactado, conversando, o directamente nunca tocada) apenas pasaba su horario —
        # aunque la llamada ya hubiera ocurrido (o no) y siguiera sin closer_result terminal.
        # Esto también dejaba esas citas fuera del pool de Seguimientos (CloserFollowUpService.
        # _base_query exige un closer_result ya terminal para poder derivar el tipo), así que
        # este mismo cambio destraba ambas pestañas. Se excluyen Cancelada/Reagendada, que
        # pertenecen a la pestaña "Reagendar".
        try:
            today_local = datetime.strptime(selected_date_str, '%Y-%m-%d').date()
        except ValueError:
            today_local = date.today()

        _, end_utc = _user_day_bounds_utc(current_user, today_local)

        query = Appointment.query.filter(
            Appointment.start_time <= end_utc,
            Appointment.closer_processed == False,
            or_(
                Appointment.closer_result == 'Pendiente',
                Appointment.closer_result == None,
                Appointment.closer_result == '',
                Appointment.closer_result == '2da call'
            ),
            or_(
                Appointment.result.notin_(['Cancelado', 'Cancelada', 'Reagendado', 'Reagendada']),
                Appointment.result == None,
                Appointment.result == ''
            )
        )
    elif step == 'agendas':
        # Mantener compatibilidad con agendas anteriores
        try:
            today_local = datetime.strptime(selected_date_str, '%Y-%m-%d').date()
        except ValueError:
            today_local = date.today()

        start_utc, end_utc = _user_day_bounds_utc(current_user, today_local)

        query = Appointment.query.filter(
            Appointment.start_time >= start_utc,
            Appointment.start_time <= end_utc
        )
    elif step == 'seguimientos':
        query = Appointment.query.filter(
            or_(
                Appointment.fecha_seguimiento.like(f"{selected_date_str}%"),
                Appointment.fecha_seguimiento_cobro.like(f"{selected_date_str}%")
            ),
            or_(Appointment.seguimiento_realizado == False, Appointment.seguimiento_realizado == None)
        )
    elif step == 'reagendar':
        query = Appointment.query.filter(
            or_(Appointment.closer_result.in_(['Reagendado', 'Cancelado', 'Reagendada', 'Cancelada']), Appointment.is_rescheduled == True)
        )
    else:
        # Cola por defecto de leads pendientes (excluye canceladas/reagendadas por confirmer)
        query = Appointment.query.filter(
            or_(Appointment.closer_result == 'Pendiente', Appointment.closer_result == None, Appointment.closer_result == ''),
            Appointment.closer_processed == False,
            or_(Appointment.result.notin_(['Cancelado', 'Cancelada', 'Reagendado', 'Reagendada']), Appointment.result == None, Appointment.result == '')
        )
        if start_date:
            query = query.filter(Appointment.start_time >= start_date)

    if current_user.role != 'admin':
        # Cada cuenta confirma solo sus agendas: el triage ya no confirma las A y B de closing (27/10/2026).
        # El triage ve en Confirmaciones todas las agendas de los closers, confirmadas o no (ADR-W200).
        if step == 'confirmations':
            # Las de otros closers que ya pasaron van aparte, a «Ya pasaron» (`pasadas=1`, ADR-W580).
            from app.services import confirma_por_todos as cpt
            if request.args.get('pasadas') == '1' and cpt.confirma_por_todos(current_user):
                query = cpt.pasadas_de_closers(current_user, datetime.utcnow())
            else:
                query = cpt.sin_pasadas_de_otros(cpt.acotar(query, current_user), current_user, datetime.utcnow())
        else:
            query = query.filter_by(closer_id=current_user.id)

    appointments = query.order_by(Appointment.start_time.asc()).all()
    if step == 'confirmations':
        from app.services.agendas_vigentes import una_por_persona
        appointments = una_por_persona(appointments, datetime.utcnow())

    # Las notas nuevas avisan por `avisos_service` (docs/plan_notas_avisos_settings.md): mismo punto.
    from app.services.avisos_service import personas_con_notas_sin_leer
    unread_person_uuids = personas_con_notas_sin_leer(current_user)

    formatted_appointments = []
    for a in appointments:
        formatted = _format_appointment_for_deck(a)
        formatted["unread_comment"] = bool(a.person_uuid and a.person_uuid in unread_person_uuids)
        # Progreso del wizard de confirmación (ver Appointment.confirmation_* en
        # app/models/booking.py) — se agrega acá en vez de en _format_appointment_for_deck para
        # no tocar esa función (en revisión paralela por otro fix sin relación con esto).
        formatted["confirmation_stage"] = a.confirmation_stage
        formatted["confirmation_contact_status"] = a.confirmation_contact_status
        formatted["confirmation_pain_points"] = a.confirmation_pain_points
        formatted["segmento"] = a.segmento
        formatted["segmento_puntos"] = a.segmento_puntos
        # Un lead A/B o una Momentum tomó su horario (desplazar.py): sigue en pie, hay que reagendarla.
        formatted["desplazada"] = bool(a.desplazada_por_id)
        # El lead avisó al agendar que ningún horario le sirve (ADR-W199): sigue en pie, hay que reagendarla.
        formatted["sin_horario"] = sin_horario.de(a)
        # Lo que dejó el closer al agendar la 2ª llamada para quien confirma (ADR-W339).
        formatted["mensaje_confirmacion"] = segunda_llamada_opciones.mensaje_de(a)
        formatted["viene_de_triage"] = bool(a.agenda_triage_id)
        # Quién toma la llamada: el calendario de Confirmar separa las de triage de las de closing.
        formatted["closer_role"] = a.closer.role if a.closer else None
        formatted_appointments.append(formatted)
        
    formatted_appointments.sort(key=lambda x: 0 if x.get('unread_comment', False) else 1)

    return jsonify(formatted_appointments), 200


@bp.route('/deck/counts', methods=['GET'])
@login_required
def get_closer_deck_counts():
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403

    _maybe_auto_archive_backlog()

    selected_date_str = request.args.get('selected_date')
    today = date.today()
    if not selected_date_str:
        selected_date_str = today.isoformat()
        
    try:
        today_local = datetime.strptime(selected_date_str, '%Y-%m-%d').date()
    except ValueError:
        today_local = date.today()

    start_utc, end_utc_calls = _user_day_bounds_utc(current_user, today_local)

    query_confirmations = Appointment.query.filter(
        Appointment.start_time >= start_utc,
        Appointment.closer_processed == False,
        or_(Appointment.closer_result == 'Pendiente', Appointment.closer_result == None, Appointment.closer_result == ''),
        # Las mismas que el tablero (`/deck?step=confirmations`): sin las canceladas ni reagendadas.
        or_(
            Appointment.result.notin_(['Cancelado', 'Cancelada', 'Reagendado', 'Reagendada']),
            Appointment.result == None,
            Appointment.result == ''
        )
    )
    
    query_calls = Appointment.query.filter(
        Appointment.start_time <= end_utc_calls,
        Appointment.closer_processed == False,
        or_(
            Appointment.closer_result == 'Pendiente',
            Appointment.closer_result == None,
            Appointment.closer_result == '',
            Appointment.closer_result == '2da call'
        ),
        or_(
            Appointment.result.notin_(['Cancelado', 'Cancelada', 'Reagendado', 'Reagendada']),
            Appointment.result == None,
            Appointment.result == ''
        )
    )
    
    if current_user.role != 'admin':
        # Las mismas que su tablero de Confirmaciones: el triage cuenta también las de los closers (ADR-W200).
        from app.services import confirma_por_todos as cpt
        query_confirmations = cpt.sin_pasadas_de_otros(cpt.acotar(query_confirmations, current_user), current_user,
                                                       datetime.utcnow())
        query_calls = query_calls.filter_by(closer_id=current_user.id)

    # "Confirmadas" dentro del propio pool de confirmaciones: una cita puede tener
    # `closer_result` todavía en Pendiente (el closer no la procesó formalmente) pero `result`
    # ya en "Confirmado" (estado heredado de otro lado, ej. el confirmer) — el Kanban de
    # "① Confirmar" ya las agrupa aparte (columna "Confirmado", ✓ listo · espera su fecha) sin
    # sacarlas del pool. Antes el badge "hecho/total" de la navegación usaba `dailyActivity.
    # confirmados_hoy` (confirmaciones registradas HOY por el closer) como "hecho", que no tiene
    # nada que ver con este estado — una cita confirmada hace días pero recién visible hoy en el
    # pool seguía contando como "0 hechas" pese a que el propio Kanban la mostraba resuelta.
    # Reportado por el usuario (28/ago/2026): "dice cero de nueve, pero tiene una agenda
    # inconfirmada [ya confirmada]... debería decir uno de nueve".
    from sqlalchemy import func
    # Lo mismo que muestra el tablero: una tarjeta por persona (agendas_vigentes.una_por_persona).
    from app.services.agendas_vigentes import una_por_persona
    pool_confirmaciones = una_por_persona(query_confirmations.order_by(Appointment.start_time.asc()).all(),
                                          datetime.utcnow())
    confirmations_done = sum(1 for a in pool_confirmaciones if (a.result or '').strip().lower() == 'confirmado')

    # "Reportadas" del día seleccionado: mismo criterio que ya usa el Kanban de "② Reportar"
    # para su columna "Reportadas" (`/deck?step=agendas` + `closer_processed`) — acotado a ESE
    # día, a diferencia de `query_calls` (pendientes) que es un backlog sin límite inferior.
    # Mismo bug que confirmaciones: el badge usaba `dailyActivity.show_ups` ("reportado HOY"),
    # que no cuenta una llamada reportada en un día anterior pero todavía visible en el pool del
    # día seleccionado.
    query_calls_done = Appointment.query.filter(
        Appointment.start_time >= start_utc,
        Appointment.start_time <= end_utc_calls,
        Appointment.closer_processed == True
    )
    if current_user.role != 'admin':
        query_calls_done = query_calls_done.filter_by(closer_id=current_user.id)
    calls_done = query_calls_done.count()

    # "Seguimientos a hacer hoy" tiene que ser la misma cuenta que ve el closer al abrir la
    # pestaña ③ Seguimientos (CloserFollowUpService.get_today_grouped): vencidos + de hoy, con
    # el tipo efectivo derivado cuando el closer nunca etiquetó explícitamente la cita. La
    # query anterior (fecha_seguimiento LIKE 'hoy%') solo contaba seguimientos con fecha EXACTA
    # de hoy — cualquier backlog atrasado (la inmensa mayoría en la práctica) quedaba afuera,
    # por eso el contador casi siempre marcaba 0 pese a haber trabajo real pendiente.
    from app.services.closer_followup_service import CloserFollowUpService
    seg_closer_id = current_user.id if current_user.role != 'admin' else None
    seg_grouped = CloserFollowUpService.get_today_grouped(seg_closer_id, selected_date_str)
    seguimientos_count = sum(len(v) for v in seg_grouped.values())

    # «Ya pasaron» del triage: una por persona, como el tablero (ADR-W580).
    pasadas = 0
    if current_user.role != 'admin':
        from app.services import confirma_por_todos as cpt
        if cpt.confirma_por_todos(current_user):
            pasadas = len(una_por_persona(cpt.pasadas_de_closers(current_user, datetime.utcnow()).all(),
                                          datetime.utcnow()))

    return jsonify({
        "confirmations": len(pool_confirmaciones),
        "confirmations_done": confirmations_done,
        "pasadas": pasadas,
        "calls": query_calls.count(),
        "calls_done": calls_done,
        "seguimientos": seguimientos_count
    }), 200


def _dia_reportable(user, valor):
    """El día que el closer quiere reportar: hoy o ayer, en SU zona horaria (no la del servidor).

    Sin fecha es hoy, como siempre. Ayer se admite para que un closer que se fue sin cerrar el día
    lo pueda mandar a la mañana siguiente; más atrás no, porque un reporte de hace una semana ya
    no es un cierre del día sino una corrección, y eso va por la carga de Operaciones. Una fecha
    futura tampoco: ese día todavía no tiene nada que reportar.

    Devuelve `(dia, hoy, None)` o `(None, hoy, respuesta_400)` -`hoy` una sola vez, para que la
    respuesta no pueda mezclar dos "hoy" distintos si el pedido cruza la medianoche-. El 400 trae
    `today`/`yesterday` para que el frontend se resincronice si su "hoy" (el del navegador) no
    coincide con el del closer, p. ej. un admin simulando a un closer de otro país justo alrededor
    de la medianoche."""
    from app.services.user_time_service import hoy_del_usuario
    hoy = hoy_del_usuario(user)
    ayer = hoy - timedelta(days=1)
    if not valor:
        return hoy, hoy, None
    try:
        dia = datetime.strptime(str(valor), '%Y-%m-%d').date()
    except ValueError:
        dia = None
    if dia in (hoy, ayer):
        return dia, hoy, None
    if dia is None:
        motivo = "Fecha inválida: se espera 'AAAA-MM-DD'."
    elif dia > hoy:
        motivo = "Ese día todavía no llegó: solo se puede reportar hoy o ayer."
    else:
        motivo = "Solo se puede reportar hoy o ayer."
    return None, hoy, (jsonify({"error": motivo, "today": hoy.isoformat(), "yesterday": ayer.isoformat()}), 400)


def _estado_de_ayer(user, ayer, reporte_de_ayer):
    """Si ayer quedó sin reportar. Cuenta solo si ayer hubo algo que reportar -tuvo agendas-, que
    es el mismo criterio con el que la dirección marca un día como "sin cargar" en la constancia
    (`comercial_reporte.constancia`): un domingo sin agendas no es una deuda, y avisarlo todos los
    lunes empujaría a mandar reportes vacíos."""
    from app.services.user_time_service import limites_dia_utc
    inicio, fin = limites_dia_utc(user, ayer)
    agendas = Appointment.query.filter(
        Appointment.closer_id == user.id,
        Appointment.start_time >= inicio,
        Appointment.start_time <= fin
    ).count()
    return {
        "date": ayer.isoformat(),
        "sent": bool(reporte_de_ayer),
        "agendas": agendas,
        "unreported": not reporte_de_ayer and agendas > 0,
    }


@bp.route('/deck/daily-report', methods=['GET'])
@login_required
def get_daily_report_status():
    """Consulta si ya existe un reporte guardado para el closer autenticado en una fecha dada
    (hoy por defecto, o ayer — ver `_dia_reportable`) y precarga lo que ya se había escrito
    (slots/reflexión). Dice además si ayer quedó sin reportar, para el aviso de "Cerrar el día"."""
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403

    day_local, hoy, error = _dia_reportable(current_user, request.args.get('date'))
    if error:
        return error
    ayer = hoy - timedelta(days=1)

    from app.models import CloserDailyReport
    report = CloserDailyReport.query.filter_by(closer_id=current_user.id, date=day_local).first()
    reporte_de_ayer = report if day_local == ayer else CloserDailyReport.query.filter_by(
        closer_id=current_user.id, date=ayer).first()

    try:
        activity = CloserService.get_daily_activity_summary(current_user.id, day_local)
    except Exception as e:
        activity = None
        print(f"[Daily Report Activity Error] {e}")

    try:
        pending_previous_days = CloserService.get_previous_days_pending(current_user.id, day_local)
    except Exception as e:
        pending_previous_days = None
        print(f"[Daily Report Pending Backlog Error] {e}")

    # Valor de slots del reporte MÁS RECIENTE anterior a este (de cualquier día previo, no solo
    # ayer) — para prellenar el input cuando este día todavía no tiene reporte propio, así el
    # closer no tiene que volver a escribir la misma cifra de siempre (pedido del usuario).
    last_report_with_slots = CloserDailyReport.query.filter(
        CloserDailyReport.closer_id == current_user.id,
        CloserDailyReport.date < day_local,
        CloserDailyReport.slots.isnot(None)
    ).order_by(CloserDailyReport.date.desc()).first()

    return jsonify({
        "date": day_local.isoformat(),
        # El "hoy" del closer según el servidor: el selector Hoy/Ayer se arma con esto y no con el
        # reloj del navegador, que puede estar en otra zona (admin simulando a un closer).
        "today": hoy.isoformat(),
        "yesterday": _estado_de_ayer(current_user, ayer, reporte_de_ayer),
        "sent": bool(report),
        "sent_at": report.created_at.isoformat() if report and getattr(report, 'created_at', None) else None,
        "referrals_sourced": report.referrals_sourced if report else 0,
        "referrals_scheduled": report.referrals_scheduled if report else 0,
        "reflection_victory": report.reflection_victory if report else "",
        "reflection_opportunity": report.reflection_opportunity if report else "",
        # Único campo que el sistema no puede calcular solo (no hay ninguna señal persistida de
        # "slots disponibles configurados" — ver CloserService.compute_daily_report_fields): se
        # precarga lo que ya se había guardado para este día, si lo hay.
        "slots": report.slots if report else None,
        "slots_last_value": last_report_with_slots.slots if last_report_with_slots else None,
        "activity": activity,
        "pending_previous_days": pending_previous_days,
        # Si el atraso de días anteriores traba el envío o solo se avisa. El frontend lo necesita
        # para saber si deshabilitar el botón: el atraso se sigue mostrando en los dos casos.
        "backlog_blocks_report": _backlog_block_enabled()
    }), 200


@bp.route('/deck/daily-report', methods=['POST'])
@login_required
def send_daily_report():
    """Arma, guarda y envía a Discord el reporte diario del closer autenticado, calculado a
    partir de sus agendas/ventas reales del día (ver CloserService.compute_daily_report_fields).
    Reemplaza al botón "Enviar reporte al sistema" del mazo, que hasta ahora no llamaba a ningún
    endpoint (ver bitácora). Los referidos ya no se piden manualmente (antes 2 inputs numéricos
    en el frontend): se cuentan solos a partir de los referidos con datos reales que ya quedaron
    registrados en el sistema ese día (ver CloserService.get_daily_activity_summary). Lo único
    que el sistema no puede saber por sí solo es la reflexión diaria. Acepta `date` opcional
    ('YYYY-MM-DD'): hoy o ayer, nada más (ver `_dia_reportable`). El reporte se guarda con la
    fecha del día REPORTADO, no la del envío; reenviar el mismo día actualiza el reporte
    existente en vez de duplicarlo (y reenvía a Discord)."""
    if current_user.role not in ['closer', 'admin']:
        return jsonify({"message": "Forbidden"}), 403

    data = request.get_json() or {}
    day_local, hoy, error = _dia_reportable(current_user, data.get('date'))
    if error:
        return error

    # Bloqueo de envío si queda trabajo atrasado de días ANTERIORES sin resolver (pedido del
    # usuario) — el admin queda exento (puede reportar en nombre de un closer para destrabar una
    # situación puntual). El bloqueo solo aplica si el toggle está encendido: mientras está
    # apagado el atraso se sigue calculando y mostrando, pero como aviso, no como traba.
    if _backlog_block_enabled() and current_user.role != 'admin':
        try:
            pending = CloserService.get_previous_days_pending(current_user.id, day_local)
        except Exception as e:
            return error_interno(e, 'Error al validar pendientes de días anteriores')
        if pending['total'] > 0:
            return jsonify({
                "error": "Tenés tareas pendientes de días anteriores — resolvelas antes de enviar el reporte.",
                "pending_previous_days": pending
            }), 409

    try:
        computed = CloserService.compute_daily_report_fields(current_user.id, day_local)
    except Exception as e:
        return error_interno(e, 'Error al calcular el reporte')

    # "Pedidos" no tiene ninguna señal automática confiable en el sistema (a diferencia de
    # "Concretados": un referido real, con datos, que efectivamente entró como agenda) — se
    # reporta el mismo número real en vez de inventar un "pedidos" que nadie está registrando,
    # o dejarlo en 0 al lado de un número real (mismo criterio que 'slots': honesto antes que
    # fabricado).
    try:
        activity = CloserService.get_daily_activity_summary(current_user.id, day_local)
        referidos_reales = activity.get('referidos_capturados', 0)
    except Exception:
        referidos_reales = 0
    computed['referrals_sourced'] = referidos_reales
    computed['referrals_scheduled'] = referidos_reales
    # 'slots' (cupos disponibles configurados ese día) es el único número de este reporte que
    # no existe como señal persistida en ningún lado del sistema — a diferencia de todo lo demás
    # acá, no se puede derivar de la Bandeja. Es el único campo que el closer completa a mano.
    try:
        computed['slots'] = int(data.get('slots') or 0)
    except (TypeError, ValueError):
        computed['slots'] = 0
    computed['reflections'] = data.get('reflections') or None
    computed['reflection_victory'] = (data.get('reflections') or {}).get('victory') if isinstance(data.get('reflections'), dict) else None
    computed['reflection_opportunity'] = (data.get('reflections') or {}).get('opportunity') if isinstance(data.get('reflections'), dict) else None
    computed['is_non_working_day'] = bool(data.get('is_non_working_day', False))

    from app.models import CloserDailyReport
    report = CloserDailyReport.query.filter_by(closer_id=current_user.id, date=day_local).first()
    if report:
        for key, val in computed.items():
            setattr(report, key, val)
    else:
        report = CloserDailyReport(closer_id=current_user.id, date=day_local, **computed)
        db.session.add(report)
    # Cuándo se envió, a mano: el `onupdate` de la columna no corre si el reenvío no cambió ningún
    # número, y es lo que la imagen de Discord y la dirección usan para decir "enviado el ...".
    report.created_at = datetime.utcnow()

    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'Error al guardar el reporte')

    try:
        from app.api.public.closer import _trigger_closer_report_discord
        _trigger_closer_report_discord(report)
    except Exception as e:
        print(f"[Daily Report Discord Error] {e}")

    return jsonify({
        "message": "Reporte del día enviado con éxito" if day_local == hoy else "Reporte de ayer enviado con éxito",
        "report_id": report.id,
        "date": day_local.isoformat(),
        "late": day_local != hoy,
    }), 200


@bp.route('/deck/<int:appt_id>', methods=['POST'])
@login_required
def process_closer_card(appt_id):
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
        
    appt = Appointment.query.get_or_404(appt_id)
    # Cualquier closer puede procesar cualquier lead (decisión del usuario: bloquear por dueño
    # no aportaba nada). Si el dueño actual ya no está activo, el lead se reasigna al closer que
    # lo trabaja — para un dueño activo, se edita sin robárselo de su pipeline.
    if current_user.role not in ('admin', 'closer', 'triage'):
        return jsonify({"message": "Forbidden"}), 403
    if current_user.role in ('closer', 'triage') and appt.closer_id != current_user.id:
        from app.models import User
        owner = User.query.get(appt.closer_id)
        if owner and owner.is_active is False:
            appt.closer_id = current_user.id

    data = request.get_json() or {}

    # El cuerpo vive en app/services/deck_escritura_service.py: la ficha unificada
    # (`/api/ficha`) tiene que escribir exactamente lo mismo, incluidas la regla de
    # `closer_processed` y los logs condicionales, y duplicarlo las haría divergir.
    from app.services import motivo_estado_service
    from app.services.deck_escritura_service import aplicar_cambios

    # Marcar a mano «Reagendado», «No Show» o «Cancelado» pide el motivo (ADR-W066). La ficha los reporta por
    # su propio guardado; acá solo llegan del mazo viejo, y si el estado no cambia no hay nada que explicar.
    try:
        motivo = motivo_estado_service.para_correccion(appt.closer_result, data.get('result'), data.get('motivo_estado'))
    except motivo_estado_service.MotivoInvalido as e:
        return jsonify({"message": str(e), "campo": "motivo_estado"}), 400
    aplicar_cambios(appt, data, current_user)
    if motivo:
        motivo_estado_service.registrar(appt, current_user, data['result'], motivo)

    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'Error al guardar', clave='message')
    # «No va a pagar» da de baja, y la baja se le avisa a la Academia (cierra el proceso, no corta
    # el acceso): después del commit, igual que en la ficha (`_con_accesos_de_bajas`).
    from app.services import academy_payment_status, momentum_academia
    acceso = academy_payment_status.avisar_bajas()
    # Una Momentum de la Academia: su resultado vuelve allá, igual que desde la ficha.
    momentum_academia.avisar(appt, 'mazo', data, current_user)
    # El resultado de la llamada a Discord, igual que desde la ficha (discord_avisos/resultado.py).
    from app.services.discord_avisos import resultado as aviso_resultado
    aviso_resultado.avisar_resultado(appt, data, current_user)
    respuesta = {"message": "Carta procesada con éxito", "id": appt.id}
    if acceso:
        respuesta['acceso_academia'] = acceso
    return jsonify(respuesta), 200


@bp.route('/deck/<int:appt_id>', methods=['DELETE'])
@login_required
def delete_deck_appointment(appt_id):
    if current_user.role not in ['closer', 'admin', 'setter']:
        return jsonify({"message": "Forbidden"}), 403

    appt = Appointment.query.get_or_404(appt_id)
    if current_user.role != 'admin' and appt.closer_id != current_user.id:
        return jsonify({"message": "Forbidden"}), 403

    from app.services.booking_service import BookingService
    ok, error = BookingService.eliminar_agenda(appt)
    if not ok:
        return jsonify({"error": error}), 400
    return jsonify({"message": "Agenda eliminada correctamente"}), 200


@bp.route('/team-members', methods=['GET'])
@login_required
def get_team_members():
    if current_user.role not in ['closer', 'setter', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403

    from app.models import User
    members = User.query.filter(
        User.role.in_(['closer', 'setter']),
        or_(User.is_active == True, User.is_active == None)
    ).order_by(User.username.asc()).all()
    return jsonify([{"id": u.id, "username": u.username, "role": u.role, "email": u.email} for u in members]), 200


@bp.route('/deck/referrals/manual', methods=['POST'])
@login_required
def create_manual_referral():
    if current_user.role not in ['closer', 'admin', 'setter']:
        return jsonify({"message": "Forbidden"}), 403

    data = request.get_json() or {}
    # La logica vive en `referidos_service`: la ficha del lead crea referidos con la misma regla
    # (dueno, origen, aviso en el perfil de quien lo refirio) al declarar una venta.
    from app.services.referidos_service import ReferidoInvalido, crear_referido
    try:
        appt = crear_referido(
            current_user, data.get('from_lead_id'), data.get('lead_name'),
            contacto=data.get('contact'), phone=data.get('phone'),
            instagram=data.get('instagram'), email=data.get('email'), notas=data.get('notes'))
        db.session.commit()
        return jsonify({"message": "Referido guardado correctamente", "id": appt.id}), 201
    except ReferidoInvalido as e:
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400


@bp.route('/sales/<int:sale_id>', methods=['PUT'])
@login_required
def update_closer_sale(sale_id):
    """Corrección de una venta ya declarada, desde el historial del cliente en el mazo.

    Hasta ahora el closer que se equivocaba en el monto o el tipo de pago tenía que pedirle a
    Operaciones que lo corrigiera (el único endpoint de edición vivía en el panel de admin). Se
    permite editar, **no borrar**: dar de baja una venta sigue siendo exclusivo de admin.

    `enviar_webhook` (default **false**) decide si la corrección se reenvía a la automatización
    de n8n. Va apagado por defecto a propósito: corregir un typo no debería volver a disparar los
    mensajes al cliente que la automatización manda al registrar una venta — el closer lo prende
    solo cuando la corrección sí tiene que salir hacia afuera."""
    if current_user.role not in ['closer', 'admin']:
        return jsonify({"message": "Forbidden"}), 403

    from app.models import FinancialSale
    sale = FinancialSale.query.get_or_404(sale_id)
    if current_user.role != 'admin':
        propios = {e.strip().lower() for e in CloserService._resolve_sale_identifiers(current_user) if e}
        if (sale.email_vendedor or '').strip().lower() not in propios:
            return jsonify({"message": "Solo podés corregir tus propias ventas"}), 403
    data = request.get_json() or {}

    CAMPOS = {
        'tipo_pago': str, 'metodo_pago': str, 'monto': float, 'segundo_pago': str,
        'examen': str, 'estado': str, 'nombre_cliente': str, 'mail_cliente': str,
        'telefono': str, 'instagram': str, 'setter': str
    }
    cambios = {}
    for campo, tipo in CAMPOS.items():
        if campo not in data:
            continue
        valor = data[campo]
        if tipo is float:
            try:
                valor = float(valor or 0)
            except (TypeError, ValueError):
                return jsonify({"error": f"'{campo}' tiene que ser un número"}), 400
        else:
            valor = (valor or '').strip()
        anterior = getattr(sale, campo)
        if anterior != valor:
            cambios[campo] = {'antes': anterior, 'despues': valor}
            setattr(sale, campo, valor)

    if 'date' in data and data['date']:
        try:
            sale.date = datetime.fromisoformat(str(data['date']).replace('Z', ''))
            cambios['date'] = {'despues': sale.date.isoformat()}
        except ValueError:
            return jsonify({"error": "Fecha inválida (se espera ISO 'YYYY-MM-DD' o 'YYYY-MM-DDTHH:MM')"}), 400

    if not cambios:
        return jsonify({"message": "No hubo cambios que guardar", "sale": sale.to_dict()}), 200
    contacto = {k: cambios[k]['despues'] for k in ('nombre_cliente', 'mail_cliente', 'telefono', 'instagram')
                if k in cambios}
    if contacto:
        # Lo que se muestra de la venta sale de su persona: corregir es corregirla a ella (`persona_de_venta`,
        # el mismo criterio que la ficha). La copia se sigue escribiendo hasta la Etapa 2c.
        from app.services.persona_de_venta import DatoDeOtraPersona, corregir_persona_de_venta
        try:
            corregir_persona_de_venta(sale, contacto, modo='pago' if data.get('modo') == 'pago' else 'corregir',
                                      usuario=current_user)
        except DatoDeOtraPersona as e:
            db.session.rollback()
            return jsonify({"error": str(e)}), 409
        except ValueError as e:
            db.session.rollback()
            return jsonify({"error": str(e)}), 400
    if 'metodo_pago' in cambios:
        # Una venta que deja de ser transferencia pierde a quién se le hizo (`transferencias_service`).
        from app.services.transferencias_service import para_guardar
        sale.transferido_a = para_guardar(sale.transferido_a, sale.metodo_pago)

    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return error_interno(e, 'Error al guardar la venta')

    # Traza en el historial del lead: quién tocó qué, para que una corrección no sea un cambio
    # silencioso sobre un registro financiero.
    try:
        from app.models import Appointment
        from app.services.booking_service import BookingService
        detalle = ', '.join(f"{k}: {v.get('antes')!r} → {v.get('despues')!r}" for k, v in cambios.items())
        appt = Appointment.query.filter_by(client_id=sale.client_id).order_by(Appointment.start_time.desc()).first() if sale.client_id else None
        if appt:
            BookingService.log_lead_event(
                appt.id, current_user.id, 'sale_edited',
                f"{current_user.username} corrigió la venta {sale.id}. {detalle}"
            )
    except Exception as log_err:
        print(f"[Sale Edit Log Error] {log_err}")

    webhook_enviado = False
    if data.get('enviar_webhook') in (True, 'true', 'True', 1, '1', 'on'):
        try:
            # Reenvía el aviso de la venta a Discord (antes iba a n8n, ADR-W124).
            from app.services.discord_avisos import venta as aviso_venta
            aviso_venta.avisar_pago(sale.id)
            webhook_enviado = True
        except Exception as hook_err:
            print(f"[Sale Edit Webhook Error] {hook_err}")

    return jsonify({
        "message": "Venta actualizada" + (" y reenviada a Discord" if webhook_enviado else ""),
        "sale": sale.to_dict(),
        "cambios": list(cambios.keys()),
        "webhook_enviado": webhook_enviado
    }), 200


@bp.route('/unread-no-agenda', methods=['GET'])
@login_required
def get_unread_no_agenda_closer():
    # Obtener clientes que tienen notificaciones de comentarios no leídos para este closer
    from app.models import Client, Appointment
    from app.services.avisos_service import clientes_con_notas_sin_leer

    unread_client_ids = clientes_con_notas_sin_leer(current_user)
    
    if not unread_client_ids:
        return jsonify([]), 200
        
    clients = Client.query.filter(Client.id.in_(list(unread_client_ids))).all()
    
    results = []
    for c in clients:
        # Verificar si tiene cita para el closer en base de datos
        appt_exists = Appointment.query.filter_by(client_id=c.id).first() is not None
        
        if not appt_exists:
            results.append({
                "id": -(c.id + 5000000), # ID negativo especial
                "client_id": c.id,
                "person_uuid": c.person_uuid,
                "lead_name": c.full_name or "Sin Nombre",
                "email": c.email or "",
                "instagram": c.instagram or "",
                "whatsapp": c.phone or "",
                "result": "Pendiente",
                "origin": "Mensaje (Sin Agenda)",
                "unread_comment": True,
                "start_time": None
            })

    return jsonify(results), 200

@bp.route('/leads-audit/status', methods=['GET'])
@login_required
def get_leads_audit_status():
    toggle = FeatureToggle.query.filter_by(key='closer_leads_audit').first()
    return jsonify({"enabled": bool(toggle and toggle.is_active)}), 200

@bp.route('/leads-audit', methods=['GET'])
@login_required
def get_leads_audit():
    if current_user.role not in ['closer', 'admin', 'operator']:
        return jsonify({"message": "Forbidden"}), 403

    toggle = FeatureToggle.query.filter_by(key='closer_leads_audit').first()
    if not (toggle and toggle.is_active) and current_user.role == 'closer':
        return jsonify({"error": "La auditoría de leads no está activa en este momento"}), 403

    closer_id = current_user.id
    if current_user.role in ('admin', 'operator'):
        requested = request.args.get('closer_id')
        if requested:
            closer_id = int(requested)

    month_param = request.args.get('month')
    try:
        if month_param:
            year, mon = [int(x) for x in month_param.split('-')]
        else:
            today = date.today()
            year, mon = today.year, today.month
        start = datetime(year, mon, 1)
        end = datetime(year + 1, 1, 1) if mon == 12 else datetime(year, mon + 1, 1)
    except (ValueError, TypeError):
        return jsonify({"error": "Parámetro month inválido, use YYYY-MM"}), 400

    appts_in_month = Appointment.query.filter(
        Appointment.closer_id == closer_id,
        Appointment.start_time >= start,
        Appointment.start_time < end
    ).all()
    client_ids = sorted({a.client_id for a in appts_in_month})
    from app.models import FinancialSale, User
    from app.services.comercial_vocabulario import venta_completada
    from app.services.sales_consistency_service import filtro_de_pagos
    identificadores = {e.lower() for e in CloserService._resolve_sale_identifiers(User.query.get(closer_id)) if e}

    leads = []
    for client_id in client_ids:
        client = Client.query.get(client_id)
        if not client:
            continue

        appts = Appointment.query.filter_by(closer_id=closer_id, client_id=client_id).order_by(Appointment.start_time.asc()).all()

        # Sus pagos (`FinancialSale`, los de su persona) que vendió este closer; antes, los `Payment` de
        # sus inscripciones. Se editan con PUT /closer/sales/<id>.
        payments = [{
            "id": p.id,
            "enrollment_id": p.sale_id,
            "amount": float(p.monto or 0),
            "date": p.date.isoformat() if p.date else None,
            "payment_type": p.tipo_pago,
            "status": 'completed' if venta_completada(p) else ((p.estado or '').strip().lower() or 'pending'),
        } for p in FinancialSale.query.filter(filtro_de_pagos(client),
                                               func.lower(func.trim(FinancialSale.email_vendedor)).in_(identificadores or {''}))
            .order_by(FinancialSale.date.asc()).all()]

        leads.append({
            "client_id": client.id,
            "person_uuid": client.person_uuid,
            "full_name": client.full_name or "Sin Nombre",
            "email": client.email,
            "phone": client.phone,
            "appointments": [{
                "id": a.id,
                "closer_result": a.closer_result,
                "created_at": a.created_at.isoformat() if a.created_at else None,
                "start_time": a.start_time.isoformat() if a.start_time else None
            } for a in appts],
            "payments": payments
        })

    leads.sort(key=lambda r: r['full_name'])
    return jsonify({"month": f"{year}-{mon:02d}", "leads": leads}), 200


# Rutas que viven en su propio archivo y se cuelgan de este blueprint (ADR-W191).
from app.api import closer_canceladas  # noqa: E402,F401
from app.api import closer_llamadas  # noqa: E402,F401
