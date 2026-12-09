"""Workshop de Dari: grupo de antiguos, horas del vivo y mensajes al grupo (ADR-W460)

Revision ID: e2c6a9f4b1d8
Revises: c3a9e5f1d7b2
Create Date: 2026-12-09
"""
from alembic import op
import sqlalchemy as sa


revision = 'e2c6a9f4b1d8'
down_revision = 'c3a9e5f1d7b2'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('workshop_events') as batch:
        batch.add_column(sa.Column('whatsapp_url_antiguos', sa.String(length=300), nullable=True))
        batch.add_column(sa.Column('vivo_horas', sa.JSON(), nullable=True))
    op.create_table(
        'workshop_mensajes_grupo',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('event_id', sa.Integer(), sa.ForeignKey('workshop_events.id', ondelete='CASCADE'), nullable=True),
        sa.Column('orden', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('dias', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('hora', sa.String(length=5), nullable=False, server_default='09:00'),
        sa.Column('grupo', sa.String(length=10), nullable=False, server_default='ambos'),
        sa.Column('titulo', sa.String(length=80), nullable=False),
        sa.Column('texto', sa.Text(), nullable=True),
        sa.Column('enviado_at', sa.DateTime(), nullable=True),
        sa.Column('enviado_por_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
    )
    op.create_index('ix_workshop_mensajes_grupo_event_id', 'workshop_mensajes_grupo', ['event_id'])


def downgrade():
    op.drop_index('ix_workshop_mensajes_grupo_event_id', table_name='workshop_mensajes_grupo')
    op.drop_table('workshop_mensajes_grupo')
    with op.batch_alter_table('workshop_events') as batch:
        batch.drop_column('vivo_horas')
        batch.drop_column('whatsapp_url_antiguos')
