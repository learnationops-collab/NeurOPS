from app import db


class WorkshopMensajeGrupo(db.Model):
    """Un mensaje que Dari pega a mano en el grupo de WhatsApp de un taller (ADR-W460).

    WhatsApp no deja mandar a grupos desde la API: Work arma el calendario y Dari copia y abre el grupo.
    `dias` es relativo al día del taller (-4 = el martes de un taller de sábado) y `hora` es de Argentina.
    `grupo`: 'nuevos', 'antiguos' o 'ambos'. Con `event_id` vacío es el estándar: un taller sin mensajes
    arranca con su copia.
    """
    __tablename__ = 'workshop_mensajes_grupo'
    GRUPOS = ('nuevos', 'antiguos', 'ambos')

    id = db.Column(db.Integer, primary_key=True)
    event_id = db.Column(db.Integer, db.ForeignKey('workshop_events.id', ondelete='CASCADE'), nullable=True, index=True)
    orden = db.Column(db.Integer, nullable=False, default=0)
    dias = db.Column(db.Integer, nullable=False, default=0)
    hora = db.Column(db.String(5), nullable=False, default='09:00')
    grupo = db.Column(db.String(10), nullable=False, default='ambos')
    titulo = db.Column(db.String(80), nullable=False)
    texto = db.Column(db.Text, nullable=True)
    enviado_at = db.Column(db.DateTime, nullable=True)
    enviado_por_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    # «Está bien»: alguien miró el aviso (la hora no coincide…) y lo dio por bueno. Cambiar el mensaje lo borra (ADR-W688).
    revisado = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())

    def to_dict(self):
        return {
            'id': self.id, 'orden': self.orden, 'dias': self.dias, 'hora': self.hora, 'grupo': self.grupo,
            'titulo': self.titulo, 'texto': self.texto or '',
            'revisado': bool(self.revisado),
            'enviado_at': (self.enviado_at.isoformat() + 'Z') if self.enviado_at else None,
        }
