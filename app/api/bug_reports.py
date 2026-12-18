from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from app.api.errores import error_interno
from app import db
from app.models import BugReport, BugReportMessage, STATUS_VALUES, REPORT_TYPES, report_type_priority
import logging

logger = logging.getLogger(__name__)
bp = Blueprint('bug_reports', __name__)

MANAGER_ROLES = ('admin', 'operator')


def check_manager():
    if current_user.role not in MANAGER_ROLES:
        return jsonify({"message": "Forbidden: Acceso restringido a administradores y operadores"}), 403
    return None


def get_report_for_participant(report_id):
    """Devuelve (report, error_response). Solo un manager o el propio autor del
    reporte pueden ver/participar en su hilo de mensajes."""
    report = BugReport.query.get_or_404(report_id)
    is_manager = current_user.role in MANAGER_ROLES
    is_owner = report.user_id == current_user.id
    if not is_manager and not is_owner:
        return None, (jsonify({"message": "Forbidden"}), 403)
    return report, None


@bp.route('/bug-reports', methods=['POST'])
@login_required
def create_bug_report():
    data = request.get_json() or {}
    description = (data.get('description') or '').strip()
    problem = (data.get('problem') or '').strip()
    technical_context = data.get('technical_context')
    loom_link = (data.get('loom_link') or '').strip() or None
    # Los reportes reactivos (disparados por un error 5xx/de render capturado) son siempre
    # 'bug' de por si -- el selector solo se le muestra al usuario en el flujo manual, asi que
    # cualquier valor invalido o ausente cae a 'bug' en vez de rechazar el reporte.
    report_type = (data.get('report_type') or 'bug').strip()
    if report_type not in REPORT_TYPES:
        report_type = 'bug'
    # Capturas extra pegadas a mano (Ctrl+V): opcionales, puede venir vacía o ausente. Se filtran
    # strings vacíos/no-string por si el frontend manda basura.
    extra_screenshots = [s for s in (data.get('extra_screenshots') or []) if isinstance(s, str) and s]

    if not description:
        return jsonify({"message": "La descripción es obligatoria"}), 400
    if not technical_context and not problem:
        return jsonify({"message": "Cuéntanos cuál es el problema"}), 400

    try:
        report = BugReport(
            user_id=current_user.id,
            user_role=current_user.role,
            report_type=report_type,
            problem=problem or None,
            description=description,
            route=data.get('route'),
            user_agent=data.get('user_agent'),
            technical_context=technical_context,
            screenshot=data.get('screenshot'),
            extra_screenshots=extra_screenshots or None,
            loom_link=loom_link,
        )
        db.session.add(report)
        db.session.commit()
        return jsonify(report.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error al crear reporte de bug: {str(e)}")
        return error_interno(e, 'Error al crear el reporte', clave='message')


@bp.route('/bug-reports/mine', methods=['GET'])
@login_required
def list_my_bug_reports():
    from app.services import pedidos
    reports = BugReport.query.filter_by(user_id=current_user.id).order_by(BugReport.created_at.desc()).all()
    # La última respuesta de los devs y si salió de Learnito, para Pedidos (ADR-W371).
    respuestas = pedidos.ultimas_respuestas(reports)
    return jsonify([{**r.to_dict(), 'ultima_respuesta': respuestas.get(r.id), 'learnito': r.route == pedidos.DESDE_LEARNITO}
                    for r in reports]), 200


@bp.route('/bug-reports/mine/sin-leer', methods=['GET'])
@login_required
def my_unread_count():
    """Cuántos reportes míos tienen una respuesta que no leí: el globito del botón, en una consulta (ADR-W607).
    Antes el botón pedía la lista entera cada 45 s para contarla. Mismo criterio que `unread_for_user`."""
    n = db.session.query(db.func.count(db.func.distinct(BugReport.id))) \
        .join(BugReportMessage, BugReportMessage.bug_report_id == BugReport.id) \
        .filter(BugReport.user_id == current_user.id, BugReportMessage.sender_id != BugReport.user_id,
                BugReportMessage.created_at > db.func.coalesce(BugReport.user_last_read_at, datetime.min)).scalar()
    return jsonify({'sin_leer': n or 0}), 200


@bp.route('/bug-reports/equipo', methods=['GET'])
@login_required
def list_team_bug_reports():
    """Pedidos › Del equipo (ADR-W371): lo que pidió el equipo comercial, sin captura ni datos técnicos."""
    from app.services import pedidos
    if current_user.role not in pedidos.VEN_EQUIPO:
        return jsonify({"message": "Forbidden"}), 403
    return jsonify(pedidos.del_equipo()), 200


@bp.route('/bug-reports', methods=['GET'])
@login_required
def list_bug_reports():
    forbidden = check_manager()
    if forbidden: return forbidden

    status_filter = request.args.get('status')  # comma separated
    urgency_filter = request.args.get('urgency')
    type_filter = request.args.get('type')  # comma separated ('bug', 'solicitud', 'mejora')
    query = BugReport.query
    if status_filter:
        statuses = [s.strip() for s in status_filter.split(',') if s.strip()]
        if statuses:
            query = query.filter(BugReport.status.in_(statuses))
    if urgency_filter:
        query = query.filter(BugReport.urgency == urgency_filter)
    if type_filter:
        types = [t.strip() for t in type_filter.split(',') if t.strip()]
        if types:
            query = query.filter(BugReport.report_type.in_(types))

    # Bugs primero, despues solicitudes y al final mejoras (ver report_type_priority); dentro
    # de cada tipo el mas nuevo arriba.
    reports = query.order_by(
        report_type_priority(),
        BugReport.created_at.desc()
    ).all()
    return jsonify([r.to_dict() for r in reports]), 200


@bp.route('/bug-reports/<int:report_id>', methods=['GET'])
@login_required
def get_bug_report(report_id):
    forbidden = check_manager()
    if forbidden: return forbidden

    report = BugReport.query.get_or_404(report_id)
    return jsonify(report.to_dict(include_screenshot=True)), 200


@bp.route('/bug-reports/<int:report_id>/status', methods=['PATCH'])
@login_required
def update_bug_report_status(report_id):
    forbidden = check_manager()
    if forbidden: return forbidden

    data = request.get_json() or {}
    status = (data.get('status') or '').strip()
    if status not in STATUS_VALUES:
        return jsonify({"message": "Estado inválido"}), 400

    report = BugReport.query.get_or_404(report_id)
    try:
        report.status = status
        db.session.commit()
        return jsonify(report.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error al actualizar estado del reporte {report_id}: {str(e)}")
        return error_interno(e, 'Error al actualizar', clave='message')


@bp.route('/bug-reports/<int:report_id>/reopen', methods=['POST'])
@login_required
def reopen_bug_report(report_id):
    """El propio reportante marca que el problema sigue presente pese a estar 'resolved'.
    Vuelve a 'open' (reaparece en la cola de pendientes del operador) en vez de obligar a
    crear un reporte nuevo desde cero."""
    report = BugReport.query.get_or_404(report_id)
    if report.user_id != current_user.id:
        return jsonify({"message": "Forbidden"}), 403
    if report.status != 'resolved':
        return jsonify({"message": "Solo se puede reabrir un reporte ya resuelto"}), 400

    data = request.get_json() or {}
    note = (data.get('message') or '').strip()

    try:
        now = datetime.utcnow()
        report.status = 'open'
        report.user_last_read_at = now
        msg = BugReportMessage(
            bug_report_id=report.id,
            sender_id=current_user.id,
            sender_role=current_user.role,
            message=note or 'El problema sigue presente, no quedó resuelto.',
            created_at=now,
        )
        db.session.add(msg)
        db.session.commit()
        return jsonify(report.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error al reabrir el reporte {report_id}: {str(e)}")
        return error_interno(e, 'Error al reabrir', clave='message')


@bp.route('/bug-reports/<int:report_id>/messages', methods=['GET'])
@login_required
def list_bug_report_messages(report_id):
    report, forbidden = get_report_for_participant(report_id)
    if forbidden: return forbidden

    messages = report.messages.all()

    # Abrir el hilo cuenta como "leído" para el lado que lo abre.
    now = datetime.utcnow()
    if current_user.role in MANAGER_ROLES:
        report.manager_last_read_at = now
    if report.user_id == current_user.id:
        report.user_last_read_at = now
    db.session.commit()

    return jsonify({
        "report": report.to_dict(include_screenshot=True),
        "messages": [m.to_dict() for m in messages],
    }), 200


@bp.route('/bug-reports/<int:report_id>/messages', methods=['POST'])
@login_required
def create_bug_report_message(report_id):
    report, forbidden = get_report_for_participant(report_id)
    if forbidden: return forbidden

    data = request.get_json() or {}
    text = (data.get('message') or '').strip()
    loom_link = (data.get('loom_link') or '').strip() or None
    if not text and not loom_link:
        return jsonify({"message": "El mensaje no puede estar vacío"}), 400

    try:
        now = datetime.utcnow()
        msg = BugReportMessage(
            bug_report_id=report.id,
            sender_id=current_user.id,
            sender_role=current_user.role,
            message=text,
            loom_link=loom_link,
            created_at=now,
        )
        db.session.add(msg)

        is_manager = current_user.role in MANAGER_ROLES
        if is_manager:
            report.manager_last_read_at = now
            if report.status == 'open':
                report.status = 'reviewed'
        if report.user_id == current_user.id:
            report.user_last_read_at = now

        db.session.commit()
        return jsonify(msg.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error al agregar mensaje al reporte {report_id}: {str(e)}")
        return error_interno(e, 'Error al enviar el mensaje', clave='message')
