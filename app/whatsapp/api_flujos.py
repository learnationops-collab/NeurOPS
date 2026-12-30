"""/api/whatsapp/flujos: los flujos de mensajes de cada workshop (ADR-W688). Con el permiso del broadcast del taller.

  · GET    /flujos?taller=<id>             → {flujos, clase, meta, hoy, variables, asignables}: con su mapa y su gente.
  · POST   /flujos                         → {taller, n?, copia?: <id> | 'estandar'}: uno nuevo, vacío o copiado.
  · GET    /flujos/historial?taller=<id>   → {envios, link_clase}: cómo le fue a cada envío.
  · GET    /flujos/ultimas?taller=<id>     → {ultimas}: cómo le fue a cada mensaje en una clase anterior.
  · POST   /flujos/mejorar                 → {texto, modo, previas}: otra versión escrita por Learnito. No guarda.
  · PUT    /flujos/<id>                    → el documento del editor (`flujo_doc`), entero o por partes. Con `v`, la versión
                                             que se editó: si ya es otra, 409 y la que está.
  · DELETE /flujos/<id>                    → lo quita (se puede deshacer). · POST /flujos/<id>/volver lo trae de vuelta.
  · POST   /flujos/<id>/prender | /apagar  → programa lo que falta, o frena lo que no salió.
  · POST   /flujos/<id>/repetir            → {si}: «Todos los workshops».
  · GET    /flujos/<id>/gente              → {gente, estimados: {paso: cuántos}, abiertos: {paso: cuántos en las 24 h}}.
  · POST   /flujos/<id>/fuentes            → {etiqueta} | {talleres: [ids]} | {csv, t} | {volver: fuente}.
  · DELETE /flujos/<id>/fuentes/<fuente>   → la quita, con la gente que trajo solo ella.
  · PUT    /flujos/<id>/etiqueta           → {etiqueta}: con qué etiqueta queda su gente.
"""
from datetime import datetime

from flask import jsonify, request
from flask_login import current_user, login_required

from app import db
from app.automatizaciones import reparto
from app.automatizaciones.transporte import ErrorDeEnvio
from app.decorators import broadcast_taller_required
from app.models import WorkshopEvent
from app.models.whatsapp_taller import WaPlanTaller
from app.services.claude_service import ClaudeServiceError
from app.whatsapp import envios, flujo_doc, flujo_fuentes, flujo_historial, mejorar, planes, plantillas_ficha, taller
from app.whatsapp.api import _filas, bp

MALOS = (taller.PasoInvalido, flujo_fuentes.FuenteInvalida)


def _hoy():
    return {'usados': envios.usados_hoy(datetime.utcnow()), 'tope': envios.TOPE_DIARIO}


def _plan(plan_id):
    """(el flujo, su clase). El modelo de una serie no se edita desde acá."""
    plan = WaPlanTaller.query.filter(WaPlanTaller.id == plan_id, WaPlanTaller.event_id.isnot(None)).first_or_404()
    return plan, db.session.get(WorkshopEvent, plan.event_id)


def _uno(plan, evento, con_gente=True, **extra):
    c = flujo_doc.contexto([plan], con_gente)
    return jsonify({'flujo': flujo_doc.a_doc(plan, evento, c, con_gente), 'meta': c['meta'], **extra})


def _mal(error):
    db.session.rollback()
    return jsonify({'message': str(error)}), 400


def _datos():
    datos = request.get_json(silent=True)
    return datos if isinstance(datos, dict) else {}


@bp.route('/flujos', methods=['GET'])
@login_required
@broadcast_taller_required
def flujos_de_la_clase():
    evento = WorkshopEvent.query.get_or_404(request.args.get('taller', type=int))
    lista = planes.de(evento)
    c = flujo_doc.contexto(lista)
    return jsonify({
        'flujos': [flujo_doc.a_doc(p, evento, c) for p in lista], 'meta': c['meta'], 'hoy': _hoy(),
        'variables': taller.valores(evento), 'asignables': [{'id': u.id, 'nombre': u.username} for u in reparto.asignables()],
        'clase': {'id': evento.id, 'fecha': evento.date.isoformat(), 'inicio_at': taller._iso(evento.inicio_at)},
    })


@bp.route('/flujos', methods=['POST'])
@login_required
@broadcast_taller_required
def flujo_nuevo():
    datos = _datos()
    evento = WorkshopEvent.query.get_or_404(datos.get('taller') if isinstance(datos.get('taller'), int) else 0)
    copia, origen = datos.get('copia'), None
    if copia == 'estandar':
        origen = taller.estandar()
        origen = origen if origen is not None and origen.pasos else taller.plan_de(evento)
    elif copia:
        origen = _plan(copia if isinstance(copia, int) else 0)[0]
    try:
        plan = planes.crear(evento, datos.get('n'), origen)
    except MALOS as error:
        return _mal(error)
    return _uno(plan, evento), 201


@bp.route('/flujos/historial', methods=['GET'])
@login_required
@broadcast_taller_required
def flujos_historial():
    from app.services.workshop_mensajes_service import link_de_la_clase
    evento = WorkshopEvent.query.get_or_404(request.args.get('taller', type=int))
    try:
        fichas = plantillas_ficha.por_nombre()
    except ErrorDeEnvio:
        fichas = {}
    return jsonify({'envios': flujo_historial.de(evento, fichas), 'link_clase': link_de_la_clase(evento), 'hoy': _hoy()})


