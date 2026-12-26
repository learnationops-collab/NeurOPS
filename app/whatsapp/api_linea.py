"""/api/whatsapp/linea: escribirle a un lead desde el número de ventas (ADR-W333; el principal desde ADR-W402).
Lo usan triage (Dari), admin y operador.

  · GET  /linea                         → {linea: {clave, nombre, telefono} | null}: si el usuario tiene número.
  · GET  /linea/plantillas?agenda=<id>  → {linea, valores, plantillas: [{nombre, idioma, texto, vista, botones,
                                           variables, faltan}], sugerida}
  · POST /linea/escribir                → {agenda, nombre, idioma} → {contacto_id}; con `texto` en vez de plantilla,
                                           texto libre (solo con la ventana de 24 h abierta, `ventana_hasta`)
"""
from datetime import datetime

from flask import jsonify, request
from flask_login import current_user, login_required

from app import db
from app.models.booking import Appointment
from app.whatsapp import linea_escribir
from app.whatsapp.api import bp


def _linea_y_agenda(agenda_id):
    linea = linea_escribir.linea_de(current_user)
    if linea is None:
        return None, None, (jsonify({'message': 'No tenés un número de WhatsApp en Work'}), 403)
    appt = db.session.get(Appointment, agenda_id) if agenda_id else None
    if appt is None:
        return None, None, (jsonify({'message': 'No encontré esa agenda'}), 404)
    return linea, appt, None


@bp.route('/linea', methods=['GET'])
@login_required
def mi_linea():
    linea = linea_escribir.linea_de(current_user)
    return jsonify({'linea': linea.to_dict() if linea else None})


@bp.route('/linea/plantillas', methods=['GET'])
@login_required
def plantillas_de_la_linea():
    linea, appt, error = _linea_y_agenda(request.args.get('agenda', type=int))
    if error:
        return error
    try:
        return jsonify(linea_escribir.plantillas(linea, appt))
    except linea_escribir.EscrituraInvalida as e:
        return jsonify({'message': str(e)}), 502


@bp.route('/linea/escribir', methods=['POST'])
@login_required
def escribir_desde_la_linea():
    datos = request.get_json(silent=True) or {}
    linea, appt, error = _linea_y_agenda(datos.get('agenda'))
    if error:
        return error
    try:
        if datos.get('texto') is not None:
            contacto = linea_escribir.mandar_texto(linea, appt, datos.get('texto'), current_user.id, datetime.utcnow())
        else:
            contacto = linea_escribir.mandar(linea, appt, (datos.get('nombre') or '').strip(),
                                             (datos.get('idioma') or 'es').strip(), current_user.id, datetime.utcnow())
    except linea_escribir.EscrituraInvalida as e:
        db.session.rollback()
        return jsonify({'message': str(e)}), 400
    from app.automatizaciones import confirma_mensaje
    contacto_id = contacto.id
    confirma_mensaje.contactada(appt, current_user)
    return jsonify({'contacto_id': contacto_id}), 201
