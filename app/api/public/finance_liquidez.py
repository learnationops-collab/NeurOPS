"""Finanzas › Profit (07/11/2026): la foto de saldos de las cuentas de cada mes.

GET ?month=YYYY-MM devuelve la foto (o null si nadie la cargó). PUT {month, accounts?, ads_spent?,
next_income?, expenses?, plan?} cambia solo lo que trae. Cambiar las cuentas fecha la foto con el momento: desde
ahí, lo que se pague del payroll sigue restando en Profit (ver app/models/liquidez.py). Los gastos
(Profit › Gastos, 04/12/2026) y el plan (Profit › Mes actual, 07/12/2026) no mueven esa fecha.
"""
from datetime import datetime

from flask import jsonify, request
from flask_login import current_user, login_required

from app import db
from app.models import FinanceLiquidity

from . import bp
from .finance import finance_admin_required

MAX_CUENTAS = 12
MAX_PARTES = 6
MAX_GASTOS = 20


def _mes_valido(mes):
    return isinstance(mes, str) and len(mes) == 7 and mes[4] == '-' and mes.replace('-', '').isdigit()


def _monto(valor):
    return round(float(valor or 0), 2)


def _cuentas(crudas):
    if not isinstance(crudas, dict) or len(crudas) > MAX_CUENTAS:
        raise ValueError('«accounts» tiene que ser {cuenta: [montos]}')
    limpias = {}
    for cuenta, partes in crudas.items():
        partes = partes if isinstance(partes, list) else [partes]
        limpias[str(cuenta)[:40]] = [_monto(p) for p in partes[:MAX_PARTES]]
    return limpias


def _gastos(crudos):
    if not isinstance(crudos, list) or len(crudos) > MAX_GASTOS:
        raise ValueError('«expenses» tiene que ser una lista de {nombre, monto, gastado}')
    limpios = []
    for g in crudos:
        if not isinstance(g, dict):
            raise ValueError('Cada gasto es {nombre, monto, gastado}')
        nombre = str(g.get('nombre') or '').strip()[:40]
        if nombre:
            limpios.append({'nombre': nombre, 'monto': _monto(g.get('monto')), 'gastado': _monto(g.get('gastado'))})
    return limpios


def _plan(crudo):
    if not isinstance(crudo, list) or len(crudo) > MAX_GASTOS:
        raise ValueError('«plan» tiene que ser una lista de {nombre, monto}')
    limpio = []
    for g in crudo:
        if not isinstance(g, dict):
            raise ValueError('Cada parte del plan es {nombre, monto}')
        nombre = str(g.get('nombre') or '').strip()[:40]
        if nombre:
            limpio.append({'nombre': nombre, 'monto': _monto(g.get('monto'))})
    return limpio


@bp.route('/public/finance/liquidez', methods=['GET', 'PUT'])
@login_required
@finance_admin_required
def liquidez_del_mes():
    datos = request.get_json(silent=True) or {}
    mes = request.args.get('month') or datos.get('month')
    if not _mes_valido(mes):
        return jsonify({"error": "Parámetro 'month' (YYYY-MM) es requerido"}), 400
    foto = FinanceLiquidity.query.filter_by(month=mes).first()
    if request.method == 'GET':
        return jsonify(foto.to_dict() if foto else None), 200

    cambios = {}
    try:
        if 'accounts' in datos:
            cambios['accounts'] = _cuentas(datos.get('accounts') or {})
        if 'next_income' in datos:
            cambios['next_income'] = [_monto(m) for m in (datos.get('next_income') or [])[:MAX_PARTES]]
        if 'ads_spent' in datos:
            cambios['ads_spent'] = None if datos.get('ads_spent') in (None, '') else _monto(datos['ads_spent'])
        if 'expenses' in datos:
            cambios['expenses'] = _gastos(datos.get('expenses') or [])
        if 'plan' in datos:
            cambios['plan'] = _plan(datos.get('plan') or [])
    except (TypeError, ValueError) as e:
        return jsonify({"error": str(e) or 'Montos inválidos'}), 400
    if not foto:
        foto = FinanceLiquidity(month=mes, accounts={}, next_income=[])
        db.session.add(foto)
    for campo, valor in cambios.items():
        setattr(foto, campo, valor)
    if 'accounts' in cambios or not foto.taken_at:
        foto.taken_at = datetime.utcnow()
    foto.updated_by_id = current_user.id
    db.session.commit()
    return jsonify(foto.to_dict()), 200
