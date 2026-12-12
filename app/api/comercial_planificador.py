"""Planificador de la dirección comercial (11/12/2026, ADR-W547).

Ver `planificador`. Solo la dirección: mezcla cash, gasto en anuncios y comisiones del equipo.
"""
import logging

from flask import jsonify

from app.api.comercial import _solo_direccion, bp
from app.services import planificador

logger = logging.getLogger(__name__)


@bp.route('/planificador', methods=['GET'])
def planificador_base():
    if not _solo_direccion():
        return jsonify({'message': 'Forbidden'}), 403
    try:
        return jsonify(planificador.base()), 200
    except Exception as e:
        logger.error(f"planificador: {e}")
        return jsonify({'message': 'No se pudo cargar el Planificador'}), 500
