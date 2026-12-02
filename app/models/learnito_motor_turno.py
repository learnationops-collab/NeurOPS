"""Cada pregunta a Learnito en Work y quién la resolvió (Learnito 1.1, ADR-W306): el motor de Work sin IA, las
capacidades más cercanas o el cerebro de la Academia. Sirve para medir cuánto se resuelve sin modelo y para pasarle
al cerebro lo último que mostró el motor cuando la conversación sube a la IA."""
from datetime import datetime
from app import db

RESULTADOS = ('motor', 'cercanas', 'rol', 'cerebro')


class LearnitoMotorTurno(db.Model):
    __tablename__ = 'learnito_motor_turnos'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    pregunta = db.Column(db.String(500), nullable=False)
    capacidad = db.Column(db.String(40), nullable=True)
    puntaje = db.Column(db.Integer, nullable=True)
    # motor | cercanas | rol (la capacidad es de otro rol) | cerebro
    resultado = db.Column(db.String(12), nullable=False)
    # Lo que respondió el motor: viaja como contexto si la siguiente pregunta sube al cerebro.
    texto = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False, index=True)
