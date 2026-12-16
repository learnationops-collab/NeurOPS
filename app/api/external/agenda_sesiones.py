"""Sesiones 1 a 1 del Ágora en Team Meetings de team@ (ADR-W586, agendas_v2/sesiones_agora)."""
import re
from datetime import datetime, timezone

from flask import current_app, jsonify, request

from app.agendas_v2 import sesiones_agora
from app.api.external import bp
from app.decorators import require_academy_token

EMAIL = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')


def _datos():
    """(inicio con zona, duración) del cuerpo, o None. inicio: ISO 8601 con zona."""
    d = request.get_json(silent=True) or {}
    try:
        inicio = datetime.fromisoformat(str(d.get('inicio') or '').replace('Z', '+00:00'))
        dur = int(d.get('duracion'))
    except (TypeError, ValueError):
        return None, d
    if inicio.tzinfo is None or not 5 <= dur <= 240:
        return None, d
    return (inicio.astimezone(timezone.utc), dur), d


@bp.route('/agenda/sesiones', methods=['POST'])
@require_academy_token
def agenda_sesion_crear():
    """{inicio (ISO con zona), duracion, titulo, descripcion, invitados [emails]} → {event_id, calendar_id, meet, notas}."""
    r, d = _datos()
    invitados = sorted({e.strip().lower() for e in d.get('invitados') or [] if isinstance(e, str) and EMAIL.match(e.strip())})
    if not r or len(invitados) < 2:
        return jsonify({'error': 'Datos inválidos (inicio, duracion o invitados)'}), 400
    try:
        out = sesiones_agora.crear(*r, str(d.get('titulo') or 'Sesión')[:200], str(d.get('descripcion') or '')[:4000], invitados)
    except Exception as e:  # noqa: BLE001
        current_app.logger.warning(f'[SESIONES AGORA] No se pudo crear: {e}')
        return jsonify({'error': str(e)[:200]}), 502
    return jsonify(out), 200


@bp.route('/agenda/sesiones/<event_id>', methods=['PATCH'])
@require_academy_token
def agenda_sesion_mover(event_id):
    """{inicio, duracion}: otro horario para la misma sesión (mismo Meet)."""
    r, _d = _datos()
    if not r:
        return jsonify({'error': 'Datos inválidos (inicio o duracion)'}), 400
    try:
        sesiones_agora.mover(event_id, *r)
    except Exception as e:  # noqa: BLE001
        current_app.logger.warning(f'[SESIONES AGORA] No se pudo mover {event_id}: {e}')
        return jsonify({'error': str(e)[:200]}), 502
    return jsonify({'ok': True}), 200


@bp.route('/agenda/sesiones/<event_id>', methods=['DELETE'])
@require_academy_token
def agenda_sesion_borrar(event_id):
    try:
        sesiones_agora.borrar(event_id)
    except Exception as e:  # noqa: BLE001
        current_app.logger.warning(f'[SESIONES AGORA] No se pudo borrar {event_id}: {e}')
        return jsonify({'error': str(e)[:200]}), 502
    return jsonify({'ok': True}), 200
