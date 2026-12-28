"""/api/whatsapp/fichas: armar plantillas desde el Workshop y mandarlas a aprobar (ADR-W688). La forma, en `plantillas_ficha`.

  · GET    /fichas           → {fichas, usos: {nombre: en cuántos flujos}, etiquetas, catalogo, puede_borrar}
  · POST   /fichas           → guarda un borrador. · POST /fichas/mandar → a revisión de Meta, nueva o cambiada.
  · DELETE /fichas/<id>      → un borrador lo borra cualquiera; una de Meta, solo admin y operador, y si no la usa nadie.
"""
from datetime import date

from flask import jsonify, request
from flask_login import current_user, login_required

from app import db
from app.automatizaciones.transporte import ErrorDeEnvio
from app.decorators import broadcast_taller_required
from app.models import WorkshopEvent
from app.models.whatsapp import WaPlantillaConfig, WaRespuestaBoton
from app.models.whatsapp_campana import WaCampana
from app.models.whatsapp_taller import WaPasoTaller, WaPlanTaller
from app.whatsapp import etiquetas_plantillas, plantillas_ficha
from app.whatsapp.api import bp
from app.whatsapp.cliente import ClienteWhatsapp


def _usos():
    """{plantilla: en cuántos flujos de las clases que siguen (o del estándar) está}. La de la invitación cuenta una."""
    filas = (db.session.query(WaPasoTaller.plantilla, db.func.count(db.distinct(WaPlanTaller.id)))
             .join(WaPlanTaller, WaPlanTaller.id == WaPasoTaller.plan_id)
             .outerjoin(WorkshopEvent, WorkshopEvent.id == WaPlanTaller.event_id)
             .filter(WaPasoTaller.plantilla.isnot(None), WaPlanTaller.quitado_en.is_(None),
                     db.or_(WaPlanTaller.event_id.is_(None), WorkshopEvent.date >= date.today()))
             .group_by(WaPasoTaller.plantilla))
    usos = dict(filas.all())
    c = WaCampana.query.first()
    for nombre in {*(c.variantes or [c.plantilla])} if c else ():
        usos[nombre] = usos.get(nombre, 0) + 1
    return usos


def _puede_borrar():
    return bool(getattr(current_user, 'is_admin', False)) or current_user.role in ('admin', 'operator')


@bp.route('/fichas', methods=['GET'])
@login_required
@broadcast_taller_required
def fichas():
    problema = None
    try:
        lista = plantillas_ficha.todas()
    except ErrorDeEnvio as error:
        lista, problema = plantillas_ficha.borradores(), str(error)
    etiquetas, catalogo = etiquetas_plantillas.de([f['n'] for f in lista if f['st'] != 'bor'])
    return jsonify({'fichas': lista, 'problema': problema, 'usos': _usos(), 'etiquetas': etiquetas, 'catalogo': catalogo,
                    'puede_borrar': _puede_borrar()})


def _guardar(accion):
    datos = request.get_json(silent=True)
    try:
        return jsonify({'ficha': accion(datos if isinstance(datos, dict) else {})})
    except (plantillas_ficha.PlantillaInvalida, ErrorDeEnvio) as error:
        db.session.rollback()
        return jsonify({'message': str(error)}), 400


@bp.route('/fichas', methods=['POST'])
@login_required
@broadcast_taller_required
def ficha_borrador():
    return _guardar(lambda d: plantillas_ficha.guardar_borrador(d, current_user.id))


@bp.route('/fichas/mandar', methods=['POST'])
@login_required
@broadcast_taller_required
def ficha_mandar():
    return _guardar(plantillas_ficha.mandar)


@bp.route('/fichas/<ficha_id>', methods=['DELETE'])
@login_required
@broadcast_taller_required
def ficha_borrar(ficha_id):
    if plantillas_ficha.borrar_borrador(ficha_id):
        return '', 204
    if not _puede_borrar():
        return jsonify({'message': 'Solo un admin puede borrar una plantilla que ya está en Meta'}), 403
    try:
        f = next((x for x in map(plantillas_ficha.ficha, plantillas_ficha.de_meta()) if x['id'] == ficha_id), None)
        if f is None:
            return jsonify({'message': 'Esa plantilla ya no existe'}), 404
        if _usos().get(f['n']):
            return jsonify({'message': 'Está en un flujo o en la invitación: sacala de ahí primero'}), 400
        ClienteWhatsapp().borrar_plantilla(f['n'])
    except ErrorDeEnvio as error:
        return jsonify({'message': str(error)}), 400
    WaRespuestaBoton.query.filter_by(plantilla=f['n']).delete()
    WaPlantillaConfig.query.filter_by(plantilla=f['n']).delete()
    etiquetas_plantillas.borrar(f['n'])
    db.session.commit()
    plantillas_ficha.olvidar()
    return '', 204
