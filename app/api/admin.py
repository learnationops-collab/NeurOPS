from flask import request, jsonify
from flask_login import login_required, current_user
from app.api.errores import error_interno
from app.api import bp
from app.services.import_service import ImportService
from app.services.database_service import DatabaseService
from app.decorators import admin_required, operator_required
import pandas as pd
import io
import json
from app.models import db, User, Client, PaymentMethod, Appointment, Integration, FeatureToggle
from datetime import datetime, timedelta
from sqlalchemy import or_

@bp.route('/admin/feature-toggles/<string:key>', methods=['GET'])
@login_required
@operator_required
def get_feature_toggle(key):
    toggle = FeatureToggle.query.filter_by(key=key).first()
    if not toggle:
        return jsonify({"key": key, "is_active": False, "updated_at": None, "updated_by": None}), 200
    return jsonify(toggle.to_dict()), 200

@bp.route('/admin/feature-toggles/<string:key>', methods=['PATCH'])
@login_required
@operator_required
def update_feature_toggle(key):
    data = request.get_json() or {}
    toggle = FeatureToggle.query.filter_by(key=key).first()
    if not toggle:
        toggle = FeatureToggle(key=key)
        db.session.add(toggle)
    toggle.is_active = bool(data.get('is_active'))
    toggle.updated_by_id = current_user.id
    db.session.commit()
    return jsonify(toggle.to_dict()), 200

ROLES_DE_EQUIPO = ('admin', 'operator', 'director_comercial', 'director_marketing', 'closer', 'setter', 'triage', 'hiring', 'hiring_closers', 'workshop')


def _roles_pedidos(data, actual=None):
    """De `{role, roles}` saca (principal, extra). `roles` son todos los roles de la persona y `role` el
    principal, con el que entra (si no viene o no está en la lista, el primero). Sin `roles`, la lógica
    vieja de un solo rol: `role` y, al editar, los extra que ya tenía. Error: (None, mensaje)."""
    roles = data.get('roles')
    if roles is None:
        principal = data.get('role') or (actual._role if actual else 'closer')
        if principal not in ROLES_DE_EQUIPO:
            return None, f'Rol desconocido: {principal}'
        extra = [r for r in (actual.roles[1:] if actual else []) if r != principal]
        return (principal, extra), None
    # Los roles que el formulario no muestra (fulfillment, que pone la Academia) se conservan tal cual.
    ajenos = [r for r in (actual.roles if actual else []) if r not in ROLES_DE_EQUIPO]
    if not isinstance(roles, list) or any(r not in ROLES_DE_EQUIPO and r not in ajenos for r in roles):
        return None, 'Elegí al menos un rol válido'
    roles = list(dict.fromkeys([*roles, *ajenos]))
    if not roles:
        return None, 'Elegí al menos un rol válido'
    principal = data.get('role') if data.get('role') in roles else roles[0]
    return (principal, [r for r in roles if r != principal]), None


def _discord_id(v):
    """El ID de Discord pegado tal cual (`<@123…>` o solo los números). None si no es un ID."""
    dig = ''.join(c for c in str(v or '') if c.isdigit())
    return dig if 15 <= len(dig) <= 22 else None


def _usuario_de_equipo(u, con_calendar):
    return {
        "id": u.id, "username": u.username, "email": u.email, "role": u._role, "roles": u.roles,
        "timezone": u.timezone, "two_chat_number": u.two_chat_number,
        "discord_id": u.discord_id or '',
        "is_active": u.is_active if u.is_active is not None else True,
        "can_view_finance": getattr(u, 'can_view_finance', False), "persona_id": u.persona_id,
        "calendar": u.id in con_calendar,
    }


