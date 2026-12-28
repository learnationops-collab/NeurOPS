"""Tablas de Agendas 2.0 (prefijo sched_): la configuracion de Thalamus.

Los documentos de Thalamus (funnels, formularios, personas, prioridades, eventos, roles, gracias) se guardan
como JSON normalizado, el mismo esquema que el frontend (nucleo/normalizar.py). Las agendas NO viven
aca: se escriben en la operacion (Appointment + su espejo FinancialAgenda), ver operacion.py.
"""

from datetime import datetime, timezone

from sqlalchemy.orm import declared_attr

from app import db


def _ahora():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class _Documento:
    """Columnas comunes de un documento de Thalamus."""

    id = db.Column(db.String(40), primary_key=True)
    datos = db.Column(db.JSON, nullable=False, default=dict)
    orden = db.Column(db.Float, nullable=False, default=0)
    creado_en = db.Column(db.DateTime, nullable=False, default=_ahora)
    actualizado_en = db.Column(db.DateTime, nullable=False, default=_ahora, onupdate=_ahora)

    @declared_attr
    def actualizado_por_id(cls):  # noqa: N805  (declared_attr recibe la clase)
        return db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)

    def doc(self):
        return {**(self.datos or {}), 'id': self.id}


class SchedFunnel(_Documento, db.Model):
    __tablename__ = 'sched_funnels'


class SchedFormulario(_Documento, db.Model):
    __tablename__ = 'sched_formularios'


class SchedGrupo(_Documento, db.Model):
    """Una prioridad de closers (en el frontend, coleccion `grupos`)."""

    __tablename__ = 'sched_grupos'


class SchedEvento(_Documento, db.Model):
    __tablename__ = 'sched_eventos'


class SchedRol(_Documento, db.Model):
    __tablename__ = 'sched_roles'


class SchedGracias(_Documento, db.Model):
    """Una página de gracias (videos después de agendar). Los archivos de video viven en el volumen:
    ver videos.py."""

    __tablename__ = 'sched_gracias'


class SchedPersona(_Documento, db.Model):
    """Una persona del equipo de Thalamus. `user_id` la une a su cuenta de la app cuando el email
    coincide: es lo que va a usar el paso 3 para saber a que closer real va una reserva."""

    __tablename__ = 'sched_personas'
    email = db.Column(db.String(120), nullable=True, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)


MODELOS = {
    'funnels': SchedFunnel,
    'formularios': SchedFormulario,
    'personas': SchedPersona,
    'grupos': SchedGrupo,
    'eventos': SchedEvento,
    'roles': SchedRol,
    'gracias': SchedGracias,
}


class SchedConfig(db.Model):
    """Configuracion global por clave: `integraciones` y `version` (contador de cambios)."""

    __tablename__ = 'sched_config'
    clave = db.Column(db.String(40), primary_key=True)
    datos = db.Column(db.JSON, nullable=False, default=dict)
    actualizado_en = db.Column(db.DateTime, nullable=False, default=_ahora, onupdate=_ahora)


class SchedPerfil(db.Model):
    """Perfil de Thalamus de cada usuario de la app (nombre, foto, a que persona de Team es)."""

    __tablename__ = 'sched_perfiles'
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), primary_key=True)
    datos = db.Column(db.JSON, nullable=False, default=dict)
    actualizado_en = db.Column(db.DateTime, nullable=False, default=_ahora, onupdate=_ahora)


class SchedIntento(db.Model):
    """Un lead que dejó sus datos en un link y todavía no agendó: es lo que mide Stats para ver dónde
    se caen (los cuellos de botella). Se crea al completar el contacto y se actualiza en cada paso con
    sus respuestas. Uno por lead y evento (por email). Si agenda, se borra: desde ahí es la Appointment.
    `paso`: hasta dónde llegó (1 contacto, 2+j respondió la pregunta j, n+2 llegó al calendario).
    `estado`: 'incompleta' o 'descalificada'."""

    __tablename__ = 'sched_intentos'
    id = db.Column(db.Integer, primary_key=True)
    evento_id = db.Column(db.String(40), nullable=False, index=True)
    funnel_id = db.Column(db.String(40), nullable=True)
    email = db.Column(db.String(120), nullable=False, index=True)
    estado = db.Column(db.String(20), nullable=False, default='incompleta')
    paso = db.Column(db.Integer, nullable=False, default=1)
    resp = db.Column(db.JSON, nullable=False, default=dict)
    origen = db.Column(db.String(60), nullable=True)
    setter_user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    creado_en = db.Column(db.DateTime, nullable=False, default=_ahora, index=True)
    actualizado_en = db.Column(db.DateTime, nullable=False, default=_ahora, onupdate=_ahora)
    # País del teléfono que eligió (para el WhatsApp del aviso) y cuándo se avisó a Discord que no terminó (abandonos.py).
    pais = db.Column(db.String(4), nullable=True)
    avisado_en = db.Column(db.DateTime, nullable=True)
    # Lo que hizo el triage con este abandono (lista «Abandonos» de su espacio): 'contactado' | 'no_contesta'.
    contacto_estado = db.Column(db.String(20), nullable=True)
    contacto_por_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    contacto_en = db.Column(db.DateTime, nullable=True)
    # El WhatsApp automático (`abandono_auto.py`, ADR-W682): 'enviado' | 'saltado' | 'error', por qué y cuándo.
    wa_estado = db.Column(db.String(20), nullable=True)
    wa_detalle = db.Column(db.String(300), nullable=True)
    wa_en = db.Column(db.DateTime, nullable=True)
