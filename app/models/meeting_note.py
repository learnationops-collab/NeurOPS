"""Las notas de Gemini de una reunión de Meet, leídas del Drive de team@ (app/services/notas_meet/).

Una fila por Doc «… - Notas de Gemini» (si el mismo Doc está en dos cuentas conectadas, queda una sola,
de la primera que lo leyó). Se vincula a la agenda por el evento de Calendar que el Doc trae
en su link (o, si no, por el invitado y la hora) y, por la agenda o por el email del invitado, a la persona.
Las reuniones internas (fulfillment, grupales) quedan sin agenda ni persona. La categoría la pone
app/services/notas_meet/categorias.py.
"""
from datetime import datetime

from app import db
from app.models.person import ConPersona


class MeetingNote(ConPersona, db.Model):
    __tablename__ = 'meeting_notes'
    id = db.Column(db.Integer, primary_key=True)
    drive_file_id = db.Column(db.String(100), unique=True, nullable=False)
    title = db.Column(db.String(500), nullable=False)
    # Lo que va antes de «:» en el título del evento: 'Sesión diagnóstica', 'Onboarding Session'…
    kind = db.Column(db.String(100), nullable=True, index=True)
    # Cuándo empezó la reunión (UTC naive), según el título del Doc.
    meeting_at = db.Column(db.DateTime, nullable=True, index=True)
    calendar_event_id = db.Column(db.String(255), nullable=True, index=True)
    calendar_ref = db.Column(db.String(255), nullable=True)
    guests = db.Column(db.JSON, nullable=True)  # emails de los invitados
    recording_url = db.Column(db.String(500), nullable=True)
    summary = db.Column(db.Text, nullable=True)
    content = db.Column(db.Text, nullable=True)  # el Doc entero en markdown
    # La transcripción literal (la pestaña del Doc), si la reunión salió con transcripción (ADR-W478).
    transcript = db.Column(db.Text, nullable=True)
    appointment_id = db.Column(db.Integer, db.ForeignKey('appointments.id', ondelete='SET NULL'),
                               nullable=True, index=True)
    # Cómo se vinculó la agenda: 'evento' o 'invitado'.
    link_method = db.Column(db.String(10), nullable=True)
    drive_modified_at = db.Column(db.DateTime, nullable=True)
    # La cuenta conectada de cuyo Drive salió.
    account_email = db.Column(db.String(255), nullable=True, index=True)
    # La reunión recurrente («Educational Team», «Scale Session»): su categoría se elige una vez para todas.
    series = db.Column(db.String(200), nullable=True, index=True)
    # sales | student | team | interview | other (categorias.CATEGORIAS).
    category = db.Column(db.String(20), nullable=True, index=True)
    category_manual = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    # Lo que leyó Learnito (app/services/reuniones_learnito/, ADR-W518): resumen, decisiones, trabas, tareas (con su
    # captura de Leadership), preguntas con su estado, avisos y dónde se avisó en el chat. Un Loom es una fila más
    # (`drive_file_id = loom:<id>`, `kind = 'Loom'`).
    analysis = db.Column(db.JSON, nullable=True)
    analyzed_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    appointment = db.relationship('Appointment', foreign_keys=[appointment_id])

    @property
    def loom_id(self):
        return self.drive_file_id[5:] if (self.drive_file_id or '').startswith('loom:') else None

    @property
    def doc_url(self):
        if self.loom_id:
            return f'https://www.loom.com/share/{self.loom_id}'
        return f'https://docs.google.com/document/d/{self.drive_file_id}/edit'

    @property
    def transcript_url(self):
        from app.services.notas_meet.parseo import enlace_transcripcion

        return enlace_transcripcion(self.content)

    @classmethod
    def de_drive(cls):
        """Filtro de las notas que vienen del Drive (no los Looms que se analizaron desde el chat)."""
        return ~cls.drive_file_id.like('loom:%')

    def to_dict(self, con_contenido=False):
        datos = {
            'id': self.id,
            'title': self.title,
            'kind': self.kind,
            'series': self.series,
            'category': self.category,
            'category_manual': bool(self.category_manual),
            'account_email': self.account_email,
            'meeting_at': self.meeting_at.isoformat() + 'Z' if self.meeting_at else None,
            'guests': self.guests or [],
            'recording_url': self.recording_url,
            'doc_url': self.doc_url,
            'has_transcript': bool(self.transcript),
            'transcript_url': self.transcript_url,
            'summary': self.summary,
            'calendar_event_id': self.calendar_event_id,
            'appointment_id': self.appointment_id,
            'person_uuid': self.person_uuid,
        }
        if con_contenido:
            datos['content'] = self.content
            datos['transcript'] = self.transcript
        return datos