@bp.route('/admin/users', methods=['GET', 'POST'])
@login_required
@admin_required
def manage_users():
    if request.method == 'POST':
        data = request.get_json() or {}
        username = data.get('username')
        email = data.get('email')
        password = data.get('password')

        if not username or not password:
            return jsonify({"message": "Username and password required"}), 400
            
        if User.query.filter((User.username == username) | (User.email == email)).first():
             return jsonify({"message": "User already exists"}), 409
             
        roles, error = _roles_pedidos(data)
        if error:
            return jsonify({"message": error}), 400
        user = User(username=username, email=email, role=roles[0])
        user.roles_extra = ','.join(roles[1]) or None
        user.set_password(password)
        if 'timezone' in data: user.timezone = data['timezone']
        if 'two_chat_number' in data: user.two_chat_number = data['two_chat_number']
        if 'discord_id' in data: user.discord_id = _discord_id(data['discord_id'])
        if 'can_view_finance' in data: user.can_view_finance = bool(data['can_view_finance'])
        
        db.session.add(user)
        db.session.commit()
        return jsonify({"message": "User created", "id": user.id}), 201

    role_filter = request.args.getlist('role')
    show_deactivated = request.args.get('show_deactivated') == 'true'
    
    users_query = User.query
    if role_filter:
        users_query = users_query.filter(User.role.in_(role_filter))
    
    if not show_deactivated:
        # Show active (True) and those with None (legacy compatibility)
        users_query = users_query.filter(or_(User.is_active == True, User.is_active == None))
        
    users = users_query.all()
    from app.models import GoogleCalendarToken
    con_calendar = {t.user_id for t in GoogleCalendarToken.query.filter(GoogleCalendarToken.vencido_en.is_(None)).all()}
    return jsonify([_usuario_de_equipo(u, con_calendar) for u in users]), 200

@bp.route('/admin/users/<int:id>', methods=['PUT', 'DELETE'])
@login_required
@admin_required
def user_operations(id):
    user = User.query.get_or_404(id)
    
    if request.method == 'DELETE':
        if user.id == current_user.id:
            return jsonify({"message": "Cannot delete yourself"}), 400
        db.session.delete(user)
        db.session.commit()
        return jsonify({"message": "User deleted"}), 200
        
    if request.method == 'PUT':
        data = request.get_json() or {}
        username = data.get('username')
        email = data.get('email')
        
        # Check conflicts
        filters = []
        if username and username != user.username:
             filters.append(User.username == username)
        if email and email != user.email:
             filters.append(User.email == email)
             
        if filters:
             existing = User.query.filter(or_(*filters)).first()
             if existing:
                 return jsonify({"message": "Username or Email already taken"}), 409

        old_username = user.username
        user.username = username or user.username

        # Si cambia el username, dejamos el nombre viejo como CloserAlias apuntando a este
        # mismo usuario -- texto historico guardado en otras tablas (ej. FinancialAgenda.closer,
        # FinancialSale.email_vendedor) sigue referenciando el nombre viejo y se resuelve via
        # BookingService.resolve_user_by_name / ClosernameService, que consultan CloserAlias
        # antes que nada. Sin esto, ese texto viejo deja de resolver a nadie y las asignaciones
        # que lo usan caen en el fallback de "primer closer/admin disponible" (ver
        # BookingService.sync_financial_agenda_to_appointment) -- la causa de que una agenda
        # asignada a un closer recien renombrado no aparezca en su espacio de trabajo.
        if username and username != old_username and old_username:
            from app.models import CloserAlias
            alias_exists = CloserAlias.query.filter(
                db.func.lower(CloserAlias.alias_name) == old_username.lower()
            ).first()
            if not alias_exists:
                db.session.add(CloserAlias(user_id=user.id, alias_name=old_username))
        user.email = email or user.email
        roles, error = _roles_pedidos(data, actual=user)
        if error:
            return jsonify({"message": error}), 400
        if user.id == current_user.id and 'admin' not in [roles[0], *roles[1]]:
            return jsonify({"message": "No podés sacarte el rol de administrador a vos mismo"}), 400
        user.role = roles[0]
        user.roles_extra = ','.join(roles[1]) or None
        if 'two_chat_number' in data and (data['two_chat_number'] or None) != (user.two_chat_number or None):
            user.two_chat_number = data['two_chat_number']
            user.whatsapp_confirmado_en = None  # número nuevo: el closer lo vuelve a confirmar
        if 'discord_id' in data: user.discord_id = _discord_id(data['discord_id'])
        if 'timezone' in data: user.timezone = data['timezone']
        se_desactiva = False
        if 'is_active' in data:
            if user.id == current_user.id and data['is_active'] is False:
                return jsonify({"message": "No puedes desactivar tu propia cuenta"}), 400
            se_desactiva = user.is_active is not False and data['is_active'] is False
            user.is_active = data['is_active']
        if 'can_view_finance' in data:
            user.can_view_finance = bool(data['can_view_finance'])
        
        if data.get('password'):
            user.set_password(data['password'])
            
        db.session.commit()
        if se_desactiva and user.es_closer_de_ventas:
            # La Academia reparte sus alumnos entre los closers que siguen activos.
            from app.services.academy_access_service import AcademyAccessService
            AcademyAccessService.avisar_baja(user)
        return jsonify({"message": "User updated"}), 200

