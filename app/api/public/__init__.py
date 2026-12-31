from flask import Blueprint, request, jsonify
from app.access_policy import es_llamada_de_confianza
from app.models import Client
from app.services.limite_intentos import limitar
from sqlalchemy import or_

bp = Blueprint('public_api', __name__)

@bp.route('/public/clients/check', methods=['POST'])
@limitar('clients-check', 30, 10 * 60)
def check_client_exists():
    data = request.get_json() or {}
    email = data.get('email')
    instagram = data.get('instagram')
    
    if not email and not instagram:
        return jsonify({"error": "Email or Instagram required"}), 400
    
    client = None
    if email:
        client = Client.query.filter_by(email=email).first()
    
    if not client and instagram:
        # Try finding by instagram (case insensitive if possible, or exact)
        # We strip @ if present for consistency
        ig_username = instagram.strip().replace('@', '')
        client = Client.query.filter(or_(Client.instagram == ig_username, Client.instagram == f"@{ig_username}")).first()
    
    if client:
        # A un anónimo solo el id: con un Instagram (público) se sacaba el teléfono de cualquier lead.
        datos = {"id": client.id}
        if es_llamada_de_confianza():
            datos.update(full_name=client.full_name, phone=client.phone, instagram=client.instagram)
        # Las respuestas de la encuesta, solo a un usuario o a un sistema con el secreto de ingesta (n8n, Apps Script).
        if es_llamada_de_confianza():
            datos["survey_answers"] = {sa.question_id: sa.answer for sa in client.survey_answers}
        return jsonify({"exists": True, "client": datos}), 200
    return jsonify({"exists": False}), 200

from . import triage
from . import setter
from . import closer
from . import financial_sales
from . import financial_agendas
from . import financial_agendas_list
from . import financial_agendas_edit
from . import financial_agendas_dedup
from . import finance
from . import finance_equipo
from . import conciliacion
from . import procesadores
from . import finance_cobros
from . import finance_liquidez
from . import finance_personal
from . import workshop_lead
from . import landing_session
from . import job_applications
from . import assistant_applications


@bp.route('/public/clients/search', methods=['GET'])
def search_clients_public():
    """Busca clientes por nombre (usado en buscador del mazo para leads sin agenda)."""
    from sqlalchemy import func
    q = request.args.get('q', '').strip()
    if len(q) < 2:
        return jsonify([]), 200

    term = f"%{q.lower()}%"
    # Busca solo clientes que tienen form_data (vinieron de formulario n8n) o coinciden por nombre
    clients = Client.query.filter(
        func.lower(Client.full_name).like(term)
    ).order_by(Client.created_at.desc()).limit(20).all()

    return jsonify([{
        "client_id": c.id,
        "person_uuid": c.person_uuid,
        "full_name": c.full_name,
        "fuente": (c.form_data or {}).get('fuente_form', 'Formulario'),
        "created_at": c.created_at.isoformat() if c.created_at else None,
        "has_form_data": bool(c.form_data)
    } for c in clients]), 200

