"""POST /api/navegacion: suma una apertura al contador general (ADR-W686)."""
import logging
import re
from datetime import datetime

from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required
from sqlalchemy.dialects.postgresql import insert as insert_pg
from sqlalchemy.dialects.sqlite import insert as insert_sqlite

from app import db
from app.models import get_impersonation_state
from app.models.navegacion import NavegacionConteo

logger = logging.getLogger(__name__)
bp = Blueprint('navegacion', __name__)

ESPACIO = re.compile(r'^(herramienta|/[a-z0-9/_-]{1,59})$')
SECCION = re.compile(r'^[a-zA-Z0-9_-]{1,40}$')


@bp.route('/navegacion', methods=['POST'])
@login_required
def contar():
    datos = request.get_json(silent=True)
    datos = datos if isinstance(datos, dict) else {}
    espacio, seccion = str(datos.get('espacio') or ''), str(datos.get('seccion') or '')
    if not ESPACIO.match(espacio) or not SECCION.match(seccion):
        return jsonify({'message': 'Sección inválida'}), 400
    # Simulando no cuenta: sería uso de quien prueba, no del rol.
    if get_impersonation_state()[0]:
        return '', 204
    insert = insert_pg if db.engine.dialect.name == 'postgresql' else insert_sqlite
    fila = insert(NavegacionConteo).values(
        dia=datetime.utcnow().date(), rol=current_user.role, espacio=espacio, seccion=seccion, veces=1)
    try:
        db.session.execute(fila.on_conflict_do_update(
            index_elements=['dia', 'rol', 'espacio', 'seccion'], set_={'veces': NavegacionConteo.veces + 1}))
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        logger.error(f'No se pudo sumar al contador de navegación: {e}')
        return jsonify({'message': 'No se pudo contar'}), 500
    return '', 204
