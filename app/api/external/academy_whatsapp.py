"""El número de fulfillment para la Academia (ADR-W403, Academia ADR-288). Token de la Academia.

  · GET  /whatsapp/plantillas?telefono=&nombre=&link=  → {linea, plantillas: [{nombre, idioma, categoria, vista, botones}],
                                                   ventana_hasta}
  · POST /whatsapp/escribir  {telefono, nombre, plantilla, idioma, valores} o {telefono, nombre, texto}, con
                             autor {email, nombre} → {wamid, texto, plantilla}
  · POST /whatsapp/destino   {telefono, destino: alumno|desconocido|lead} → {ok}
"""
from datetime import datetime

from flask import jsonify, request

from app import db
from app.api.external import bp
from app.decorators import require_academy_token
from app.whatsapp import academia_escribir
from app.whatsapp.linea_escribir import EscrituraInvalida


def _primer_nombre(nombre):
    return (nombre or '').strip().split(' ')[0]


@bp.route('/whatsapp/plantillas', methods=['GET'])
@require_academy_token
def whatsapp_plantillas():
    valores = {'nombre': _primer_nombre(request.args.get('nombre'))}
    # El link de un paso de protocolo, para las plantillas paso_* que lo llevan (Academia ADR-438)
    if request.args.get('link'):
        valores['link'] = request.args.get('link')
    try:
        return jsonify(academia_escribir.plantillas(request.args.get('telefono'), valores, datetime.utcnow()))
    except EscrituraInvalida as e:
        return jsonify({'message': str(e)}), 502


@bp.route('/whatsapp/escribir', methods=['POST'])
@require_academy_token
def whatsapp_escribir():
    datos = request.get_json(silent=True) or {}
    datos['valores'] = {'nombre': _primer_nombre(datos.get('nombre')), **(datos.get('valores') or {})}
    try:
        return jsonify(academia_escribir.mandar(datos, datetime.utcnow())), 201
    except EscrituraInvalida as e:
        db.session.rollback()
        return jsonify({'message': str(e)}), 400


@bp.route('/whatsapp/destino', methods=['POST'])
@require_academy_token
def whatsapp_destino():
    datos = request.get_json(silent=True) or {}
    try:
        return jsonify({'ok': academia_escribir.destino(datos.get('telefono'), datos.get('destino'))})
    except EscrituraInvalida as e:
        return jsonify({'message': str(e)}), 400
