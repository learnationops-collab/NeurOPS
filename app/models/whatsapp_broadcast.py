"""Un broadcast de WhatsApp sobre cualquier cosa (ADR-W522): la herramienta «Broadcast de WhatsApp» lo arma paso a paso.

  · `nombre` es la etiqueta de su audiencia: cada número que se suma la lleva, y con ella se filtra en el Inbox
    (WhatsApp › Broadcast) y se vuelve a usar como lista vieja.
  · Al mandar, cada destinatario es una fila de `WaEnvio` con `lote = lote`; el reloj del motor las reparte en los
    días que hagan falta según el tope de 24 h del número.
  · `contesta`: a qué bandeja van las respuestas (setting, al setter con menos chats nuevos; triage).
  · `flujo_id`: si hay, el flujo arranca solo cuando la persona contesta (`broadcast_flujo.py`).
"""
from datetime import datetime

from app import db


class WaBroadcast(db.Model):
    __tablename__ = 'wa_broadcasts'

    SETTING, TRIAGE = 'setting', 'triage'
    CONTESTA = (SETTING, TRIAGE)

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(60), nullable=False, unique=True)
    lote = db.Column(db.String(36), nullable=False, unique=True)
    contesta = db.Column(db.String(10), nullable=False, default=SETTING)
    flujo_id = db.Column(db.Integer, db.ForeignKey('aut_flujos.id', ondelete='SET NULL'), nullable=True)
    plantillas = db.Column(db.JSON, nullable=True)  # [{nombre, idioma}]: con varias, cada número recibe una al azar
    descartes = db.Column(db.JSON, nullable=True)  # {agendados, clientes, alumnos, recientes}
    cargas = db.Column(db.JSON, nullable=True)  # [{origen, sumados, ya_estaban, repetidos, invalidos, en}]
    programado_para = db.Column(db.DateTime, nullable=True)  # UTC; None: sale apenas se manda
    mandado_en = db.Column(db.DateTime, nullable=True)
    creado_por_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    creado_en = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    actualizado_en = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    flujo = db.relationship('AutFlujo', foreign_keys=[flujo_id])
