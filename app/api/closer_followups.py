from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from app import db
from app.decorators import require_cron_secret
from app.models import Appointment
from app.services.closer_followup_service import CloserFollowUpService, TIPOS_SEGUIMIENTO, PROGRAM_CODE_NAMES

bp = Blueprint('closer_followups_api', __name__)


def _resolve_closer_id():
    return None if current_user.role == 'admin' else current_user.id


@bp.route('/followups/today', methods=['GET'])
@login_required
def get_followups_today():
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    selected_date = request.args.get('selected_date') or __import__('datetime').date.today().isoformat()
    grouped = CloserFollowUpService.get_today_grouped(_resolve_closer_id(), selected_date)
    return jsonify({
        "grouped": grouped,
        "tipos": TIPOS_SEGUIMIENTO
    }), 200


@bp.route('/followups/pool', methods=['GET'])
@login_required
def get_followups_pool():
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    tipo = request.args.get('tipo')
    sub = request.args.get('sub') or None
    days_since = request.args.get('days_since') or None
    programa = request.args.get('programa') or None
    deuda = request.args.get('deuda') or None
    items = CloserFollowUpService.get_pool(_resolve_closer_id(), tipo=tipo, sub=sub, days_since=days_since, programa=programa, deuda=deuda)
    return jsonify({
        "items": items,
        "programas": PROGRAM_CODE_NAMES
    }), 200


