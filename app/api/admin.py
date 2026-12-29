from flask import request, jsonify
from flask_login import login_required, current_user
from app.api.errores import error_interno
from app.api import bp
from app.decorators import admin_required, operator_required
from app.models import db, User, PaymentMethod
from sqlalchemy import or_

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

# --- Programas y métodos de pago (Operaciones › Datos) ---

@bp.route('/admin/db/payment-methods', methods=['GET', 'POST'])
@login_required
@admin_required
def manage_payment_methods():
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
