"""Las llamadas de un rango de días, para Llamadas › Tabla y Calendario (ADR-W441): las propias o, para quien
tiene la dirección comercial (Marlon, Mario), las de todo el equipo con un toque."""
from datetime import datetime

from flask import jsonify, request
from flask_login import current_user, login_required
from sqlalchemy import or_

from app.api.closer import bp, _format_appointment_for_deck, _user_day_bounds_utc
from app.models import Appointment

DIRECCION = {'admin', 'director_comercial'}
# El calendario muestra hasta 9 días; más no hace falta y cada fila arma la ficha completa.
MAX_DIAS = 9
FUERA = ['Cancelado', 'Cancelada', 'Reagendado', 'Reagendada']


def puede_ver_equipo(usuario):
    """Cualquiera de sus roles, no solo el activo: Marlon trabaja como closer y también dirige."""
    return bool(DIRECCION & set(usuario.roles))


def _fecha(valor):
    return datetime.strptime(valor or '', '%Y-%m-%d').date()


@bp.route('/llamadas', methods=['GET'])
@login_required
def llamadas_del_rango():
    """`desde`, `hasta` (AAAA-MM-DD, en la zona de quien mira) y `equipo=1`. Devuelve `{filas, puede_equipo, equipo}`."""
    if current_user.role not in ('closer', 'triage', 'admin'):
        return jsonify({'message': 'Forbidden'}), 403
    try:
        desde = _fecha(request.args.get('desde'))
        hasta = _fecha(request.args.get('hasta') or request.args.get('desde'))
    except ValueError:
        return jsonify({'message': 'Fechas inválidas'}), 400
    if hasta < desde or (hasta - desde).days >= MAX_DIAS:
        return jsonify({'message': f'El rango va de 1 a {MAX_DIAS} días'}), 400

    inicio, _ = _user_day_bounds_utc(current_user, desde)
    _, fin = _user_day_bounds_utc(current_user, hasta)
    puede = puede_ver_equipo(current_user)
    equipo = puede and request.args.get('equipo') == '1'

    # Las canceladas o reagendadas desde Confirmación no van a ocurrir: fuera, como en el mazo.
    query = Appointment.query.filter(
        Appointment.start_time >= inicio, Appointment.start_time <= fin,
        Appointment.closer_id.isnot(None),
        or_(Appointment.result.notin_(FUERA), Appointment.result.is_(None), Appointment.result == ''),
    )
    if not equipo:
        query = query.filter(Appointment.closer_id == current_user.id)

    filas = []
    for a in query.order_by(Appointment.start_time.asc()).all():
        # La dirección no ve a quien es closer solo por testeo (admin u operador), salvo a sí mismo.
        if equipo and a.closer_id != current_user.id and a.closer and not a.closer.es_visible_a_direccion:
            continue
        fila = _format_appointment_for_deck(a)
        fila.update({
            'confirmation_stage': a.confirmation_stage,
            'segmento': a.segmento,
            'segmento_puntos': a.segmento_puntos,
            'closer_role': a.closer.role if a.closer else None,
            'viene_de_triage': bool(a.agenda_triage_id),
        })
        filas.append(fila)
    return jsonify({'filas': filas, 'puede_equipo': puede, 'equipo': equipo}), 200