@bp.route('/cartera', methods=['GET'])
@login_required
def get_cartera():
    """"Mi Cartera": los clientes que el closer autenticado efectivamente vendió (por
    email_vendedor), a diferencia de /followups/pool?tipo=cerrada que sigue al dueño ACTUAL de la
    agenda (la cola de "a quién le toca cobrar hoy"). Corrige el bug reportado por el usuario
    (27/ago/2026): closers activos veían en su cartera clientes de closers dados de baja, porque
    ese otro endpoint no filtra a cuál closer específico asignar un cliente huérfano."""
    if current_user.role not in ['closer', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    items = CloserFollowUpService._cartera_items(_resolve_closer_id())
    return jsonify({
        "items": items,
        "programas": PROGRAM_CODE_NAMES
    }), 200


@bp.route('/followups/cuotas', methods=['GET'])
@login_required
def get_followups_cuotas():
    """Cuotas por cobrar: vencidas, de hoy y de los próximos días (`dias`, 7 por defecto), y los cobros
    agendados. `alcance`: `mias` (por defecto) o `todas` (solo admin)."""
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    try:
        dias = min(365, max(0, int(request.args.get('dias', 14))))
    except (TypeError, ValueError):
        dias = 14
    # «Mías» por defecto, también para un admin en el mazo; «todas» solo con el rol admin.
    alcance = 'todas' if request.args.get('alcance') == 'todas' else 'mias'
    return jsonify({
        "items": CloserFollowUpService.cuotas_por_cobrar(current_user, alcance=alcance, dias=dias),
        "puede_ver_todas": current_user.tiene_rol('admin'),
    }), 200


@bp.route('/followups/cuotas/cobrable', methods=['POST'])
@login_required
def marcar_cobrable():
    """Cobrable (true), no cobrable (false) o sin marcar (null) para uno o varios clientes, desde Cuotas por
    cobrar (ADR-W572). Cuerpo: `{client_ids: [...], cobrable}`."""
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    datos = request.get_json(silent=True) or {}
    valor, ids = datos.get('cobrable'), datos.get('client_ids')
    if valor not in (True, False, None):
        return jsonify({"message": "cobrable tiene que ser true, false o null"}), 400
    if not isinstance(ids, list) or not ids or len(ids) > 500 or not all(isinstance(i, int) for i in ids):
        return jsonify({"message": "Mandá entre 1 y 500 clientes"}), 400
    marcados = CloserFollowUpService.marcar_cobrable(ids, valor, current_user)
    return jsonify({"marcados": marcados, "cobrable": valor}), 200


@bp.route('/followups/cuotas/pedir-update', methods=['POST'])
@login_required
def pedir_update_de_cobros():
    """«Pedir update» de uno o varios cobros (ADR-W572): un pedido de actualización por cliente, a quien le
    cobra (o a quien se elija), con aviso en su campanita. Responde en la ficha, como cualquier pedido.
    También va a Ágora, al canal Ventas · General, etiquetando a esa persona (`cobros_agora`).
    Cuerpo: `{items: [{appointment_id, para_id, mensaje, lead, texto, detalle}]}`."""
    from app.models import User
    from app.services import cobros_agora
    from app.services import pedido_actualizacion_service as pedidos

    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    items = (request.get_json(silent=True) or {}).get('items') or []
    if not isinstance(items, list) or not items or len(items) > 300:
        return jsonify({"message": "Mandá entre 1 y 300 cobros"}), 400
    creados, errores = [], 0
    for it in items:
        appt = db.session.get(Appointment, it.get('appointment_id')) if isinstance(it, dict) else None
        para = db.session.get(User, it.get('para_id')) if isinstance(it, dict) and it.get('para_id') else None
        mensaje = (it.get('mensaje') or '').strip() if isinstance(it, dict) else ''
        if not appt or not para or not para.is_active or not mensaje:
            errores += 1
            continue
        try:
            p = pedidos.crear(appt, current_user, mensaje, None, para=para)
        except pedidos.PedidoError:
            db.session.rollback()
            errores += 1
            continue
        cobros_agora.publicar(it.get('lead') or '', para, current_user, it.get('texto') or mensaje,
                              it.get('detalle') if isinstance(it.get('detalle'), dict) else None)
        creados.append({'appointment_id': appt.id, 'client_id': appt.client_id, 'pedido_id': p.id, 'para': para.username})
    return jsonify({"creados": creados, "errores": errores}), 201 if creados else 400


@bp.route('/followups/cuotas/closers', methods=['GET'])
@login_required
def closers_para_cobros():
    """A quién se le puede pedir un update de cobro: los closers activos."""
    from app.models import User
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    closers = User.query.filter(User.role == 'closer', User.is_active.is_(True)).order_by(User.username).all()
    return jsonify({"closers": [{"id": u.id, "nombre": u.username} for u in closers]}), 200


@bp.route('/followups/pool-counts', methods=['GET'])
@login_required
def get_followups_pool_counts():
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    return jsonify(CloserFollowUpService.get_pool_counts(_resolve_closer_id())), 200


@bp.route('/followups/earnings-stats', methods=['GET'])
@login_required
def get_followups_earnings_stats():
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    return jsonify(CloserFollowUpService.get_earnings_stats(_resolve_closer_id())), 200


@bp.route('/followups/goal', methods=['GET'])
@login_required
def get_followups_goal():
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    selected_date = request.args.get('selected_date') or __import__('datetime').date.today().isoformat()
    return jsonify(CloserFollowUpService.get_daily_goal_progress(_resolve_closer_id(), selected_date)), 200


@bp.route('/followups/<int:appt_id>/schedule', methods=['POST'])
@login_required
def schedule_followup(appt_id):
    if current_user.role not in ['closer', 'triage', 'admin']:
        return jsonify({"message": "Forbidden"}), 403

    appt = Appointment.query.get_or_404(appt_id)
    # Cualquier closer puede programar seguimiento sobre cualquier lead (ver process_closer_card
    # para el mismo criterio). Si el dueño quedó inactivo, se reasigna al closer que lo trabaja.
    if current_user.role in ('closer', 'triage') and appt.closer_id != current_user.id:
        from app.models import User
        owner = User.query.get(appt.closer_id)
        if owner and owner.is_active is False:
            appt.closer_id = current_user.id

    data = request.get_json() or {}
    tipo = data.get('tipo')
    if tipo not in TIPOS_SEGUIMIENTO:
        return jsonify({"error": "tipo inválido"}), 400

    CloserFollowUpService.schedule_followup(
        appt,
        tipo=tipo,
        sub=data.get('sub') or '',
        fecha_seguimiento=data.get('fecha_seguimiento'),
        notes=data.get('notes'),
        intento=data.get('intento'),
        reminder_enabled=data.get('followup_reminder_enabled'),
        reminder_time=data.get('followup_reminder_time')
    )
    db.session.commit()
    return jsonify({"message": "Seguimiento programado", "id": appt.id}), 200


@bp.route('/followups/cron/send-reminders', methods=['GET'])
@require_cron_secret
def cron_send_followup_reminders():
    """Manda los avisos de seguimiento por WhatsApp que ya llegaron a la hora que el
    closer eligió al programarlos. Pensado para un cron externo (mismo secreto CRON_SECRET que
    /api/sheets/cron-sync; sin esa variable configurada responde 503) como alternativa al scheduler
    interno — llamarlo de más es seguro, el "una vez por día por cita" evita reenviar.

    Si el interruptor global está apagado (`FOLLOWUP_REMINDERS_ENABLED=false`) responde 200 con
    `disabled: true` y no envía nada, para que un cron ya configurado no empiece a fallar."""
    selected_date = request.args.get('date')
    result = CloserFollowUpService.send_due_reminders(selected_date)
    return jsonify({"status": "success", **result}), 200


@bp.route('/cartera/agendas', methods=['GET'])
@login_required
def get_cartera_agendas():
    """Pestaña "Agendas" de Mi cartera: TODAS las citas del closer en el período pedido, cada
    una con su estado derivado y los totales por estado, para que pueda corroborar cuántas
    agendas tiene y en qué quedó cada una (ver `CloserAgendasService`). Los ids de `period`
    son los mismos de "Ver mis datos" más `proximas` y `todo`; `custom` usa `start_date`/
    `end_date` (YYYY-MM-DD). Un admin sin simular puede pedir un closer puntual con
    `closer_id`; sin eso responde vacío, igual que `/cartera`."""
    if current_user.role not in ['closer', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    from app.services.closer_agendas_service import CloserAgendasService
    closer_id = _resolve_closer_id() or request.args.get('closer_id', type=int)
    data = CloserAgendasService.get_ledger(
        closer_id,
        period=request.args.get('period') or 'mes',
        start_date=request.args.get('start_date'),
        end_date=request.args.get('end_date')
    )
    return jsonify(data), 200


@bp.route('/commission', methods=['GET'])
@login_required
def get_closer_commission():
    """Comisión del mes en curso para el espacio de trabajo del closer (pedido del usuario,
    10/sep/2026): 10% del cash collected neto, mismo total que ya alimenta "Ver mis datos"."""
    if current_user.role not in ['closer', 'admin']:
        return jsonify({"message": "Forbidden"}), 403
    from app.services.commission_service import CommissionService
    return jsonify(CommissionService.get_closer_commission(current_user)), 200


@bp.route('/cartera/agendas/<int:appt_id>/marcar-duplicada', methods=['POST'])
@login_required
def marcar_agenda_duplicada(appt_id):
    """Resuelve una agenda duplicada desde la pestana "Agendas" de Mi cartera.

    Las dos guardas (solo la copia sin resultado, y solo si hay una hermana cercana) y el rastro
    de auditoria viven en `closer_agendas_service.marcar_duplicada`, que comparte con el modal
    del lead del dashboard comercial. Aca queda solo QUIEN puede hacerlo, que es lo unico que
    cambia entre las dos rutas: un closer, solo sobre sus propias agendas.
    """
    if current_user.role not in ['closer', 'admin']:
        return jsonify({"message": "Forbidden"}), 403

    from app.services.closer_agendas_service import marcar_duplicada

    appt = Appointment.query.get_or_404(appt_id)
    closer_id = _resolve_closer_id()
    if closer_id and appt.closer_id != closer_id:
        return jsonify({"message": "Forbidden"}), 403

    ok, mensaje, conservada = marcar_duplicada(appt)
    if not ok:
        return jsonify({"message": mensaje}), 400
    return jsonify({"message": mensaje, "kept_id": conservada}), 200


from app.api import triage_seguir  # noqa: E402,F401  (rutas de «Seguir» de triage en este blueprint)
