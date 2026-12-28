"""Contador general de navegación (ADR-W686): cuántas veces se abre cada sección y cada herramienta, por día y rol."""
from app import db


class NavegacionConteo(db.Model):
    """Sin persona, a propósito: dice qué se usa, no quién lo usa."""
    __tablename__ = 'navegacion_conteos'
    dia = db.Column(db.Date, primary_key=True)
    rol = db.Column(db.String(20), primary_key=True)
    # La ruta de la pantalla ('/closer/deck') o 'herramienta'.
    espacio = db.Column(db.String(60), primary_key=True)
    seccion = db.Column(db.String(40), primary_key=True)
    veces = db.Column(db.Integer, nullable=False, default=0, server_default='0')
