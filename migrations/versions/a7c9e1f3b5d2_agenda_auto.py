"""Lo automático de Agenda (ADR-W313): aut_embudos.agenda (la configuración) y aut_agenda_envios (qué salió
por cada llamada: Agendó, recordatorios 24 h y 1 h, No vino).

Revision ID: a7c9e1f3b5d2
Revises: f2b4d6e8a0c3
Create Date: 2026-12-01

Idempotente.
"""
import sqlalchemy as sa
from alembic import op

revision = 'a7c9e1f3b5d2'
down_revision = 'f2b4d6e8a0c3'
branch_labels = None
depends_on = None


def _insp():
    return sa.inspect(op.get_bind())


def upgrade():
    if 'agenda' not in {c['name'] for c in _insp().get_columns('aut_embudos')}:
        op.add_column('aut_embudos', sa.Column('agenda', sa.JSON(), nullable=True))
    if 'aut_agenda_envios' not in _insp().get_table_names():
        op.create_table(
            'aut_agenda_envios',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('appointment_id', sa.Integer(), sa.ForeignKey('appointments.id', ondelete='CASCADE'), nullable=False),
            sa.Column('contacto_id', sa.Integer(), sa.ForeignKey('ig_contactos.id', ondelete='SET NULL'), nullable=True),
            sa.Column('tipo', sa.String(20), nullable=False),
            sa.Column('canal', sa.String(20), nullable=True),
            sa.Column('estado', sa.String(20), nullable=False),
            sa.Column('detalle', sa.String(300), nullable=True),
            sa.Column('en', sa.DateTime(), nullable=False),
            sa.UniqueConstraint('appointment_id', 'tipo', name='uq_aut_agenda_envios'),
        )
        op.create_index('ix_aut_agenda_envios_appointment_id', 'aut_agenda_envios', ['appointment_id'])
        op.create_index('ix_aut_agenda_envios_en', 'aut_agenda_envios', ['en'])


def downgrade():
    if 'aut_agenda_envios' in _insp().get_table_names():
        op.drop_table('aut_agenda_envios')
    if 'agenda' in {c['name'] for c in _insp().get_columns('aut_embudos')}:
        op.drop_column('aut_embudos', 'agenda')
