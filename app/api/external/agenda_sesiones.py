"""Sesiones del Ágora en Team Meetings de team@ (ADR-W586, ADR-W587; agendas_v2/sesiones_agora)."""
import re
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from flask import current_app, jsonify, request

from app.agendas_v2 import sesiones_agora
from app.api.external import bp
from app.decorators import require_academy_token

EMAIL = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')


def _repetir(d):
    """{frecuencia: weekly|weekdays, tz} válido, None si no se repite, o False si vino mal."""
    r = d.get('repetir')
    if not r:
        return None
    try:
        ZoneInfo(r.get('tz'))
    except Exception:  # noqa: BLE001
        return False
    return {'frecuencia': r['frecuencia'], 'tz': r['tz']} if r.get('frecuencia') in ('weekly', 'weekdays') else False


def _datos():
    """(inicio con zona, duración, repetir) del cuerpo, o None. inicio: ISO 8601 con zona."""
    d = request.get_json(silent=True) or {}
    try:
        inicio = datetime.fromisoformat(str(d.get('inicio') or '').replace('Z', '+00:00'))
        dur = int(d.get('duracion'))
    except (TypeError, ValueError):
        return None, d
    repetir = _repetir(d)
    if inicio.tzinfo is None or not 5 <= dur <= 240 or repetir is False:
        return None, d
    return (inicio.astimezone(timezone.utc), dur, repetir), d


@bp.route('/agenda/sesiones', methods=['POST'])
@require_academy_token
def agenda_sesion_crear():
    """{inicio (ISO con zona), duracion, titulo, descripcion, invitados [emails], repetir?} → {event_id, calendar_id, meet, notas}."""
    r, d = _datos()
    invitados = sorted({e.strip().lower() for e in d.get('invitados') or [] if isinstance(e, str) and EMAIL.match(e.strip())})
    if not r or len(invitados) < 2:
        return jsonify({'error': 'Datos inválidos (inicio, duracion o invitados)'}), 400
    try:
        inicio, dur, repetir = r
        out = sesiones_agora.crear(inicio, dur, str(d.get('titulo') or 'Sesión')[:200], str(d.get('descripcion') or '')[:4000],
                                   invitados, repetir)
    except Exception as e:  # noqa: BLE001
        current_app.logger.warning(f'[SESIONES AGORA] No se pudo crear: {e}')
        return jsonify({'error': str(e)[:200]}), 502
    return jsonify(out), 200


@bp.route('/agenda/sesiones/<event_id>', methods=['PATCH'])
@require_academy_token
def agenda_sesion_mover(event_id):
    """{inicio, duracion, repetir?}: otro horario para la misma sesión (mismo Meet; si se repite, toda la serie)."""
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