# --- Admin Database CRUD (Master Access) ---

@bp.route('/admin/db/payment-methods', methods=['GET', 'POST'])
@login_required
@admin_required
def manage_payment_methods():
    from app.models import PaymentMethod
    if request.method == 'POST':
        data = request.get_json() or {}
        id = data.get('id')
        if id:
            m = PaymentMethod.query.get_or_404(id)
            m.name, m.commission_percent, m.commission_fixed, m.is_active = data.get('name', m.name), data.get('fee_percent', m.commission_percent), data.get('fee_fixed', m.commission_fixed), data.get('is_active', m.is_active)
        else:
            m = PaymentMethod(name=data.get('name'), commission_percent=data.get('fee_percent', 0.0), commission_fixed=data.get('fee_fixed', 0.0))
            db.session.add(m)
        db.session.commit()
        return jsonify({"message": "Metodo guardado"}), 200
    return jsonify([{"id": m.id, "name": m.name, "fee_percent": m.commission_percent, "fee_fixed": m.commission_fixed, "is_active": m.is_active} for m in PaymentMethod.query.all()]), 200

@bp.route('/admin/db/programs', methods=['GET', 'POST'])
@login_required
@admin_required
def manage_programs():
    from app.models import Program
    if request.method == 'POST':
        data = request.get_json() or {}
        id = data.get('id')
        if id:
            p = Program.query.get_or_404(id)
            p.name, p.price, p.is_active = data.get('name', p.name), data.get('price', p.price), data.get('is_active', p.is_active)
        else:
            p = Program(name=data.get('name'), price=data.get('price'))
            db.session.add(p)
        db.session.commit()
        return jsonify({"message": "Programa guardado"}), 200
    return jsonify([{"id": p.id, "name": p.name, "price": p.price, "is_active": p.is_active} for p in Program.query.all()]), 200

@bp.route('/admin/db/leads_raw', methods=['GET', 'POST'])
@login_required
@admin_required
def manage_db_leads():
    if request.method == 'POST':
        data = request.get_json() or {}
        id = data.get('id')
        if id:
            c = Client.query.get_or_404(id)
            c.full_name, c.email, c.phone, c.instagram = data.get('full_name', c.full_name), data.get('email', c.email), data.get('phone', c.phone), data.get('instagram', c.instagram)
        else:
            c = Client(full_name=data.get('full_name'), email=data.get('email'), phone=data.get('phone'), instagram=data.get('instagram'))
            db.session.add(c)
        db.session.commit()
        return jsonify({"message": "Lead guardado"}), 200
    
    page = request.args.get('page', 1, type=int)
    search = request.args.get('search', '')
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    sort_by = request.args.get('sort_by', 'newest')

    query = Client.query
    if search:
        term = f"%{search}%"
        query = query.filter(or_(Client.full_name.ilike(term), Client.email.ilike(term)))
    
    if start_date: query = query.filter(Client.created_at >= datetime.strptime(start_date, '%Y-%m-%d'))
    if end_date: query = query.filter(Client.created_at < datetime.strptime(end_date, '%Y-%m-%d') + timedelta(days=1))

    if sort_by == 'oldest': query = query.order_by(Client.created_at.asc())
    elif sort_by == 'a-z': query = query.order_by(Client.full_name.asc())
    elif sort_by == 'z-a': query = query.order_by(Client.full_name.desc())
    else: query = query.order_by(Client.created_at.desc())

    pagination = query.paginate(page=page, per_page=50, error_out=False)
    return jsonify({"total": pagination.total, "pages": pagination.pages, "data": [{"id": c.id, "full_name": c.full_name, "email": c.email, "phone": c.phone, "instagram": c.instagram, "created_at": c.created_at.isoformat()} for c in pagination.items]}), 200

