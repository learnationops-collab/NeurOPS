"""El escenario guardado del Planificador (ADR-W550): uno por pestaña, compartido por la dirección."""
from datetime import datetime

from app import db


class PlanificadorGuardado(db.Model):
    """`clave`: 'proyeccion' o 'simulacion'. `valor`: lo que se marcó (base, palancas, meta), tal cual
    lo manda el navegador. Lo último que se guarda pisa lo anterior."""
    __tablename__ = 'planificador_guardado'
    clave = db.Column(db.String(32), primary_key=True)
    valor = db.Column(db.JSON, nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = db.relationship('User')

    def to_dict(self):
        return {
            'valor': self.valor,
            'por': self.user.username if self.user else None,
            'cuando': self.updated_at.isoformat() + 'Z' if self.updated_at else None,
        }
