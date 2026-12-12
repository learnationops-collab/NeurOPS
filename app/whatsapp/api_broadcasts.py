"""/api/whatsapp/broadcasts: el broadcast sobre cualquier cosa (ADR-W522). Con el permiso del broadcast del taller: Dari (triage) lo usa.

  · GET    /broadcasts                  → {broadcasts: [...], hoy}: los últimos, con su conteo y estado.
  · POST   /broadcasts                  → {nombre, categoria?}: uno nuevo, en borrador («estudiantes»: contesta triage).
  · GET    /broadcasts/<id>             → el broadcast con su audiencia (cargados, descartados, a cuántos les llega).
  · PUT    /broadcasts/<id>             → {nombre?, contesta?, flujo_id?, plantillas?, descartes?, programado_para?}
  · DELETE /broadcasts/<id>             → solo un borrador.
  · POST   /broadcasts/<id>/sumar       → {csv} | {lista, modo} | {academia, filtro}: suma gente a la audiencia.
  · POST   /broadcasts/<id>/mandar      → deja en cola a los que quedan y todavía no están en el lote.
  · POST   /broadcasts/<id>/frenar      → saca lo que todavía no salió.
  · GET    /broadcasts/listas           → las listas viejas: [{clave, nombre, tipo, fecha, n, contestaron}].
  · GET    /broadcasts/academia         → los grupos de la Academia con cuántos hay en cada filtro.
  · GET    /broadcasts/flujos           → los flujos publicados que se pueden asociar.
  · GET    /broadcasts/<id>/grupos      → los que tocaron cada botón, los que no tocaron nada y a los que no les llegó.
  · POST   /broadcasts/<id>/grupos/mandar → {boton, texto, titulo?, url?}: mensaje común a los de ese botón (ADR-W539).
"""
from datetime import datetime

from flask import jsonify, request
from flask_login import current_user, login_required

from app import db
from app.decorators import broadcast_taller_required
from app.models.whatsapp_broadcast import WaBroadcast
from app.whatsapp import broadcast_grupos, broadcasts, envios, fuentes
from app.whatsapp.api import _filas, _plantillas, bp


def _hoy():
    return {'usados': envios.usados_hoy(datetime.utcnow()), 'tope': envios.TOPE_DIARIO}


def _detalle(b):
    return jsonify({**broadcasts.a_json(b, datetime.utcnow(), con_resumen=True), 'hoy': _hoy()})


def _error(e):
    db.session.rollback()
    return jsonify({'message': str(e)}), 400


@bp.route('/broadcasts', methods=['GET'])
@login_required
@broadcast_taller_required
def broadcasts_lista():
    return jsonify({'broadcasts': broadcasts.lista(datetime.utcnow()), 'hoy': _hoy()})


@bp.route('/broadcasts', methods=['POST'])
@login_required
@broadcast_taller_required
def broadcast_crear():
    try:
        datos = request.get_json(silent=True) or {}
        b = broadcasts.crear(datos.get('nombre'), current_user.id, datetime.utcnow(), datos.get('categoria'))
    except broadcasts.BroadcastInvalido as e:
        return _error(e)
    return _detalle(b), 201


@bp.route('/broadcasts/<int:broadcast_id>', methods=['GET'])
@login_required
@broadcast_taller_required
def broadcast_ver(broadcast_id):
    return _detalle(WaBroadcast.query.get_or_404(broadcast_id))


@bp.route('/broadcasts/<int:broadcast_id>', methods=['PUT'])
@login_required
@broadcast_taller_required
def broadcast_guardar(broadcast_id):
    b = WaBroadcast.query.get_or_404(broadcast_id)
    try:
        broadcasts.guardar(b, request.get_json(silent=True) or {})
    except (broadcasts.BroadcastInvalido, ValueError) as e:
        return _error(e)
    return _detalle(b)


