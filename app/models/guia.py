"""Guías narradas (ADR-W457, reemplazan al Playbook): pasos escritos que se reproducen sobre la pantalla real
con la voz del navegador. Un paso es {sec, titulo, voz, ruta, abrir, objetivo, espera?} (ver docs/MODELO/GUIAS.md).
Con `practica`, además, se hace con leads de ejemplo y se evalúa (ADR-W658)."""
from datetime import datetime

from app import db

CRITICA, NORMAL = 'critica', 'normal'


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
    # critica: 3 días y al vencer se abre sola. normal: 7 días y solo avisa (ADR-W658).
    importancia = db.Column(db.String(10), nullable=False, default=NORMAL)
    # El escenario de práctica del frontend; vacío = guía narrada.
    practica = db.Column(db.String(60), nullable=True)
    # Qué medir en su trabajo después de aprobarla (`guias_impacto.MEDIDAS`).
    impacto = db.Column(db.String(60), nullable=True)
    actualizado_por = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    actualizado_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def misiones(self):
        """Las secciones de los pasos, en orden: en una guía con práctica, cada una es una misión."""
        return list(dict.fromkeys(p.get('sec') for p in self.pasos or [] if p.get('sec')))

    def a_dict(self):
        return {'id': self.id, 'slug': self.slug, 'titulo': self.titulo, 'descripcion': self.descripcion or '',
                'roles': self.roles or [], 'pasos': self.pasos or [],
                'version': self.version, 'activa': self.activa, 'orden': self.orden,
                'importancia': self.importancia, 'practica': self.practica, 'impacto': self.impacto,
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
    # Solo con práctica (ADR-W658): las misiones hechas con ayuda, las evaluaciones rendidas y si pidió una pista.
    misiones = db.Column(db.JSON, nullable=True)
    intentos = db.Column(db.Integer, nullable=False, default=0)
    con_ayuda = db.Column(db.Boolean, nullable=False, default=False)
    aprobada_at = db.Column(db.DateTime, nullable=True)
    # «Seguir después»: hasta cuándo no se le abre sola.
    pospuesta_hasta = db.Column(db.DateTime, nullable=True)
    actualizado_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def reiniciar(self, version):
        self.version, self.pasos_vistos, self.terminada_at = version, 0, None
        self.misiones, self.intentos, self.con_ayuda = [], 0, False
        self.aprobada_at = self.pospuesta_hasta = None


class GuiaEvento(db.Model):
    """El uso de una guía: cuándo la abrió, cuánto tardó en cada misión, dónde pidió ayuda y qué falló (ADR-W658)."""
    __tablename__ = 'guias_eventos'
    __table_args__ = (db.Index('ix_guias_eventos_guia_user', 'guia_id', 'user_id'),)
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    guia_id = db.Column(db.Integer, db.ForeignKey('guias.id', ondelete='CASCADE'), nullable=False)
    version = db.Column(db.Integer, nullable=False)
    tipo = db.Column(db.String(20), nullable=False)
    mision = db.Column(db.String(160), nullable=True)
    paso = db.Column(db.Integer, nullable=True)
    segundos = db.Column(db.Integer, nullable=True)
    detalle = db.Column(db.JSON, nullable=True)
    en = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
