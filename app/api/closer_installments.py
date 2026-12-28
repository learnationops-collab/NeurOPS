from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from app.models import Appointment
from app.services.installment_service import InstallmentService

bp = Blueprint('closer_installments_api', __name__)


def _can_access(appt):
    # Cualquier closer puede consultar/editar el plan de cuotas de cualquier cliente (mismo
    # criterio ya aplicado al resto del flujo del closer en esta sesión).
    return current_user.role in ('admin', 'closer')


@bp.route('/installments/<int:appointment_id>', methods=['GET'])
@login_required
def get_installment_plan(appointment_id):
    if current_user.role not in ['closer', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    appt = Appointment.query.get_or_404(appointment_id)
    if not _can_access(appt):
        return jsonify({"message": "Forbidden"}), 403

    # Sin programa_code: cuotas de TODOS los programas del cliente (uso general, ej. pantalla de
    # seguimiento de cobro). Con programa_code: solo las de ese programa (uso específico, ej.
    # elegir qué cuota se está pagando al declarar una venta tipo Cuota para un programa dado).
    programa_code = (request.args.get('programa_code') or '').strip().upper() or None
    plans = InstallmentService.get_plan(appointment_id, programa_code=programa_code)
    return jsonify({"cuotas": [p.to_dict() for p in plans]}), 200
