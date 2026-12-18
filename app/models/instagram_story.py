"""Las stories de Instagram de la cuenta del Inbox con sus métricas (stories de Mario, reunión de Ventas del 17/12).

Instagram solo las lista (y da sus métricas) mientras están publicadas, unas 24 h: el reloj del motor las lee cada
media hora y guarda la última lectura (`stories_service.capturar_si_toca`). La imagen se guarda acá porque el link de
Instagram vence con la story. Lo que no da la API (qué keyword pedía cada story, el objetivo del día) va aparte.
"""
from datetime import datetime

from app import db


class InstagramStory(db.Model):
    __tablename__ = 'instagram_stories'

    id = db.Column(db.Integer, primary_key=True)
    ig_id = db.Column(db.String(40), nullable=False, unique=True)
    publicada_at = db.Column(db.DateTime, nullable=False, index=True)  # UTC
    media_type = db.Column(db.String(20), nullable=True)
    permalink = db.Column(db.String(300), nullable=True)
    # {views, reach, replies, shares, total_interactions, tap_forward, tap_back, tap_exit, swipe_forward}
    metricas = db.Column(db.JSON, nullable=False, default=dict)
    leida_at = db.Column(db.DateTime, nullable=True)  # la última lectura de las métricas (UTC)
    imagen = db.Column(db.LargeBinary, nullable=True)
    imagen_tipo = db.Column(db.String(40), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)


class InstagramStoryDia(db.Model):
    """La ficha de un día de stories (Marketing › Stories, ADR-W608): lo que la API no da. `creativo_id` es la pieza
    orgánica de Learnation Marketing (`MarketingAppDoc` de `creativos`) que se publicó ese día: de ahí salen el nombre,
    el ángulo, el recurso y el texto de cada story. `objetivo`: `lead_magnet` o `conversacion`."""
    __tablename__ = 'instagram_story_dias'

    fecha = db.Column(db.Date, primary_key=True)  # el día de Argentina
    creativo_id = db.Column(db.String(200), nullable=True)
    objetivo = db.Column(db.String(20), nullable=True)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    updated_by = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
