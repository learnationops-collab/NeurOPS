"""Guías narradas (ADR-W457, reemplazan al Playbook): pasos escritos que se reproducen sobre la pantalla real
con la voz del navegador. Un paso es {sec, titulo, voz, ruta, abrir, objetivo} (ver docs/MODELO/GUIAS.md)."""
from datetime import datetime

from app import db


class Guia(db.Model):
    __tablename__ = 'guias'
    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(80), unique=True, nullable=False)
    titulo = db.Column(db.String(160), nullable=False)
    descripcion = db.Column(db.String(500), nullable=True)
    # Sin uso desde ADR-W641 (era un emoji); la columna queda por los datos viejos.
    icono = db.Column(db.String(16), nullable=True)
    # Roles que la ven; vacío = todos.
    roles = db.Column(db.JSON, nullable=False, default=list)
    pasos = db.Column(db.JSON, nullable=False, default=list)
    # Sube con cada cambio de pasos: una guía cambiada vuelve a quedar pendiente para quien ya la vio.
    version = db.Column(db.Integer, nullable=False, default=1)
    # Desde cuándo rige esa versión: corre el plazo de 3 días para verla (ADR-W569).
    version_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    activa = db.Column(db.Boolean, nullable=False, default=True)
    orden = db.Column(db.Integer, nullable=False, default=0)
    actualizado_por = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    actualizado_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def a_dict(self):
        return {'id': self.id, 'slug': self.slug, 'titulo': self.titulo, 'descripcion': self.descripcion or '',
                'roles': self.roles or [], 'pasos': self.pasos or [],
                'version': self.version, 'activa': self.activa, 'orden': self.orden,
                'actualizado_at': self.actualizado_at.isoformat() + 'Z' if self.actualizado_at else None}


class GuiaAsignacion(db.Model):
    """Una guía asignada (o quitada) a una persona: manda sobre los roles de la guía (ADR-W641)."""
    __tablename__ = 'guias_asignaciones'
    __table_args__ = (db.UniqueConstraint('user_id', 'guia_id', name='uq_guias_asignaciones_user_guia'),)
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    guia_id = db.Column(db.Integer, db.ForeignKey('guias.id', ondelete='CASCADE'), nullable=False, index=True)
    asignada = db.Column(db.Boolean, nullable=False, default=True)
    # Desde cuándo: corre su propio plazo de 3 días.
    asignada_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    asignada_por = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)


class GuiaProgreso(db.Model):
    """Hasta qué paso llegó cada persona en cada guía, y en qué versión."""
    __tablename__ = 'guias_progreso'
    __table_args__ = (db.UniqueConstraint('user_id', 'guia_id', name='uq_guias_progreso_user_guia'),)
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    guia_id = db.Column(db.Integer, db.ForeignKey('guias.id', ondelete='CASCADE'), nullable=False, index=True)
    version = db.Column(db.Integer, nullable=False, default=1)
    pasos_vistos = db.Column(db.Integer, nullable=False, default=0)
    terminada_at = db.Column(db.DateTime, nullable=True)
    actualizado_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
