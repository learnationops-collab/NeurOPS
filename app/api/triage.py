from flask import Blueprint, request, jsonify
from app.api.errores import error_interno
from app import db
from datetime import datetime
import logging

bp = Blueprint('triage', __name__)

# Quién trabaja los formularios de cualificación (verlos, corregirles la fecha y fusionar clientes): el
# triage en su pantalla y, desde el 10/10/2026, Operaciones, que heredó la de «Administración».
ROLES_FORMULARIOS = ('triage', 'admin', 'operator')
logger = logging.getLogger(__name__)

# ============================================================
# TRIAGE TRACKER REPORT (36 FIELDS)
# ============================================================

from app.api.auth import login_required
from flask_login import current_user

@bp.route('/qualified-forms', methods=['GET'])
@login_required
def get_qualified_forms():
    """Devuelve la lista de leads/clientes con respuestas de formulario (form_data) y si tienen citas."""
    from app.models.client import Client
    from app.models.booking import Appointment
    from flask_login import current_user
    
    if current_user.role not in ROLES_FORMULARIOS:
        return jsonify({"message": "Forbidden"}), 403
        
    unlinked_only = request.args.get('unlinked_only', 'true').lower() == 'true'
    search = request.args.get('search', '').strip()
    start_date = request.args.get('start_date', '').strip()
    end_date = request.args.get('end_date', '').strip()
    fuente = request.args.get('fuente', '').strip()
    
    # Filtrar clientes que tienen form_data no vacio
    query = Client.query.filter(Client.form_data != None)
    
    if search:
        search_pattern = f"%{search}%"
        query = query.filter(db.or_(
            Client.full_name.ilike(search_pattern),
            Client.instagram.ilike(search_pattern),
            Client.phone.ilike(search_pattern),
            Client.email.ilike(search_pattern)
        ))
        
    import pytz
    from datetime import datetime, time
    try:
        la_paz_tz = pytz.timezone(current_user.timezone or 'America/La_Paz')
    except Exception:
        la_paz_tz = pytz.timezone('America/La_Paz')

    if start_date:
        try:
            sd = datetime.strptime(start_date, "%Y-%m-%d").date()
            start_local = datetime.combine(sd, time.min)
            utc_start = la_paz_tz.localize(start_local).astimezone(pytz.UTC).replace(tzinfo=None)
            query = query.filter(Client.created_at >= utc_start)
        except ValueError:
            pass
            
    if end_date:
        try:
            ed = datetime.strptime(end_date, "%Y-%m-%d").date()
            end_local = datetime.combine(ed, time.max)
            utc_end = la_paz_tz.localize(end_local).astimezone(pytz.UTC).replace(tzinfo=None)
            query = query.filter(Client.created_at <= utc_end)
        except ValueError:
            pass
            
    clients = query.all()
    
    result = []
    for c in clients:
        # Filtrar diccionarios vacíos en python para evitar fallos de SQL JSON
        if not c.form_data or not isinstance(c.form_data, dict) or len(c.form_data) == 0:
            continue
            
        fd = c.form_data or {}
        fuente_val = fd.get('fuente_form') or fd.get('fuente') or 'Desconocida'
        
        # Filtro de fuente
        if fuente and fuente.lower() not in str(fuente_val).lower():
            continue
            
        # Contar citas asociadas
        appointments_count = Appointment.query.filter_by(client_id=c.id).count()
        
        if unlinked_only and appointments_count > 0:
            continue
            
        # Convertir created_at a hora local de America/La_Paz para visualización consistente en el frontend
        local_created = None
        if c.created_at:
            local_created = pytz.utc.localize(c.created_at).astimezone(la_paz_tz).replace(tzinfo=None)
            
        result.append({
            "id": c.id,
            "person_uuid": c.person_uuid,
            "full_name": c.full_name,
            "email": c.email,
            "phone": c.phone,
            "instagram": c.instagram,
            "form_data": c.form_data,
            "appointments_count": appointments_count,
            "fuente": fuente_val,
            "created_at": local_created.isoformat() if local_created else None
        })
        
    # Ordenar por id descendente (mas recientes primero)
    result.sort(key=lambda x: x["id"], reverse=True)
    return jsonify(result), 200

@bp.route('/merge-clients', methods=['POST'])
@login_required
def merge_clients():
    """Fusiona el form_data del cliente origen en el destino y reasigna citas."""
    from app.models.client import Client
    from flask_login import current_user
    from app.services.client_dedup_service import ClientDedupService
    
    if current_user.role not in ROLES_FORMULARIOS:
        return jsonify({"message": "Forbidden"}), 403
        
    data = request.get_json() or {}
    source_id = data.get('source_client_id')
    target_id = data.get('target_client_id')
    
    if not source_id or not target_id:
        return jsonify({"message": "source_client_id y target_client_id son obligatorios"}), 400
        
    if source_id == target_id:
        return jsonify({"message": "Los clientes de origen y destino no pueden ser el mismo"}), 400
        
    source_client = Client.query.get(source_id)
    target_client = Client.query.get(target_id)
    
    if not source_client or not target_client:
        return jsonify({"message": "Cliente origen o destino no encontrado"}), 404
        
    try:
        # 1. Fusionar form_data incrementalmente
        sf_data = dict(source_client.form_data or {})
        tf_data = dict(target_client.form_data or {})
        tf_data.update(sf_data)
        target_client.form_data = tf_data
        
        from sqlalchemy.orm.attributes import flag_modified
        flag_modified(target_client, 'form_data')
        
        nombre_origen = source_client.full_name
        # 2. El resto como cualquier fusión de clientes (Etapa 2c): citas, ventas y sus pagos, planes,
        # suscripciones, comentarios y la persona; borra el origen y deja el registro de la fusión.
        ClientDedupService.merge_clients(target_id, [source_id], matched_on='triage')

        return jsonify({
            "status": "success",
            "message": f"Formulario, citas y ventas de '{nombre_origen}' fusionados exitosamente en '{target_client.full_name}'."
        }), 200
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error al fusionar clientes: {e}")
        return error_interno(e)


@bp.route('/qualified-forms/<int:client_id>', methods=['PUT'])
@login_required
def update_qualified_form(client_id):
    """Permite actualizar la fecha de creación del lead (fecha de registro de formulario)"""
    from app.models.client import Client
    from flask_login import current_user
    
    if current_user.role not in ROLES_FORMULARIOS:
        return jsonify({"message": "Forbidden"}), 403
        
    data = request.json or {}
    client = Client.query.get(client_id)
    if not client:
        return jsonify({"error": "Lead no encontrado"}), 404
        
    try:
        if 'created_at' in data and data['created_at']:
            # Parse robustly and convert to UTC to store in database correctly
            from app.api.public.financial_agendas import parse_date_robustly
            new_date = parse_date_robustly(data['created_at'])
            
            import pytz
            try:
                la_paz_tz = pytz.timezone(current_user.timezone or 'America/La_Paz')
            except Exception:
                la_paz_tz = pytz.timezone('America/La_Paz')
            if new_date.tzinfo is not None:
                new_date = new_date.astimezone(la_paz_tz).replace(tzinfo=None)

            # Convertir de la timezone local del usuario a UTC naive para guardar en created_at
            utc_date = la_paz_tz.localize(new_date).astimezone(pytz.UTC).replace(tzinfo=None)
            client.created_at = utc_date
            
        db.session.commit()
        return jsonify({"message": "Fecha de registro actualizada", "client_id": client.id}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400




from app.api import triage_abandonos, triage_metricas  # noqa: E402,F401  (cuelgan /metricas y /abandonos del blueprint)
