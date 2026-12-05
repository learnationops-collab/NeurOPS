"""Payroll › congelar a alguien del equipo (04/12/2026, Mario).

POST /public/finance/team-members/<id>/congelar {month, congelar}: congelar deja al integrante
inactivo y lo saca de la nómina desde ese mes. Sus filas de ese mes y los siguientes se borran solo
si están vacías (sin pago, sin movimientos, sin salida de plata): lo que ya se le pagó o está en
camino queda, y con eso él sigue en ese mes. Los meses anteriores no cambian. `congelar: false` lo
vuelve a activar con su sueldo de siempre.

`puede_eliminarse` es el guardia del DELETE: un integrante con nómina guardada no se borra (el borrado
en cascada se llevaba los pagos de meses cerrados), y uno de los variables se vuelve a crear solo al
abrir la nómina: a esos se los congela.
"""
from flask import jsonify, request
from flask_login import login_required

from app import db
from app.models.financial import MonthlyPayroll, TeamMember

from . import bp
from .finance import MIEMBROS_VARIABLES, finance_admin_required

ESTADOS_VACIOS = (None, '', 'pendiente')


def _mes_valido(mes):
    return isinstance(mes, str) and len(mes) == 7 and mes[4] == '-' and mes.replace('-', '').isdigit()


def _fila_vacia(fila):
    return (not fila.is_paid and fila.status in ESTADOS_VACIOS and not fila.movements and not fila.sent_at)


def _es_variable_sembrado(member):
    nombre = (member.name or '').lower().replace(' ', '')
    return any(d['name'].lower().replace(' ', '') in nombre for d in MIEMBROS_VARIABLES)


def puede_eliminarse(member):
    """None si se puede borrar; si no, el motivo."""
    if MonthlyPayroll.query.filter_by(member_id=member.id).first():
        return f"{member.name} tiene pagos guardados: congelalo para no perder el historial"
    if _es_variable_sembrado(member):
        return f"{member.name} se vuelve a crear solo cada mes: congelalo"
    return None


@bp.route('/public/finance/team-members/<int:id>/congelar', methods=['POST'])
@login_required
@finance_admin_required
def congelar_integrante(id):
    member = TeamMember.query.get_or_404(id)
    data = request.get_json(silent=True) or {}
    mes = data.get('month')
    if not _mes_valido(mes):
        return jsonify({"error": "Parámetro 'month' (YYYY-MM) es requerido"}), 400
    congelar = bool(data.get('congelar', True))

    member.is_active = not congelar
    quedan = 0
    if congelar:
        for fila in MonthlyPayroll.query.filter(MonthlyPayroll.member_id == member.id, MonthlyPayroll.month >= mes).all():
            if _fila_vacia(fila):
                db.session.delete(fila)
            elif fila.month == mes:
                quedan += 1
    db.session.commit()
    return jsonify({**member.to_dict(), "sigue_en_el_mes": quedan > 0}), 200