@bp.route('/admin/db/agendas', methods=['GET', 'POST', 'DELETE'])
@login_required
@admin_required
def manage_db_agendas():
    if request.method == 'DELETE':
        id = request.args.get('id')
        a = Appointment.query.get_or_404(id)
        db.session.delete(a)
        db.session.commit()
        return jsonify({"message": "Agenda eliminada"}), 200
    if request.method == 'POST':
        data = request.get_json() or {}
        id = data.get('id')
        # Solo edita agendas existentes. Sin `id` no hay nada que actualizar, y contestar 200
        # "Agenda actualizada" hacia creer que se guardo algo (aca no se crean agendas a mano).
        if not id:
            return jsonify({"error": "Falta el id de la agenda"}), 400
        a = Appointment.query.get_or_404(id)
        if 'status' in data: a.result = data['status']
        if 'origin' in data: a.origin = data['origin']
        if 'start_time' in data: a.start_time = datetime.fromisoformat(data['start_time'].replace('Z', ''))
        db.session.commit()
        return jsonify({"message": "Agenda actualizada"}), 200

    page = request.args.get('page', 1, type=int)
    search = request.args.get('search', '')
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    status_filter = request.args.get('status')
    closer_filter = request.args.get('closer')
    origin_filter = request.args.get('origin')

    query = Appointment.query.join(Client).join(User, Appointment.closer_id == User.id)
    if search:
        term = f"%{search}%"
        query = query.filter(or_(Client.full_name.ilike(term), Client.email.ilike(term)))
    
    if start_date: query = query.filter(Appointment.start_time >= datetime.strptime(start_date, '%Y-%m-%d'))
    if end_date: query = query.filter(Appointment.start_time < datetime.strptime(end_date, '%Y-%m-%d') + timedelta(days=1))

    if status_filter:
        statuses = status_filter.split(',')
        if statuses: query = query.filter(Appointment.result.in_(statuses))
    
    if closer_filter:
        closers = closer_filter.split(',')
        if closers: query = query.filter(User.username.in_(closers))

    if origin_filter:
        origins = origin_filter.split(',')
        if origins: query = query.filter(Appointment.origin.in_(origins))

    pagination = query.order_by(Appointment.start_time.desc()).paginate(page=page, per_page=50, error_out=False)
    return jsonify({"total": pagination.total, "pages": pagination.pages, "data": [{"id": a.id, "lead": a.client.full_name or a.client.email, "closer": a.closer.username, "start_time": a.start_time.isoformat(), "status": a.result or "Agendada", "origin": a.origin} for a in pagination.items]}), 200

