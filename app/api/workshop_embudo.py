"""/api/workshop/embudo: Workshop › Embudo (ADR-W615). Ver `workshop_embudo_service`.

  · GET    ?evento_id=                       → {talleres, semana}: los próximos talleres, los que ya fueron (historial,
                                               ADR-W620) y la semana del elegido (por defecto, el próximo).
  · POST   /<evento>/mensajes                → crea {tipo: dari|auto, a_quien?, dia, minuto, titulo, texto, grupo?,
                                               plantilla?, categoria?} → {id, semana}
  · PATCH  /<evento>/mensajes/<id>           → {dia?, minuto?, titulo?, texto?, grupo?} → {semana}
  · DELETE /<evento>/mensajes/<id>           → {semana}
  · POST   /<evento>/mensajes/<id>/activar   → programa un automático en borrador → {semana}
  · POST   /<evento>/plantilla               → la semana pasa a ser el estándar de los talleres nuevos.

Mismos roles que Workshop (admin, operador, dirección de marketing).
"""
from datetime import timedelta

from flask import Blueprint, jsonify, request

from app import db
from app.decorators import _acceso_denegado
from app.models import WorkshopEvent
from app.models.user import ROLE_ADMIN, ROLE_DIRECTOR_MARKETING, ROLE_OPERATOR
from app.services import workshop_embudo_service as servicio
from app.services.workshop_agenda_service import hoy_taller

bp = Blueprint('workshop_embudo', __name__)
SEMANAS_HISTORIAL = 12


@bp.before_request
def _solo_workshop():
    return _acceso_denegado((ROLE_ADMIN, ROLE_OPERATOR, ROLE_DIRECTOR_MARKETING), 'Workshop access required')


def _evento(evento_id):
    evento = db.session.get(WorkshopEvent, evento_id)
    if evento is None:
        raise LookupError('Taller no encontrado')
    return evento


def _con_semana(evento, codigo=200, **extra):
    return jsonify({'semana': servicio.semana(evento), **extra}), codigo


@bp.errorhandler(ValueError)
def _invalido(error):
    return jsonify({'message': str(error)}), 400


@bp.errorhandler(LookupError)
def _no_esta(error):
    return jsonify({'message': str(error)}), 404


@bp.route('', methods=['GET'])
def ver():
    hoy = hoy_taller()
    lista = (WorkshopEvent.query.filter(WorkshopEvent.date >= hoy - timedelta(weeks=SEMANAS_HISTORIAL))
             .order_by(WorkshopEvent.date).all())
    talleres = [{'id': e.id, 'fecha': e.date.isoformat(), 'nombre': e.name, 'pasado': servicio.pasado(e)} for e in lista]
    pedido = request.args.get('evento_id', type=int)
    if pedido:
        evento = _evento(pedido)
    else:
        evento = next((e for e in lista if not servicio.pasado(e)), lista[-1] if lista else None)
    return jsonify({'talleres': talleres, 'semana': servicio.semana(evento) if evento else None})


@bp.route('/<int:evento_id>/mensajes', methods=['POST'])
def crear(evento_id):
    evento = _evento(evento_id)
    nuevo = servicio.crear(evento, request.get_json(silent=True) or {})
    return _con_semana(evento, 201, id=nuevo)


@bp.route('/<int:evento_id>/mensajes/<item_id>', methods=['PATCH'])
def editar(evento_id, item_id):
    evento = _evento(evento_id)
    servicio.editar(evento, item_id, request.get_json(silent=True) or {})
    return _con_semana(evento)


@bp.route('/<int:evento_id>/mensajes/<item_id>', methods=['DELETE'])
def borrar(evento_id, item_id):
    evento = _evento(evento_id)
    servicio.borrar(evento, item_id)
    return _con_semana(evento)


@bp.route('/<int:evento_id>/mensajes/<item_id>/activar', methods=['POST'])
def activar(evento_id, item_id):
    evento = _evento(evento_id)
    servicio.activar(evento, item_id)
    return _con_semana(evento)


@bp.route('/<int:evento_id>/plantilla', methods=['POST'])
def guardar_plantilla(evento_id):
    return jsonify(servicio.guardar_como_plantilla(_evento(evento_id)))
