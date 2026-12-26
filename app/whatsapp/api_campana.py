"""/api/whatsapp/campana: la campaña del taller y los próximos talleres (ADR-W539). Con el permiso del broadcast del taller.

  · GET  /campana                          → {config, taller (el próximo, con su reparto), proximos, hoy}
  · PUT  /campana                          → {activa?, talleres_auto?, por_dia?, plantilla?, idioma?, parametros?,
                                              unica?: 'YYYY-MM-DD' o null}
  · POST /campana/seguir                   → «Mandar el resto» de una tanda frenada (ADR-W655).
  · POST /campana/lista                    → {csv} | {numeros}: suma a la lista de la campaña.
  · POST /campana/talleres/<id>/grupo      → {url}: el link del grupo al que lleva la invitación.
  · POST /campana/talleres/<id>/saltear    → «No hay taller esa semana».
La fecha y la hora de un taller se cambian con PUT /api/workshop/events/<id>, como en Marketing › Workshop.
"""
from datetime import datetime

from flask import jsonify, request
from flask_login import current_user, login_required

from app import db
from app.decorators import broadcast_taller_required
from app.models import WorkshopEvent
from app.whatsapp import campana, campana_prueba, envios, talleres_auto
from app.whatsapp.api import _filas, bp


def _todo():
    ahora = datetime.utcnow()
    return jsonify({**campana.resumen(ahora), 'proximos': talleres_auto.proximos(ahora),
                    'hoy': {'usados': envios.usados_hoy(ahora), 'tope': envios.TOPE_DIARIO}})


def _error(e):
    db.session.rollback()
    return jsonify({'message': str(e)}), 400


@bp.route('/campana', methods=['GET'])
@login_required
@broadcast_taller_required
def campana_ver():
    return _todo()


@bp.route('/campana', methods=['PUT'])
@login_required
@broadcast_taller_required
def campana_guardar():
    try:
        campana.guardar(campana.config(), request.get_json(silent=True) or {})
    except campana.CampanaInvalida as e:
        return _error(e)
    return _todo()


@bp.route('/campana/seguir', methods=['POST'])
@login_required
@broadcast_taller_required
def campana_seguir():
    campana_prueba.seguir()
    return _todo()


@bp.route('/campana/lista', methods=['POST'])
@login_required
@broadcast_taller_required
def campana_lista():
    try:
        r = campana.sumar_a_la_lista(campana.config(), _filas(request.get_json(silent=True) or {}), current_user.id,
                                     datetime.utcnow())
    except campana.CampanaInvalida as e:
        return _error(e)
    return jsonify({'carga': r})


def _evento(evento_id):
    return WorkshopEvent.query.get_or_404(evento_id)


@bp.route('/campana/talleres/<int:evento_id>/grupo', methods=['POST'])
@login_required
@broadcast_taller_required
def campana_grupo(evento_id):
    try:
        talleres_auto.pegar_grupo(_evento(evento_id), (request.get_json(silent=True) or {}).get('url'))
    except talleres_auto.TallerInvalido as e:
        return _error(e)
    return _todo()


@bp.route('/campana/talleres/<int:evento_id>/saltear', methods=['POST'])
@login_required
@broadcast_taller_required
def campana_saltear(evento_id):
    try:
        talleres_auto.saltear(_evento(evento_id))
    except talleres_auto.TallerInvalido as e:
        return _error(e)
    talleres_auto.asegurar()  # el siguiente ocupa su lugar
    return _todo()
