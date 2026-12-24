"""Finanzas › Procesadores (04/12/2026): los cobros de Stripe y Hotmart por fecha y los pagos manuales.

Todo es de quien ve Finanzas (`finance_admin_required`), como Diferencias.
"""
from flask import jsonify, request
from flask_login import current_user, login_required

from app.services import conciliacion_csv as lector
from app.services import pasarelas_api_service as pasarelas_api
from app.services import procesadores_service as procesadores

from . import bp
from .finance import _periodo_de_la_consulta, finance_admin_required


@bp.route('/public/finance/procesadores', methods=['GET'])
@login_required
@finance_admin_required
def cobros_de_procesadores():
    """Los cobros del período (`month`, o `start_date`/`end_date`), por fecha: {cobros: [{id, fecha,
    pasarela, nombre, email, bruto, comision, neto, bruto_desconocido, manual, nota}], pasarelas,
    automatico: {pasarela: {conectada, ultima}}}."""
    periodo, error = _periodo_de_la_consulta()
    if error:
        return error
    return jsonify({'cobros': procesadores.cobros_del_periodo(periodo['desde'], periodo['hasta']),
                    'pasarelas': {**lector.PASARELAS, **procesadores.CARGABLES}, 'mes': periodo['mes'],
                    'automatico': pasarelas_api.estado()}), 200


@bp.route('/public/finance/procesadores/actualizar', methods=['POST'])
@login_required
@finance_admin_required
def actualizar_procesadores():
    """Trae ya los cobros del período de las pasarelas conectadas (ADR-W639): {resultado, automatico}."""
    periodo, error = _periodo_de_la_consulta()
    if error:
        return error
    resultado = pasarelas_api.sincronizar(periodo['desde'], periodo['hasta'])
    return jsonify({'resultado': resultado, 'automatico': pasarelas_api.estado()}), 200


@bp.route('/public/finance/procesadores/manual', methods=['POST'])
@login_required
@finance_admin_required
def crear_pago_manual():
    """Carga un pago a mano: {fecha, nombre, email?, monto, medio?, comision?, hora?, nota?}. 201 con la fila."""
    datos = request.get_json(silent=True)
    try:
        fila = procesadores.crear_manual(datos if isinstance(datos, dict) else {}, current_user)
    except ValueError as e:
        return jsonify({'error': str(e)}), 400
    return jsonify(fila), 201


@bp.route('/public/finance/procesadores/manual/<int:movimiento_id>', methods=['DELETE'])
@login_required
@finance_admin_required
def borrar_pago_manual(movimiento_id):
    """Borra un pago cargado a mano. 404 si no existe o vino de un CSV."""
    if not procesadores.borrar_manual(movimiento_id):
        return jsonify({'error': 'Ese pago no existe o vino de un CSV.'}), 404
    return jsonify({'borrado': movimiento_id}), 200
