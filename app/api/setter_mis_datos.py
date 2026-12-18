"""Mis datos del setter (ADR-W601): sus listas del período y la comparación.

Se cuelga del blueprint de `setter.py` (se importa al final de ese archivo).
"""
import logging
from datetime import date

from flask import jsonify, request
from flask_login import current_user

from app.api.errores import error_interno
from app.api.setter import bp
from app.decorators import role_required
from app.models import ROLE_SETTER, User
from app.services import setter_mis_datos as mis

logger = logging.getLogger(__name__)


def _periodo():
    try:
        hoy = date.today()
        desde = date.fromisoformat(request.args.get('desde') or hoy.replace(day=1).isoformat())
        hasta = date.fromisoformat(request.args.get('hasta') or hoy.isoformat())
    except ValueError:
        return None
    return mis.limites(desde, hasta)


def _nombre(u):
    return (u.username or '').strip() or f'Setter {u.id}'


def _con_trabajo(usuarios, dias=60):
    """Los que generaron alguna agenda en los últimos `dias`: un usuario de prueba con rol setter (el de la revisión de
    Meta, que hasta carga reportes) no es alguien con quien compararse."""
    from datetime import datetime, timedelta
    from app import db
    from app.models import Appointment
    ids = {i for (i,) in db.session.query(Appointment.setter_id).filter(
        Appointment.setter_id.isnot(None), Appointment.created_at >= datetime.utcnow() - timedelta(days=dias)).distinct()}
    return [u for u in usuarios if u.id in ids]


@bp.route('/mis-datos', methods=['GET'])
@role_required(ROLE_SETTER)
def mis_datos():
    periodo = _periodo()
    if not periodo:
        return jsonify({'error': 'Fechas inválidas'}), 400
    desde, hasta = periodo
    try:
        from app.agendas_v2.servicio import setters_activos
        from app.services.setter_analitica import comision_de
        try:
            comision = comision_de(current_user)
        except Exception as e:
            logger.error(f"[mis_datos] comisión {current_user.id}: {e}")
            comision = None
        return jsonify({
            'desde': desde.isoformat(), 'hasta': hasta.isoformat(),
            'listas': mis.listas(current_user, desde, hasta),
            'comision': comision,
            'wins': mis.wins(current_user.id, desde, hasta),
            'setters': [{'id': u.id, 'nombre': _nombre(u)} for u in _con_trabajo(setters_activos()) if u.id != current_user.id],
        })
    except Exception as e:
        return error_interno(e, 'mis_datos')


@bp.route('/mis-datos/comparar', methods=['GET'])
@role_required(ROLE_SETTER)
def mis_datos_comparar():
    """`con`: anterior (el tramo de igual largo justo antes), equipo (la suma de los setters activos, con cuántos
    son para sacar el promedio) o el id de otro setter. Solo cuentas, sin nombres."""
    periodo = _periodo()
    if not periodo:
        return jsonify({'error': 'Fechas inválidas'}), 400
    desde, hasta = periodo
    con = request.args.get('con') or 'anterior'
    try:
        from app.agendas_v2.servicio import setters_activos
        if con == 'anterior':
            d, h = mis.anterior(desde, hasta)
            return jsonify({'con': con, 'desde': d.isoformat(), 'hasta': h.isoformat(), 'personas': 1,
                            'agregado': mis.agregado(mis.listas(current_user, d, h))})
        if con == 'equipo':
            total, personas = {}, 0
            for u in _con_trabajo(setters_activos()):
                ag = mis.agregado(mis.listas(u, desde, hasta))
                if not ag.get('entrantes'):
                    continue  # sin conversaciones en el período (de licencia, recién llegado): no baja el promedio
                personas += 1
                for k, filas in ag.items():
                    total.setdefault(k, []).extend(filas)
            return jsonify({'con': con, 'desde': desde.isoformat(), 'hasta': hasta.isoformat(),
                            'personas': max(1, personas), 'agregado': total})
        otro = User.query.get(int(con)) if con.isdigit() else None
        if not otro or otro.id == current_user.id or otro.id not in {u.id for u in setters_activos()}:
            return jsonify({'error': 'Setter no encontrado'}), 404
        return jsonify({'con': con, 'nombre': _nombre(otro), 'desde': desde.isoformat(), 'hasta': hasta.isoformat(),
                        'personas': 1, 'agregado': mis.agregado(mis.listas(otro, desde, hasta))})
    except Exception as e:
        return error_interno(e, 'mis_datos_comparar')
