"""Lo que suma el editor de flujos por macroetapas (ADR-W299), colgado del blueprint del Inbox.

  · GET /flujos/<id>/revision: los chequeos de «Publicar» (`revision.py`). Lo ven todos, el setter también.
  · GET /flujos/<id>/versiones: el historial del flujo (versiones publicadas y propuestas de cambio).
El resto del lienzo sale de lo que ya existe: el flujo, sus campañas, el embudo con sus macroetapas y la Guía.
"""
from flask import jsonify
from flask_login import current_user

from app.automatizaciones import revision
from app.automatizaciones.api import ROLES_CON_ACCESO, _flujo_o_404, _iso, bp
from app.automatizaciones.api_propuestas import _resumen as _resumen_propuesta
from app.automatizaciones.modelos import AutFlujoVersion, AutPropuesta

MAX_VERSIONES = 30


@bp.route('/flujos/<int:flujo_id>/revision', methods=['GET'])
def revisar_flujo(flujo_id):
    flujo, error = _flujo_o_404(flujo_id)
    if error:
        return error
    return jsonify({'chequeos': revision.revisar(flujo)})


@bp.route('/flujos/<int:flujo_id>/versiones', methods=['GET'])
def versiones_flujo(flujo_id):
    flujo, error = _flujo_o_404(flujo_id)
    if error:
        return error
    versiones = (AutFlujoVersion.query.filter_by(flujo_id=flujo.id)
                 .order_by(AutFlujoVersion.numero.desc()).limit(MAX_VERSIONES).all())
    propuestas = AutPropuesta.query.filter_by(flujo_id=flujo.id)
    if current_user.role not in ROLES_CON_ACCESO:  # el setter ve solo las suyas, como en /propuestas
        propuestas = propuestas.filter_by(autor_id=current_user.id)
    return jsonify({
        'versiones': [{'id': v.id, 'numero': v.numero, 'publicada_en': _iso(v.publicada_en),
                       'pasos': len((v.grafo or {}).get('nodos') or []),
                       'vigente': v.id == flujo.version_publicada_id} for v in versiones],
        'propuestas': [_resumen_propuesta(p) for p in propuestas.order_by(AutPropuesta.id.desc()).limit(MAX_VERSIONES)],
        'cambios_sin_publicar': bool(flujo.version_publicada is None or flujo.grafo != flujo.version_publicada.grafo),
    })
