"""Resultado > Proceso: guardar el guion de la llamada y leerlo con Learnito (ADR-W349).

Mismo permiso que reportar el resultado: la dirección, el closer y el triage.
"""
import logging

from flask import jsonify, request
from flask_login import current_user

from app import db
from app.api.ficha import bp
from app.api.ficha.escritura import _agenda_y_permiso
from app.services import proceso_llamada_service as proceso
from app.services.claude_service import ClaudeServiceError

logger = logging.getLogger(__name__)


@bp.route('/<int:appt_id>/proceso', methods=['PUT'])
def guardar_proceso(appt_id):
    appt, error = _agenda_y_permiso(appt_id, 'reportar')
    if error:
        return error
    estado = (request.get_json(silent=True) or {}).get('estado')
    try:
        actualizado = proceso.guardar(appt, estado, current_user)
        db.session.commit()
    except proceso.ProcesoInvalido as e:
        db.session.rollback()
        return jsonify({'message': str(e)}), 400
    return jsonify({'actualizado': actualizado})


@bp.route('/<int:appt_id>/proceso/lectura', methods=['POST'])
def leer_proceso(appt_id):
    _, error = _agenda_y_permiso(appt_id, 'reportar')
    if error:
        return error
    datos = request.get_json(silent=True) or {}
    fuentes = datos.get('fuentes')
    if not isinstance(fuentes, list):
        return jsonify({'message': 'Faltan las respuestas para leer.'}), 400
    try:
        notas = proceso.leer(datos.get('examen'), fuentes, current_user)
    except ClaudeServiceError as e:
        logger.error(f'[PROCESO] Learnito no pudo leer la agenda #{appt_id}: {e}')
        return jsonify({'message': f'Learnito no pudo leer: {e}'}), e.status_code
    return jsonify({'notas': notas})
