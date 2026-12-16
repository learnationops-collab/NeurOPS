"""Las reuniones del equipo de una persona, para su Agenda en la Academia (reuniones_fechas)."""
from flask import jsonify, request

from app.agendas_v2 import reuniones_fechas, servicio
from app.api.external import bp
from app.decorators import require_academy_token

RANGO_DIAS = 45
DIA_MS = 86400000


@bp.route('/agenda/equipo/<path:email>/reuniones', methods=['GET'])
@require_academy_token
def agenda_reuniones(email):
    """?desde&hasta (ms, hasta 45 días) → {reuniones: [{id, serie, titulo, inicio, fin, invitados, meet}]}: las
    fechas de «🎥 Team Meetings» a las que está invitado (no hace falta cuenta en Work)."""
    desde, hasta = request.args.get('desde', type=int), request.args.get('hasta', type=int)
    if desde is None or hasta is None or not 0 < hasta - desde <= RANGO_DIAS * DIA_MS:
        return jsonify({'error': 'Rango inválido'}), 400
    lista = reuniones_fechas.de_persona(email, servicio.ms_a_dt(desde), servicio.ms_a_dt(hasta))
    if lista is None:
        return jsonify({'error': 'google'}), 502
    return jsonify({'reuniones': lista}), 200
