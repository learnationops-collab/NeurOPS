"""Marketing › Stories (ADR-W608): el tablero de las stories y la ficha de cada día. Ver `stories_tablero_service`.

Mismos roles que el resto de Marketing (`marketing_anuncios.ROLES_CON_ACCESO`), más la dirección comercial: arma las
campañas de las keywords de stories en el Inbox y mira acá sus respuestas.
"""
from datetime import date, timedelta

from flask import Blueprint, Response, jsonify, request
from flask_login import current_user

from app.api.marketing_anuncios import ROLES_CON_ACCESO
from app.decorators import _acceso_denegado
from app.models.user import ROLE_DIRECTOR_COMERCIAL
from app.services import stories_keyword
from app.services import stories_tablero_service as servicio

bp = Blueprint('marketing_stories', __name__)
PERIODO_MAXIMO = 400


@bp.before_request
def _solo_marketing():
    return _acceso_denegado(ROLES_CON_ACCESO + (ROLE_DIRECTOR_COMERCIAL,), 'Marketing access required')


def _fecha(nombre, defecto=None):
    valor = request.args.get(nombre) if request.method == 'GET' else (request.get_json(silent=True) or {}).get(nombre)
    return date.fromisoformat(valor) if valor else defecto


@bp.route('', methods=['GET'])
def periodo():
    try:
        hasta = _fecha('hasta', date.today())
        desde = _fecha('desde', hasta - timedelta(days=29))
    except ValueError as error:
        return jsonify({'error': str(error)}), 400
    if desde > hasta or (hasta - desde).days > PERIODO_MAXIMO:
        return jsonify({'error': 'Período inválido'}), 400
    return jsonify(servicio.periodo(desde, hasta)), 200


@bp.route('/dia', methods=['GET'])
def dia():
    try:
        fecha = _fecha('fecha', date.today())
    except ValueError as error:
        return jsonify({'error': str(error)}), 400
    return jsonify(servicio.dia(fecha)), 200


@bp.route('/dia', methods=['PUT'])
def guardar_dia():
    cuerpo = request.get_json(silent=True) or {}
    try:
        fecha = _fecha('fecha')
        if not fecha:
            raise ValueError('Falta la fecha')
        cambios = {k: cuerpo[k] for k in ('objetivo', 'creativo_id') if k in cuerpo}
        return jsonify(servicio.guardar_ficha(fecha, cambios, current_user.id)), 200
    except ValueError as error:
        return jsonify({'error': str(error)}), 400


@bp.route('/keyword/flujos', methods=['GET'])
def flujos_de_keyword():
    return jsonify({'flujos': stories_keyword.flujos()}), 200


@bp.route('/keyword', methods=['POST'])
def nueva_keyword():
    """«Nueva keyword»: la campaña de historias por 24 h (`stories_keyword`)."""
    cuerpo = request.get_json(silent=True) or {}
    flujo_id = cuerpo.get('flujo_id')
    if flujo_id is not None and (isinstance(flujo_id, bool) or not isinstance(flujo_id, int)):
        return jsonify({'error': 'Ese flujo no existe'}), 400
    try:
        hecha = stories_keyword.crear(cuerpo.get('palabra'), cuerpo.get('link'), flujo_id, por=current_user.username)
    except stories_keyword.KeywordInvalida as error:
        return jsonify({'error': str(error)}), 400
    return jsonify(hecha), 201


@bp.route('/<ig_id>/imagen', methods=['GET'])
def imagen(ig_id):
    datos, tipo = servicio.imagen(ig_id)
    if not datos:
        return jsonify({'error': 'Sin imagen'}), 404
    return Response(datos, mimetype=tipo, headers={'Cache-Control': 'private, max-age=86400'})
