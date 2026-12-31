"""Finanzas › Personal (31/12/2026): saldo en reales, cotización y gastos de quien la tiene habilitada.

Todo es de `current_user`: no hay forma de pedir lo de otra persona, ni simulándola.
"""
from datetime import date, datetime
from functools import wraps

from flask import jsonify, request
from flask_login import current_user, login_required

from app import db
from app.models import PersonalExpense, PersonalFinance, get_impersonation_state
from app.services.tasa_brl_service import tasa_brl

from . import bp
from .finance import puede_ver_finanzas

CATEGORIAS = ('casa', 'comida', 'anterior', 'salud', 'transporte', 'otros')
MONEDAS = ('BRL', 'USD')
MONTO_MAXIMO = 10_000_000


def puede_ver_personal(usuario):
    """Solo la propia persona, con su fila creada. Simulando no: quien simula es otro."""
    return (puede_ver_finanzas(usuario) and not get_impersonation_state()[0]
            and db.session.get(PersonalFinance, usuario.id) is not None)


def personal_required(f):
    @wraps(f)
    def decorada(*args, **kwargs):
        if not puede_ver_personal(current_user):
            return jsonify({'error': 'No tenés acceso a esta sección'}), 403
        return f(*args, **kwargs)
    return decorada


def _monto(valor, minimo=0.0):
    monto = round(float(valor), 2)
    if not minimo <= monto <= MONTO_MAXIMO:   # también descarta nan
        raise ValueError('Revisá el monto')
    return monto


def _monto_de_gasto(valor):
    """Negativo es un descuento o un reintegro; cero no es un gasto."""
    monto = _monto(valor, -MONTO_MAXIMO)
    if not monto:
        raise ValueError('Revisá el monto')
    return monto


def _campos(datos, gasto):
    """Pone en `gasto` lo que vino, validado."""
    if 'concepto' in datos:
        gasto.concepto = str(datos['concepto'] or '').strip()[:80]
        if not gasto.concepto:
            raise ValueError('Falta en qué es el gasto')
    if 'monto' in datos:
        gasto.monto = _monto_de_gasto(datos['monto'])
    if 'moneda' in datos:
        if datos['moneda'] not in MONEDAS:
            raise ValueError('La moneda es BRL o USD')
        gasto.moneda = datos['moneda']
    if 'categoria' in datos:
        if datos['categoria'] not in CATEGORIAS:
            raise ValueError('Esa categoría no existe')
        gasto.categoria = datos['categoria']
    if 'fecha' in datos:
        gasto.fecha = date.fromisoformat(str(datos['fecha']))
    if 'pagado' in datos:
        gasto.pagado_at = (gasto.pagado_at or datetime.utcnow()) if datos['pagado'] else None


def _guardar(datos, gasto):
    try:
        _campos(datos, gasto)
    except (TypeError, ValueError) as e:
        db.session.rollback()
        texto = str(e)
        propio = texto and not texto.startswith(('could not', 'Invalid', 'float', 'month', 'day'))
        return jsonify({'error': texto if propio else 'Revisá los datos del gasto'}), 400
    db.session.commit()
    return jsonify(gasto.to_dict()), 200


@bp.route('/public/finance/personal', methods=['GET', 'PUT'])
@login_required
@personal_required
def personal():
    mia = db.session.get(PersonalFinance, current_user.id)
    if request.method == 'PUT':
        try:
            mia.saldo_brl = _monto((request.get_json(silent=True) or {}).get('saldo_brl'))
        except (TypeError, ValueError):
            return jsonify({'error': 'Revisá el saldo'}), 400
        mia.saldo_at = datetime.utcnow()
        db.session.commit()
    tasa = tasa_brl()
    if tasa and (mia.tasa is None or float(mia.tasa) != tasa):
        mia.tasa, mia.tasa_at = tasa, datetime.utcnow()
        db.session.commit()
    gastos = (PersonalExpense.query.filter_by(user_id=current_user.id)
              .order_by(PersonalExpense.fecha.desc(), PersonalExpense.id.desc()).all())
    return jsonify({
        'saldo_brl': float(mia.saldo_brl or 0),
        'saldo_at': mia.saldo_at.isoformat() + 'Z',
        'tasa': float(mia.tasa) if mia.tasa else None,
        'tasa_at': mia.tasa_at.isoformat() + 'Z' if mia.tasa_at else None,
        'tasa_vieja': tasa is None,
        'gastos': [g.to_dict() for g in gastos],
    }), 200


@bp.route('/public/finance/personal/gastos', methods=['POST'])
@login_required
@personal_required
def crear_gasto_personal():
    datos = request.get_json(silent=True) or {}
    gasto = PersonalExpense(user_id=current_user.id)
    base = {'concepto': None, 'monto': None, 'moneda': 'BRL', 'categoria': 'otros', 'fecha': date.today().isoformat()}
    db.session.add(gasto)
    with db.session.no_autoflush:
        return _guardar({**base, **datos}, gasto)


@bp.route('/public/finance/personal/gastos/<int:gasto_id>', methods=['PUT', 'DELETE'])
@login_required
@personal_required
def cambiar_gasto_personal(gasto_id):
    gasto = PersonalExpense.query.filter_by(id=gasto_id, user_id=current_user.id).first()
    if not gasto:
        return jsonify({'error': 'Ese gasto ya no está'}), 404
    if request.method == 'DELETE':
        db.session.delete(gasto)
        db.session.commit()
        return jsonify({'ok': True}), 200
    return _guardar(request.get_json(silent=True) or {}, gasto)
