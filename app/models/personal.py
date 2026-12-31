"""Finanzas › Personal (31/12/2026): la plata de una persona, no la de la empresa.

Cada persona tiene una sola fila en `personal_finance`, y tenerla ES el acceso: sin fila no hay sección
ni endpoint (ver `puede_ver_personal`). No alcanza con «ver finanzas»: son datos personales.

`saldo_brl` es una foto con su momento (`saldo_at`), igual que los saldos de Profit: un gasto en reales
pagado después de la foto todavía está adentro del saldo, así que se resta; uno pagado antes, no.
"""
from datetime import datetime

from app import db


class PersonalFinance(db.Model):
    __tablename__ = 'personal_finance'
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), primary_key=True)
    saldo_brl = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    saldo_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    # El último dólar que se pudo leer: respaldo para cuando no responde ninguna fuente.
    tasa = db.Column(db.Numeric(10, 4), nullable=True)
    tasa_at = db.Column(db.DateTime, nullable=True)


class PersonalExpense(db.Model):
    __tablename__ = 'personal_expense'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    concepto = db.Column(db.String(80), nullable=False)
    categoria = db.Column(db.String(20), nullable=False, default='otros')
    monto = db.Column(db.Numeric(12, 2), nullable=False)
    moneda = db.Column(db.String(3), nullable=False, default='BRL')  # BRL | USD
    fecha = db.Column(db.Date, nullable=False)
    pagado_at = db.Column(db.DateTime, nullable=True)  # None: por pagar
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id, 'concepto': self.concepto, 'categoria': self.categoria,
            'monto': float(self.monto), 'moneda': self.moneda, 'fecha': self.fecha.isoformat(),
            'pagado_at': self.pagado_at.isoformat() + 'Z' if self.pagado_at else None,
        }
