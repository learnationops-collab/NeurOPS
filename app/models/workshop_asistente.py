from datetime import datetime

from app import db
from app.models.person import ConPersona


class WorkshopAsistente(ConPersona, db.Model):
    """Una persona en el Meet de un taller (ADR-W651). Sale de la asistencia de Meet, que Google borra a los 30 días.
    Meet no da mail ni teléfono: solo el nombre y, si entró con su cuenta, un id que no cambia entre clases.

    `person_uuid` lo confirma alguien en «En vivo» (ADR-W652): con cuenta vale también para las otras clases."""
    __tablename__ = 'workshop_asistentes'
    __table_args__ = (db.UniqueConstraint('event_id', 'clave', name='uq_workshop_asistentes_evento_clave'),)

    id = db.Column(db.Integer, primary_key=True)
    event_id = db.Column(db.Integer, db.ForeignKey('workshop_events.id', ondelete='CASCADE'), nullable=False)
    # 'users/123' con cuenta de Google (reconoce a quien vuelve); sin cuenta, el nombre que escribió, en minúsculas.
    clave = db.Column(db.String(190), nullable=False, index=True)
    nombre = db.Column(db.String(160), nullable=False)
    con_cuenta = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    entro_at = db.Column(db.DateTime, nullable=False)
    salio_at = db.Column(db.DateTime, nullable=False)
    minutos = db.Column(db.Integer, nullable=False)
    # [[entró, salió], ...] en UTC, sin superponer: si entró con dos aparatos a la vez, cuenta una vez.
    tramos = db.Column(db.JSON, nullable=False)
    # Las personas que alguien dijo que no son: no se vuelven a sugerir.
    no_es = db.Column(db.JSON(none_as_null=True), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def estaba(self, momento_iso):
        """Si estaba en la sala en ese momento ('2026-12-26T18:03:00Z'). None si no hay momento (pitch sin marcar)."""
        if not momento_iso:
            return None
        return any(desde <= momento_iso < hasta for desde, hasta in self.tramos)