@bp.route('/admin/db/sales_raw', methods=['GET', 'POST'])
@login_required
@admin_required
def manage_db_sales():
    """Los pagos (`FinancialSale`) para la pestaña Datos › Ventas (Pagos). Antes leía el espejo
    Enrollment/Payment (Etapa 2c de docs/plan_personas.md)."""
    from app.models import FinancialSale, Person
    from app.services.closer_service import PROGRAM_LABELS
    from app.services.sheets_service import SheetsService
    if request.method == 'POST':
        data = request.get_json() or {}
        p = FinancialSale.query.get_or_404(data.get('id'))
        if 'amount' in data:
            from app.services.montos import monto_valido
            monto = monto_valido(data['amount'])
            if monto is None:
                return jsonify({"message": "El monto tiene que ser un número no negativo"}), 400
            p.monto = monto
        if 'date' in data: p.date = datetime.fromisoformat(data['date'].replace('Z', ''))
        db.session.commit()
        return jsonify({"message": "Registro de venta actualizado"}), 200

    page = request.args.get('page', 1, type=int)
    search = request.args.get('search', '')
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    # Los valores del filtro de la pantalla, en el tipo canónico de `parse_tipo_pago`.
    tipos_pedidos = {TIPO_DE_FILTRO.get(t.strip().lower()) for t in (request.args.get('payment_type') or '').split(',') if t.strip()}
    metodos = [m.strip() for m in (request.args.get('payment_method') or '').split(',') if m.strip()]

    query = FinancialSale.query.outerjoin(Person, FinancialSale.person_uuid == Person.uuid).filter(
        or_(FinancialSale.estado.is_(None), FinancialSale.estado.ilike('completada'), FinancialSale.estado.ilike('confirmada')))
    if search:
        term = f"%{search}%"
        query = query.filter(or_(Person.full_name.ilike(term), Person.email.ilike(term)))
    if start_date: query = query.filter(FinancialSale.date >= datetime.strptime(start_date, '%Y-%m-%d'))
    if end_date: query = query.filter(FinancialSale.date < datetime.strptime(end_date, '%Y-%m-%d') + timedelta(days=1))
    if metodos:
        query = query.filter(or_(*[FinancialSale.metodo_pago.ilike(f'%{m}%') for m in metodos]))
    filas = query.order_by(FinancialSale.date.desc()).all()
    datos = []
    for p in filas:
        programa, tipo = SheetsService.parse_tipo_pago(p.tipo_pago)
        if tipos_pedidos and tipo not in tipos_pedidos:
            continue
        contacto = p.contacto()
        datos.append({"id": p.id, "date": p.date.isoformat() if p.date else None,
                      "student": contacto.get('nombre_cliente') or contacto.get('mail_cliente'),
                      "program": PROGRAM_LABELS.get(programa, programa or '—'),
                      "amount": float(p.monto or 0), "payment_type": tipo or p.tipo_pago, "method": p.metodo_pago or "N/A"})
    por_pagina = 50
    pagina = datos[(page - 1) * por_pagina:page * por_pagina]
    return jsonify({"total": len(datos), "pages": max(1, -(-len(datos) // por_pagina)), "data": pagina}), 200


# El filtro de tipo de la pestaña Ventas (Pagos) -> tipo canónico de `SheetsService.parse_tipo_pago`.
TIPO_DE_FILTRO = {'full': 'completo', 'installment': 'cuota', 'down payment': 'seña'}

@bp.route('/admin/db/questions', methods=['GET', 'POST'])
@bp.route('/admin/db/questions/<int:id>', methods=['DELETE'])
@login_required
@admin_required
def manage_questions(id=None):
    from app.models import DailyReportQuestion
    if request.method == 'DELETE':
        q = DailyReportQuestion.query.get_or_404(id)
        db.session.delete(q)
        db.session.commit()
        return jsonify({"message": "Pregunta eliminada"}), 200
    if request.method == 'POST':
        data = request.get_json() or {}
        id = data.get('id')
        if id:
            q = DailyReportQuestion.query.get_or_404(id)
            q.text, q.question_type, q.is_active, q.order = data.get('text', q.text), data.get('type', q.question_type), data.get('is_active', q.is_active), data.get('order', q.order)
            if 'role' in data: q.role = data['role']
        else:
            q = DailyReportQuestion(
                text=data.get('text'), 
                question_type=data.get('type', 'text'), 
                order=data.get('order', 0),
                role=data.get('role', 'closer')
            )
            db.session.add(q)
        db.session.commit()
        return jsonify({"message": "Pregunta guardada"}), 200
    
    role_filter = request.args.get('role', 'closer')
    query = DailyReportQuestion.query
    if role_filter == 'closer':
        query = query.filter(or_(DailyReportQuestion.role == 'closer', DailyReportQuestion.role == None))
    else:
        query = query.filter_by(role=role_filter)
        
    questions = query.order_by(DailyReportQuestion.order).all()
    return jsonify([{"id": q.id, "text": q.text, "type": q.question_type, "order": q.order, "is_active": q.is_active, "role": q.role or 'closer'} for q in questions]), 200

# --- Admin Operations ---

@bp.route('/admin/db/clear-table', methods=['POST'])
@login_required
@operator_required
def clear_specific_table():
    data = request.get_json() or {}
    table_key = data.get('table_key')
    if not table_key:
        return jsonify({"message": "Falta el nombre de la tabla"}), 400
        
    success, message = DatabaseService.clear_table(table_key)
    return jsonify({"message": message}), 200 if success else 400

@bp.route('/admin/tools/backlog-cleanup', methods=['GET', 'POST'])
@login_required
@operator_required
def backlog_cleanup():
    """Herramienta de limpieza del backlog de citas nunca confirmadas (ver bitácora
    del 4 de agosto de 2026). GET = previsualización (dry run, no modifica nada).
    POST = ejecución real, archiva como 'Archivada sin reporte'."""
    from app.services.closer_service import CloserService

    days = request.args.get('days', 30, type=int) if request.method == 'GET' else (request.get_json() or {}).get('days', 30)
    try:
        days = max(1, int(days))
    except (TypeError, ValueError):
        days = 30

    dry_run = request.method == 'GET'
    result = CloserService.archive_stale_backlog(days=days, dry_run=dry_run)

    if dry_run:
        return jsonify({
            "message": f"{result['count']} citas nunca confirmadas quedarían archivadas (más de {days} días de antigüedad).",
            **result
        }), 200
    return jsonify({
        "message": f"{result['count']} citas archivadas como 'Archivada sin reporte' por antigüedad (más de {days} días sin confirmar).",
        **result
    }), 200

@bp.route('/admin/integrations', methods=['GET', 'POST', 'DELETE'])
@login_required
@admin_required
def manage_integrations():
    if request.method == 'DELETE':
        id = request.args.get('id')
        i = Integration.query.get_or_404(id)
        db.session.delete(i)
        db.session.commit()
        return jsonify({"message": "Integración eliminada"}), 200

    if request.method == 'POST':
        data = request.get_json() or {}
        id = data.get('id')
        if id:
             i = Integration.query.get_or_404(id)
             i.key = data.get('key', i.key)
             i.name = data.get('name', i.name)
             i.url_dev = data.get('url_dev', i.url_dev)
             i.url_prod = data.get('url_prod', i.url_prod)
             i.active_env = data.get('active_env', i.active_env)
             i.payload_config = data.get('payload_config', i.payload_config)
        else:
            # Check for unique key
            if Integration.query.filter_by(key=data.get('key')).first():
                 return jsonify({"error": "Integration key already exists"}), 400
            
            i = Integration(
                key=data.get('key'),
                name=data.get('name'),
                url_dev=data.get('url_dev'),
                url_prod=data.get('url_prod'),
                active_env=data.get('active_env', 'dev'),
                payload_config=data.get('payload_config', {})
            )
            db.session.add(i)
        
        db.session.commit()
        return jsonify({"message": "Integración guardada"}), 200
        
    return jsonify([{
        "id": i.id, "key": i.key, "name": i.name, 
        "url_dev": i.url_dev, "url_prod": i.url_prod, "active_env": i.active_env,
        "payload_config": i.payload_config
    } for i in Integration.query.all()]), 200
@bp.route('/admin/integrations/2chat/test', methods=['POST'])
@login_required
@admin_required
def test_2chat_integration():
    from app.services.two_chat_service import TwoChatService
    
    data = request.get_json() or {}
    to_number = data.get('to_number')
    from_number = data.get('from_number')
    message = data.get('message', 'Test message from NeurOPS Admin')
    
    if not to_number:
        return jsonify({"message": "Target number required"}), 400
        
    try:
        response = TwoChatService.send_message(to_number, message, from_number=from_number)
        return jsonify({"message": "Message sent successfully", "response": response}), 200
    except Exception as e:
        return error_interno(e, 'Failed to send message', clave='message')

# --- Academia (Learnation) ---
# Ver docs/integracion_learnation_api.md — vinculación de productos NeurOPS (AL/RR/SI) con
# el catálogo de producto/programa de la Academia, usado por AcademyAccessService al dar de
# alta a un cliente. El token de la Academia nunca pasa por acá (vive en ACADEMY_API_TOKEN,
# leído server-side por LearnationService); estas rutas solo devuelven catálogo y mapeo.

# --- Admin Funnel Management ---

# --- Pipeline Management Endpoints ---

# --- Advanced Import Tools ---

@bp.route('/admin/import/config', methods=['GET'])
@login_required
@admin_required
def get_import_config():
    return jsonify(ImportService.get_config()), 200

@bp.route('/admin/import/validate', methods=['POST'])
@login_required
@admin_required
def validate_import():
    file = request.files.get('file')
    target = request.form.get('target')
    mapping = json.loads(request.form.get('mapping', '{}'))
    
    if not file or not target:
        return jsonify({"message": "Faltan datos"}), 400
        
    df = pd.read_csv(io.StringIO(file.read().decode('utf-8')))
    report = ImportService.validate(df, target, mapping)
    return jsonify(report), 200

@bp.route('/admin/import/execute', methods=['POST'])
@login_required
@admin_required
def execute_import():
    file = request.files.get('file')
    target = request.form.get('target')
    mapping = json.loads(request.form.get('mapping', '{}'))
    options = json.loads(request.form.get('options', '{}'))
    
    if not file or not target:
        return jsonify({"message": "Faltan datos"}), 400
        
    df = pd.read_csv(io.StringIO(file.read().decode('utf-8')))
    result = ImportService.execute(df, target, mapping, options)
    return jsonify(result), 200




# --- Quick Actions (Sales & Support) ---

@bp.route('/admin/closer-aliases/options', methods=['GET'])
@login_required
@operator_required
def get_closer_alias_options():
    from app.models.financial import FinancialAgenda
    # Obtener valores únicos de closer en la tabla FinancialAgenda, omitiendo nulos o vacíos
    results = db.session.query(FinancialAgenda.closer).distinct().all()
    options = sorted(list(set(
        str(r[0]).strip() for r in results 
        if r[0] and str(r[0]).strip().lower() not in ('n/a', 'none', 'undefined', 'sin asignar', 'sin_asignar', '')
    )))
    return jsonify(options), 200

@bp.route('/admin/closer-aliases', methods=['GET', 'POST'])
@login_required
@operator_required
def manage_closer_aliases():
    from app.models import CloserAlias
    if request.method == 'POST':
        data = request.get_json() or {}
        user_id = data.get('user_id')
        alias_name = data.get('alias_name', '').strip()
        
        if not user_id or not alias_name:
            return jsonify({"message": "Faltan datos requeridos (user_id, alias_name)"}), 400
            
        # Validar si el alias ya existe
        existing = CloserAlias.query.filter(db.func.lower(CloserAlias.alias_name) == alias_name.lower()).first()
        if existing:
            return jsonify({"message": f"El alias '{alias_name}' ya está registrado."}), 409
            
        alias = CloserAlias(user_id=user_id, alias_name=alias_name)
        db.session.add(alias)
        try:
            db.session.commit()
            return jsonify({"message": "Alias creado con éxito", "alias": alias.to_dict()}), 201
        except Exception as e:
            db.session.rollback()
            return error_interno(e)
            
    # GET
    aliases = CloserAlias.query.all()
    return jsonify([a.to_dict() for a in aliases]), 200

@bp.route('/admin/closer-aliases/<int:id>', methods=['DELETE'])
@login_required
@operator_required
def delete_closer_alias(id):
    from app.models import CloserAlias
    alias = CloserAlias.query.get_or_404(id)
    try:
        db.session.delete(alias)
        db.session.commit()
        return jsonify({"message": "Alias eliminado con éxito"}), 200
    except Exception as e:
        db.session.rollback()
        return error_interno(e)

@bp.route('/admin/bitacora', methods=['GET'])
@login_required
@operator_required
def get_bitacora():
    import re
    import os
    from flask import current_app
    
    file_path = os.path.abspath(os.path.join(current_app.root_path, '..', 'docs', 'bitacora', 'junio_2026.md'))
    
    if not os.path.exists(file_path):
        return jsonify({"error": "El archivo de bitácora no existe."}), 404
        
    try:
        with open(file_path, "r", encoding="utf-8") as f:
            content = f.read()
    except Exception as e:
        return error_interno(e, 'Error al leer la bitácora')
        
    pattern = r"(^-\s*\*\*(?P<dia>\d+)\s+de\s+(?P<mes>[a-zA-Z]+)\s+de\s+(?P<anio>\d{4})\*\*:\s*)"
    matches = list(re.finditer(pattern, content, re.MULTILINE))
    
    MESES = {
        'enero': '01', 'febrero': '02', 'marzo': '03', 'abril': '04',
        'mayo': '05', 'junio': '06', 'julio': '07', 'agosto': '08',
        'septiembre': '09', 'octubre': '10', 'noviembre': '11', 'diciembre': '12'
    }
    
    entradas = []
    for i, match in enumerate(matches):
        dia = match.group("dia")
        mes_name = match.group("mes").lower()
        anio = match.group("anio")
        
        mes = MESES.get(mes_name, '06')
        fecha_iso = f"{anio}-{mes}-{int(dia):02d}"
        fecha_str = f"{dia} de {match.group('mes')} de {anio}"
        
        start_idx = match.start()
        end_idx = matches[i+1].start() if i + 1 < len(matches) else len(content)
        
        match_len = match.end() - match.start()
        bloque_content = content[start_idx + match_len:end_idx].strip()
        
        html_content = markdown_to_html_premium(bloque_content)
        
        tipos_cambio = []
        if "[MODIFY]" in bloque_content: tipos_cambio.append("MODIFY")
        if "[NEW]" in bloque_content: tipos_cambio.append("NEW")
        if "[DELETE]" in bloque_content: tipos_cambio.append("DELETE")
        if "[POLICY]" in bloque_content: tipos_cambio.append("POLICY")
        if "[NEW / DELETE]" in bloque_content:
            if "NEW" not in tipos_cambio: tipos_cambio.append("NEW")
            if "DELETE" not in tipos_cambio: tipos_cambio.append("DELETE")
            
        entradas.append({
            "fecha_str": fecha_str,
            "fecha_iso": fecha_iso,
            "html": html_content,
            "raw": bloque_content,
            "types": list(set(tipos_cambio))
        })
        
    return jsonify(entradas), 200

def markdown_to_html_premium(text):
    import re
    lines = text.splitlines()
    html_parts = []
    current_level = 0
    levels_stack = []
    
    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue
            
        indent = len(line) - len(line.lstrip())
        level = (indent // 2) + 1 if indent > 0 else 1
        
        if stripped.startswith('- '):
            content = stripped[2:]
        elif stripped.startswith('* '):
            content = stripped[2:]
        else:
            content = stripped
            
        content = re.sub(r'\*\*(.*?)\*\*', r'<strong class="text-white font-bold">\1</strong>', content)
        content = re.sub(r'`(.*?)`', r'<code class="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[11px] text-violet-400">\1</code>', content)
        
        content = re.sub(r'\[MODIFY\]', r'<span class="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">MODIFY</span>', content)
        content = re.sub(r'\[NEW\]', r'<span class="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">NEW</span>', content)
        content = re.sub(r'\[DELETE\]', r'<span class="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">DELETE</span>', content)
        content = re.sub(r'\[POLICY\]', r'<span class="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">POLICY</span>', content)
        content = re.sub(r'\[NEW / DELETE\]', r'<span class="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-violet-500/10 text-violet-400 border border-violet-500/20">NEW / DELETE</span>', content)

        if level > current_level:
            ul_class = "space-y-2 list-none pl-4 mt-2 border-l border-white/5" if level > 1 else "space-y-3 list-none pl-0 mt-3"
            html_parts.append(f'<ul class="{ul_class}">')
            levels_stack.append('</ul>')
            current_level = level
        elif level < current_level:
            while current_level > level and levels_stack:
                html_parts.append(levels_stack.pop())
                current_level -= 1
                
        if level == 1:
            li_class = "relative pl-6 before:content-[\'\'] before:absolute before:left-2 before:top-2.5 before:w-1.5 before:h-1.5 before:bg-indigo-500 before:rounded-full text-sm text-base-content font-medium"
        elif level >= 2:
            li_class = "relative pl-6 before:content-[\'\'] before:absolute before:left-2 before:top-2.5 before:w-1 before:h-1 before:bg-indigo-400/50 before:rounded-full text-xs text-muted"
        else:
            li_class = "text-xs text-muted"
            
        html_parts.append(f'<li class="{li_class}">{content}</li>')
        
    while levels_stack:
        html_parts.append(levels_stack.pop())
        
    return "\n".join(html_parts)
