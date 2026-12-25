"""API de la inactividad (/api/inbox/inactividad): se cuelga del blueprint de `api.py`, con su guardia (el
setter la ve; la cambian admin, operador y dirección comercial)."""
import logging

from flask import jsonify, request
from flask_login import current_user

from app import db
from app.automatizaciones import inactividad
from app.automatizaciones.api import bp

logger = logging.getLogger(__name__)


@bp.route('/inactividad', methods=['GET'])
def ver_inactividad():
    return jsonify(inactividad.estado())


@bp.route('/inactividad', methods=['PUT'])
def cambiar_inactividad():
    datos = request.get_json(silent=True)
    activa = datos.get('activa') if isinstance(datos, dict) else None
    if not isinstance(activa, bool):
        return jsonify({'message': '«activa» es sí o no'}), 400
    try:
        inactividad.cambiar(activa)
    except inactividad.SinGemelos as error:
        return jsonify({'message': str(error)}), 409
    db.session.commit()
    logger.warning(f'[MOTOR IG] Inactividad {"prendida" if activa else "apagada"} por {current_user.username}')
    return jsonify(inactividad.estado())
