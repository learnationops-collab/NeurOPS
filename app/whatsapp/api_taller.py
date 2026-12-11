"""/api/whatsapp/talleres: el broadcast de cada taller (ADR-W259), desde Planificar o el menú. Workshop y triage (ADR-W369).

  · GET  /talleres?ids=1,2              → {talleres: {id: {contactos, pasos, programados, lanzados}}, estandar}
  · GET  /talleres/lista                → los de las últimas 8 semanas y los próximos, para elegir (ADR-W369).
  · GET  /talleres/historial            → los que tienen broadcast (últimos 6 meses), con sus pasos y cómo les fue (ADR-W526).
  · GET  /talleres/<id>                 → el plan (lo crea con la copia del estándar), su audiencia y sus pasos.
  · PUT  /talleres/<id>                 → {descartes?, etiqueta?, pasos?}: cambia lo que todavía no salió.
  · GET  /talleres/etiquetas            → [{nombre, n}]: las etiquetas con contactos de WhatsApp, para sumar de ellas.
  · POST /talleres/<id>/audiencia       → {csv} | {no_cerraron: [taller ids]} | {etiquetas: [nombres]} | {etiqueta}:
                                          suma a la audiencia (varios talleres o varias etiquetas de una, ADR-W475).
  · POST /talleres/<id>/programar       → los borradores pasan a programado; los manda el reloj del motor.
  · POST /talleres/<id>/pausar          → los programados vuelven a borrador (desactivar todo).
  · POST /talleres/<id>/pasos/<p>/estado → {activo}: activa o desactiva un paso solo (ADR-W270).
  · POST /talleres/<id>/estandar        → sus pasos pasan a ser el flujo con que arranca cada taller nuevo.
  · GET  /talleres/<id>/pasos/<paso>    → los números de ese paso, con lo que pasó con cada uno.
"""
from datetime import date, datetime, timedelta

from flask import jsonify, request
from flask_login import current_user, login_required

from app import db
from app.decorators import broadcast_taller_required
from app.models import WorkshopEvent
from app.models.whatsapp_taller import WaPasoTaller
from app.whatsapp import audiencia, envios, historial, taller
from app.whatsapp.api import _filas, bp


def _evento_o_404(evento_id):
    evento = db.session.get(WorkshopEvent, evento_id)
    if evento is None:
        return None, (jsonify({'message': 'Taller no encontrado'}), 404)
    return evento, None


def _hoy():
    return {'usados': envios.usados_hoy(datetime.utcnow()), 'tope': envios.TOPE_DIARIO}


def _respuesta(plan, evento, **extra):
    return jsonify({**taller.a_json(plan, evento), 'hoy': _hoy(), **extra})


@bp.route('/talleres', methods=['GET'])
@login_required
@broadcast_taller_required
def resumen_talleres():
    try:
        ids = [int(x) for x in request.args.get('ids', '').split(',') if x.strip()]
    except ValueError:
        return jsonify({'message': 'ids inválidos'}), 400
    return jsonify(taller.resumenes(ids[:60]))


@bp.route('/talleres/lista', methods=['GET'])
@login_required
@broadcast_taller_required
def lista_talleres():
    """Para elegir el taller: [{id, nombre, fecha, inicio_at, contactos, pasos, programados, lanzados}], el más nuevo primero."""
    eventos = (WorkshopEvent.query.filter(WorkshopEvent.date >= date.today() - timedelta(weeks=8))
               .order_by(WorkshopEvent.date.desc()).limit(30).all())
    resumen = taller.resumenes([e.id for e in eventos])['talleres']
    return jsonify({'talleres': [{'id': e.id, 'nombre': e.name, 'fecha': e.date.isoformat(),
                                  'inicio_at': taller._iso(e.inicio_at), **resumen.get(e.id, {})}
                                 for e in eventos]})


@bp.route('/talleres/historial', methods=['GET'])
@login_required
@broadcast_taller_required
def historial_talleres():
    """Marketing › Workshop › Broadcasts (ADR-W526): para leer lo que se mandó, sin abrir el asistente."""
    return jsonify({'talleres': taller.historial()})


@bp.route('/talleres/etiquetas', methods=['GET'])
@login_required
@broadcast_taller_required
def etiquetas_para_sumar():
    return jsonify({'etiquetas': audiencia.etiquetas_de_audiencia()})


