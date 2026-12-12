"""Planificador de la dirección comercial (11/12/2026, ADR-W547).

Ver `planificador`. Solo la dirección: mezcla cash, gasto en anuncios y comisiones del equipo.
El escenario marcado en cada pestaña se guarda compartido (ADR-W550).
"""
import logging

from flask import jsonify, request
from flask_login import current_user

from app import db

from app.api.comercial import _solo_direccion, bp
from app.models import PlanificadorGuardado
from app.services import planificador

logger = logging.getLogger(__name__)


@bp.route('/planificador', methods=['GET'])
def planificador_base():
    if not _solo_direccion():
        return jsonify({'message': 'Forbidden'}), 403
    try:
        return jsonify(planificador.base()), 200
    except Exception as e:
        logger.error(f"planificador: {e}")
        return jsonify({'message': 'No se pudo cargar el Planificador'}), 500


CLAVES_GUARDADAS = ('proyeccion', 'simulacion')


@bp.route('/planificador/guardado', methods=['GET'])
def planificador_guardado():
    if not _solo_direccion():
        return jsonify({'message': 'Forbidden'}), 403
    try:
        filas = PlanificadorGuardado.query.filter(PlanificadorGuardado.clave.in_(CLAVES_GUARDADAS)).all()
        return jsonify({f.clave: f.to_dict() for f in filas}), 200
    except Exception as e:
        logger.error(f"planificador guardado: {e}")
        return jsonify({}), 200


@bp.route('/planificador/guardado/<clave>', methods=['PUT'])
def planificador_guardar(clave):
    """Guarda lo marcado en una pestaña. El cuerpo es un objeto chico (base, palancas, meta)."""
    if not _solo_direccion():
        return jsonify({'message': 'Forbidden'}), 403
    valor = request.get_json(silent=True)
    if clave not in CLAVES_GUARDADAS or not isinstance(valor, dict) or len(str(valor)) > 5000:
        return jsonify({'message': 'Escenario inválido'}), 400
    try:
        fila = db.session.get(PlanificadorGuardado, clave)
        if fila:
            fila.valor = valor
            fila.user_id = current_user.id
        else:
            fila = PlanificadorGuardado(clave=clave, valor=valor, user_id=current_user.id)
            db.session.add(fila)
        db.session.commit()
        return jsonify(fila.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        logger.error(f"planificador guardar {clave}: {e}")
        return jsonify({'message': 'No se pudo guardar'}), 500