@bp.route('/broadcasts/<int:broadcast_id>', methods=['DELETE'])
@login_required
@broadcast_taller_required
def broadcast_borrar(broadcast_id):
    try:
        broadcasts.borrar(WaBroadcast.query.get_or_404(broadcast_id))
    except broadcasts.BroadcastInvalido as e:
        return _error(e)
    return jsonify({'ok': True})


@bp.route('/broadcasts/<int:broadcast_id>/sumar', methods=['POST'])
@login_required
@broadcast_taller_required
def broadcast_sumar(broadcast_id):
    b = WaBroadcast.query.get_or_404(broadcast_id)
    datos = request.get_json(silent=True) or {}
    fuente = {k: datos[k] for k in ('lista', 'modo', 'academia', 'filtro', 'franjas', 'programas')
              if datos.get(k)}
    if not fuente:
        fuente = {'filas': _filas(datos)}
    try:
        carga = broadcasts.sumar(b, fuente, current_user.id, datetime.utcnow())
    except (broadcasts.BroadcastInvalido, fuentes.FuenteInvalida) as e:
        return _error(e)
    return jsonify({**broadcasts.a_json(b, datetime.utcnow(), con_resumen=True), 'hoy': _hoy(), 'carga': carga})


@bp.route('/broadcasts/<int:broadcast_id>/mandar', methods=['POST'])
@login_required
@broadcast_taller_required
def broadcast_mandar(broadcast_id):
    b = WaBroadcast.query.get_or_404(broadcast_id)
    try:
        plantillas = _plantillas(b.plantillas or [])
        n = broadcasts.mandar(b, plantillas, current_user.id, datetime.utcnow())
    except (broadcasts.BroadcastInvalido, envios.EnvioInvalido) as e:
        return _error(e)
    return jsonify({**broadcasts.a_json(b, datetime.utcnow(), con_resumen=True), 'hoy': _hoy(), 'en_cola': n})


@bp.route('/broadcasts/<int:broadcast_id>/frenar', methods=['POST'])
@login_required
@broadcast_taller_required
def broadcast_frenar(broadcast_id):
    b = WaBroadcast.query.get_or_404(broadcast_id)
    n = broadcasts.frenar(b)
    return jsonify({**broadcasts.a_json(b, datetime.utcnow(), con_resumen=True), 'hoy': _hoy(), 'frenados': n})


@bp.route('/broadcasts/listas', methods=['GET'])
@login_required
@broadcast_taller_required
def broadcast_listas():
    return jsonify({'listas': fuentes.listas_viejas()})


@bp.route('/broadcasts/academia', methods=['GET'])
@login_required
@broadcast_taller_required
def broadcast_academia():
    return jsonify(fuentes.conteos_academia())


@bp.route('/broadcasts/flujos', methods=['GET'])
@login_required
@broadcast_taller_required
def broadcast_flujos():
    return jsonify({'flujos': broadcasts.flujos_publicados()})


@bp.route('/broadcasts/<int:broadcast_id>/grupos', methods=['GET'])
@login_required
@broadcast_taller_required
def broadcast_grupos_ver(broadcast_id):
    b = WaBroadcast.query.get_or_404(broadcast_id)
    return jsonify({'grupos': broadcast_grupos.grupos(b, datetime.utcnow())})


@bp.route('/broadcasts/<int:broadcast_id>/grupos/mandar', methods=['POST'])
@login_required
@broadcast_taller_required
def broadcast_grupos_mandar(broadcast_id):
    b = WaBroadcast.query.get_or_404(broadcast_id)
    datos = request.get_json(silent=True) or {}
    try:
        n = broadcast_grupos.mandar(b, datos.get('boton'), datos, current_user.id, datetime.utcnow())
    except (broadcast_grupos.GrupoInvalido, ValueError) as e:
        return _error(e)
    return jsonify({'en_cola': n, 'grupos': broadcast_grupos.grupos(b, datetime.utcnow())})
