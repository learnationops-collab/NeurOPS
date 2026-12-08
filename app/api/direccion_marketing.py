"""Dirección comercial › Analizar › Marketing (ADR-W360): solo lectura, para la dirección (admin, dirección comercial y de
marketing). Ver `direccion_marketing_service`."""
from datetime import date

from flask import Blueprint, jsonify, request

from app.decorators import _acceso_denegado
from app.models.user import ROLE_ADMIN, ROLE_DIRECTOR_COMERCIAL, ROLE_DIRECTOR_MARKETING, ROLE_OPERATOR
from app.services import direccion_marketing_service, setting_analisis_service
from app.services.comercial_service import ComercialService

bp = Blueprint('direccion_marketing', __name__)

ROLES_CON_ACCESO = (ROLE_ADMIN, ROLE_OPERATOR, ROLE_DIRECTOR_COMERCIAL, ROLE_DIRECTOR_MARKETING)  # operador: ADR-W443
PERIODO_MAXIMO = 400


@bp.before_request
def _solo_direccion():
    return _acceso_denegado(ROLES_CON_ACCESO, 'Acceso de dirección requerido')


def _periodo():
    """(desde, hasta): `?desde&hasta` o los del header de Dirección comercial (`period`, `start_date`, `end_date`)."""
    args = request.args
    try:
        if args.get('desde') and args.get('hasta'):
            desde, hasta = date.fromisoformat(args['desde']), date.fromisoformat(args['hasta'])
        else:
            desde, hasta = ComercialService.rango(args.get('period', 'mes'), args.get('start_date'), args.get('end_date'))
    except ValueError:
        raise ValueError('Las fechas van como AAAA-MM-DD.') from None
    if desde > hasta:
        desde, hasta = hasta, desde
    if (hasta - desde).days > PERIODO_MAXIMO:
        raise ValueError(f'El período no puede pasar de {PERIODO_MAXIMO} días.')
    return desde, hasta


@bp.route('', methods=['GET'])
def resumen():
    try:
        desde, hasta = _periodo()
    except ValueError as error:
        return jsonify({'error': str(error)}), 400
    return jsonify(direccion_marketing_service.resumen(desde, hasta)), 200


@bp.route('/setting', methods=['GET'])
def setting():
    """Marketing › Setting › Analizar: embudo, por qué no califican y demora a la agenda (`setting_analisis_service`)."""
    try:
        desde, hasta = _periodo()
    except ValueError as error:
        return jsonify({'error': str(error)}), 400
    return jsonify(setting_analisis_service.resumen(desde, hasta)), 200


@bp.route('/registros', methods=['GET'])
def registros():
    """`?fuente=setting|workshop&metrica=…[&clave=]`: la lista que suma la cifra (las de Marketing, `fuentes_registros_service`)."""
    try:
        desde, hasta = _periodo()
        datos = direccion_marketing_service.registros(request.args.get('fuente', ''), request.args.get('metrica', ''),
                                                      desde, hasta, request.args.get('clave') or None)
    except ValueError as error:
        return jsonify({'error': str(error)}), 400
    return jsonify(datos), 200