@bp.route('/talleres/<int:evento_id>', methods=['GET'])
@login_required
@broadcast_taller_required
def ver_taller(evento_id):
    evento, error = _evento_o_404(evento_id)
    if error:
        return error
    return _respuesta(taller.plan_de(evento), evento)


@bp.route('/talleres/<int:evento_id>', methods=['PUT'])
@login_required
@broadcast_taller_required
def guardar_taller(evento_id):
    evento, error = _evento_o_404(evento_id)
    if error:
        return error
    plan = taller.plan_de(evento)
    try:
        taller.guardar(plan, request.get_json(silent=True) or {})
    except (taller.PasoInvalido, TypeError, ValueError) as e:
        db.session.rollback()
        return jsonify({'message': str(e) if isinstance(e, taller.PasoInvalido) else 'Datos inválidos'}), 400
    return _respuesta(plan, evento)


@bp.route('/talleres/<int:evento_id>/audiencia', methods=['POST'])
@login_required
@broadcast_taller_required
def sumar_audiencia(evento_id):
    evento, error = _evento_o_404(evento_id)
    if error:
        return error
    plan = taller.plan_de(evento)
    datos = request.get_json(silent=True) or {}
    if isinstance(datos.get('no_cerraron'), list):
        try:
            filas = audiencia.no_cerraron([int(i) for i in datos['no_cerraron']][:60])
        except (TypeError, ValueError):
            return jsonify({'message': 'Talleres inválidos'}), 400
    elif isinstance(datos.get('etiquetas'), list) or datos.get('etiqueta'):
        nombres = datos['etiquetas'] if isinstance(datos.get('etiquetas'), list) else [datos['etiqueta']]
        nombres = list(dict.fromkeys(str(n).strip() for n in nombres if str(n).strip()))[:40]
        # El mismo número en dos etiquetas llega dos veces: `sumar` lo cuenta como repetido y lo carga una vez.
        filas = [f for n in nombres for f in audiencia.de_etiqueta(n)]
    else:
        filas = _filas(datos)
    if not filas:
        return jsonify({'message': 'No llegó ningún número'}), 400
    carga = audiencia.sumar(plan.etiqueta, filas, current_user.id, datetime.utcnow())
    return _respuesta(plan, evento, carga=carga)


@bp.route('/talleres/<int:evento_id>/programar', methods=['POST'])
@login_required
@broadcast_taller_required
def programar_taller(evento_id):
    evento, error = _evento_o_404(evento_id)
    if error:
        return error
    plan = taller.plan_de(evento)
    try:
        n = taller.programar(plan, evento)
    except taller.PasoInvalido as e:
        return jsonify({'message': str(e)}), 400
    return _respuesta(plan, evento, programados=n)


@bp.route('/talleres/<int:evento_id>/pausar', methods=['POST'])
@login_required
@broadcast_taller_required
def pausar_taller(evento_id):
    evento, error = _evento_o_404(evento_id)
    if error:
        return error
    plan = taller.plan_de(evento)
    return _respuesta(plan, evento, pausados=taller.pausar(plan))


@bp.route('/talleres/<int:evento_id>/pasos/<int:paso_id>/estado', methods=['POST'])
@login_required
@broadcast_taller_required
def estado_del_paso(evento_id, paso_id):
    """{activo: bool}: programa o desactiva ese paso solo (ADR-W270)."""
    evento, error = _evento_o_404(evento_id)
    if error:
        return error
    plan = taller.plan_de(evento)
    try:
        taller.activar_paso(plan, evento, paso_id, bool((request.get_json(silent=True) or {}).get('activo')))
    except taller.PasoInvalido as e:
        return jsonify({'message': str(e)}), 400
    return _respuesta(plan, evento)


@bp.route('/talleres/<int:evento_id>/estandar', methods=['POST'])
@login_required
@broadcast_taller_required
def guardar_estandar(evento_id):
    evento, error = _evento_o_404(evento_id)
    if error:
        return error
    return jsonify({'pasos': taller.guardar_como_estandar(taller.plan_de(evento))})


@bp.route('/talleres/<int:evento_id>/pasos/<int:paso_id>', methods=['GET'])
@login_required
@broadcast_taller_required
def numeros_del_paso(evento_id, paso_id):
    paso = db.session.get(WaPasoTaller, paso_id)
    if paso is None or paso.plan.event_id != evento_id:
        return jsonify({'message': 'Paso no encontrado'}), 404
    return jsonify({'numeros': historial.numeros(paso.lote) if paso.lote else []})