@bp.route('/flujos/ultimas', methods=['GET'])
@login_required
@broadcast_taller_required
def flujos_ultimas():
    evento = WorkshopEvent.query.get_or_404(request.args.get('taller', type=int))
    return jsonify({'ultimas': flujo_historial.ultimas(evento)})


@bp.route('/flujos/mejorar', methods=['POST'])
@login_required
@broadcast_taller_required
def flujo_mejorar():
    datos = _datos()
    try:
        return jsonify({'texto': mejorar.mejorar(datos.get('texto'), datos.get('modo'), datos.get('previas'), current_user.id)})
    except mejorar.TextoInvalido as error:
        return _mal(error)
    except ClaudeServiceError as error:
        return jsonify({'message': str(error)}), error.status_code


@bp.route('/flujos/<int:plan_id>', methods=['PUT'])
@login_required
@broadcast_taller_required
def flujo_guardar(plan_id):
    plan, evento = _plan(plan_id)
    datos = _datos()
    try:
        fichas = plantillas_ficha.por_nombre()
    except ErrorDeEnvio:
        fichas = {}
    try:
        flujo_doc.guardar(plan, evento, datos, fichas, {u.id for u in reparto.asignables()})
        planes.propagar(plan, evento)
    except flujo_doc.OtraVersion as error:
        db.session.rollback()
        c = flujo_doc.contexto([plan])
        return jsonify({'message': str(error), 'flujo': flujo_doc.a_doc(plan, evento, c)}), 409
    except MALOS as error:
        return _mal(error)
    return _uno(plan, evento, con_gente='desc' in datos)


@bp.route('/flujos/<int:plan_id>', methods=['DELETE'])
@login_required
@broadcast_taller_required
def flujo_quitar(plan_id):
    try:
        planes.quitar(_plan(plan_id)[0])
    except MALOS as error:
        return _mal(error)
    return '', 204


@bp.route('/flujos/<int:plan_id>/volver', methods=['POST'])
@login_required
@broadcast_taller_required
def flujo_volver(plan_id):
    plan, evento = _plan(plan_id)
    planes.volver(plan)
    return _uno(plan, evento)


@bp.route('/flujos/<int:plan_id>/prender', methods=['POST'])
@login_required
@broadcast_taller_required
def flujo_prender(plan_id):
    plan, evento = _plan(plan_id)
    try:
        fichas = plantillas_ficha.por_nombre()
    except ErrorDeEnvio as error:
        return jsonify({'message': f'Meta no respondió, así que no se pudo revisar: {error}'}), 502
    try:
        programados, pasados = planes.prender(plan, evento, fichas)
        planes.propagar(plan, evento)
    except MALOS as error:
        return _mal(error)
    return _uno(plan, evento, programados=programados, pasados=pasados)


@bp.route('/flujos/<int:plan_id>/apagar', methods=['POST'])
@login_required
@broadcast_taller_required
def flujo_apagar(plan_id):
    plan, evento = _plan(plan_id)
    return _uno(plan, evento, frenados=planes.apagar(plan))


@bp.route('/flujos/<int:plan_id>/repetir', methods=['POST'])
@login_required
@broadcast_taller_required
def flujo_repetir(plan_id):
    plan, evento = _plan(plan_id)
    planes.repetir(plan, evento, bool(_datos().get('si')))
    return _uno(plan, evento, con_gente=False)


@bp.route('/flujos/<int:plan_id>/gente', methods=['GET'])
@login_required
@broadcast_taller_required
def flujo_gente(plan_id):
    from app.whatsapp import audiencia
    plan, _ = _plan(plan_id)
    grupos = flujo_doc.grupos()
    return jsonify({'gente': audiencia.resumen(plan, grupos), **flujo_doc.estimados(plan, grupos)})


@bp.route('/flujos/<int:plan_id>/fuentes', methods=['POST'])
@login_required
@broadcast_taller_required
def flujo_sumar_fuente(plan_id):
    plan, evento = _plan(plan_id)
    datos, carga = _datos(), None
    try:
        if isinstance(datos.get('volver'), dict):
            flujo_fuentes.volver(plan, datos['volver'], current_user.id)
        elif isinstance(datos.get('talleres'), list):
            ids = [int(t) for t in datos['talleres'] if str(t).isdigit()][:60]
            carga = flujo_fuentes.de_talleres(plan, evento, ids, current_user.id)
        elif datos.get('csv'):
            carga = flujo_fuentes.sumar_filas(plan, evento, 'csv', str(datos.get('t') or 'Lista'), _filas(datos), current_user.id)
        else:
            flujo_fuentes.sumar_etiqueta(plan, evento, str(datos.get('etiqueta') or '').strip(), current_user.id)
    except MALOS as error:
        return _mal(error)
    db.session.commit()
    return _uno(plan, evento, carga=carga)


@bp.route('/flujos/<int:plan_id>/fuentes/<fid>', methods=['DELETE'])
@login_required
@broadcast_taller_required
def flujo_quitar_fuente(plan_id, fid):
    plan, evento = _plan(plan_id)
    try:
        quitada = flujo_fuentes.quitar(plan, fid)
    except MALOS as error:
        return _mal(error)
    db.session.commit()
    return _uno(plan, evento, quitada=quitada)


@bp.route('/flujos/<int:plan_id>/etiqueta', methods=['PUT'])
@login_required
@broadcast_taller_required
def flujo_etiqueta(plan_id):
    plan, evento = _plan(plan_id)
    try:
        flujo_fuentes.renombrar(plan, _datos().get('etiqueta'), current_user.id)
    except MALOS as error:
        return _mal(error)
    db.session.commit()
    return _uno(plan, evento)
