"""workshop_asistentes: quién estuvo en el Meet de cada taller y cuándo (ADR-W651)

Revision ID: b7e3f1a9d264
Revises: a4c7e2d91b58
Create Date: 2026-12-26
"""
from alembic import op
import sqlalchemy as sa

revision = 'b7e3f1a9d264'
down_revision = 'a4c7e2d91b58'
branch_labels = None
depends_on = None


def upgrade():
    if sa.inspect(op.get_bind()).has_table('workshop_asistentes'):
        return
    op.create_table(
        'workshop_asistentes',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('event_id', sa.Integer(), sa.ForeignKey('workshop_events.id', ondelete='CASCADE'), nullable=False),
        sa.Column('clave', sa.String(190), nullable=False),
        sa.Column('nombre', sa.String(160), nullable=False),
        sa.Column('con_cuenta', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('entro_at', sa.DateTime(), nullable=False),
        sa.Column('salio_at', sa.DateTime(), nullable=False),
        sa.Column('minutos', sa.Integer(), nullable=False),
        sa.Column('tramos', sa.JSON(), nullable=False),
        sa.Column('person_uuid', sa.String(36), sa.ForeignKey('people.uuid', ondelete='SET NULL'), nullable=True),
        sa.Column('no_es', sa.JSON(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('event_id', 'clave', name='uq_workshop_asistentes_evento_clave'),
    )
    op.create_index('ix_workshop_asistentes_clave', 'workshop_asistentes', ['clave'])
    op.create_index('ix_workshop_asistentes_person_uuid', 'workshop_asistentes', ['person_uuid'])


def downgrade():
    op.drop_table('workshop_asistentes')
