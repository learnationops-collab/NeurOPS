"""Etapas, links de agendamiento, comision y links de Agendas 2.0 del setter.

Se cuelga del blueprint de `setter.py` (se importa al final de ese archivo).
"""
from flask import request, jsonify
from flask_login import current_user
from app.models import ROLE_SETTER
from app.decorators import role_required
from app.api.setter import bp


# GET /agendas y la bandeja de agendas sin dueño viven en app/api/setter_agendas.py:
# el criterio dejo de ser `Appointment.setter_id` (que tambien llenan las
# cualificaciones de ManyChat) y paso a ser la FUENTE de la agenda.

@bp.route('/booking-link', methods=['GET'])
@role_required(ROLE_SETTER)
def get_booking_links_hierarchical():
    """
    Returns booking links in a hierarchical structure (EventGroup -> Events)
    compatible with the BookingLinkModal component.
    """
    from app.models import EventGroup, Event
    groups = EventGroup.query.all()
    base_url = request.host_url.rstrip('/')
    
    result = []
    for g in groups:
        # Only include groups that have active events assigned to this setter
        active_events = [e for e in g.events if e.is_active and e.setter_id == current_user.id]
        if not active_events:
            continue
            
        group_data = {
            "id": g.id,
            "name": g.name,
            "links": []
        }
        
        for event in active_events:
            group_data["links"].append({
                "id": event.id,
                "name": event.name,
                "url": f"{base_url}/book/{event.utm_source}",
                "slug": event.utm_source
            })
            
        result.append(group_data)
    
    return jsonify(result), 200

@bp.route('/agendas-links', methods=['GET'])
@role_required(ROLE_SETTER)
def mis_links_de_agendamiento():
    """Los links de agendamiento del setter (Agendas 2.0): uno por evento de cada funnel de setting. Lo
    que entra por su link queda a su nombre (Fuente) y aparece en sus agendas como con Calendly."""
    from app.agendas_v2.servicio import links_de_setter
    return jsonify({'links': links_de_setter(current_user)}), 200
