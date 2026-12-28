"""/api/whatsapp/talleres: lo que se lee del broadcast de cada taller (ADR-W259). Workshop y triage (ADR-W369).
Los flujos se arman y se programan en /api/whatsapp/flujos (ADR-W688): acá no se escribe.

  · GET  /talleres?ids=1,2              → {talleres: {id: {contactos, pasos, programados, lanzados}}, estandar}
  · GET  /talleres/etiquetas            → [{nombre, n}]: las etiquetas con contactos de WhatsApp, para sumar de ellas.
  · GET  /talleres/<id>/pasos/<paso>    → los números de ese paso, con lo que pasó con cada uno.
"""
from flask import jsonify, request
from flask_login import login_required

from app import db
from app.decorators import broadcast_taller_required
from app.models.whatsapp_taller import WaPasoTaller
from app.whatsapp import audiencia, historial, taller
from app.whatsapp.api import bp


@bp.route('/talleres', methods=['GET'])
@login_required
@broadcast_taller_required
def resumen_talleres():
    try:
        ids = [int(x) for x in request.args.get('ids', '').split(',') if x.strip()]
    except ValueError:
        return jsonify({'message': 'ids inválidos'}), 400
    return jsonify(taller.resumenes(ids[:60]))


@bp.route('/talleres/etiquetas', methods=['GET'])
@login_required
@broadcast_taller_required
def etiquetas_para_sumar():
    return jsonify({'etiquetas': audiencia.etiquetas_de_audiencia()})


@bp.route('/talleres/<int:evento_id>/pasos/<int:paso_id>', methods=['GET'])
@login_required
@broadcast_taller_required
def numeros_del_paso(evento_id, paso_id):
    paso = db.session.get(WaPasoTaller, paso_id)
    if paso is None or paso.plan.event_id != evento_id:
        return jsonify({'message': 'Paso no encontrado'}), 404
    return jsonify({'numeros': historial.numeros(paso.lote) if paso.lote else []})
