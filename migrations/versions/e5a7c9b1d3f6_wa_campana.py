"""La campaña del taller: configuración y tandas diarias (ADR-W539)

Revision ID: e5a7c9b1d3f6
Revises: d4f6b8c0e2a5
Create Date: 2026-12-11
"""
from alembic import op
import sqlalchemy as sa


revision = 'e5a7c9b1d3f6'
down_revision = 'd4f6b8c0e2a5'
branch_labels = None
depends_on = None


def upgrade():
    tablas = sa.inspect(op.get_bind()).get_table_names()
    if 'wa_campana' not in tablas:
        op.create_table(
            'wa_campana',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('activa', sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column('talleres_auto', sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column('etiqueta', sa.String(60), nullable=False),
            sa.Column('plantilla', sa.String(120), nullable=False),
            sa.Column('idioma', sa.String(10), nullable=False),
            sa.Column('parametros', sa.JSON(), nullable=True),
            sa.Column('por_dia', sa.Integer(), nullable=False),
            sa.Column('hora', sa.String(5), nullable=False),
            sa.Column('dias', sa.JSON(), nullable=True),
            sa.Column('sin_taller', sa.JSON(), nullable=True),
            sa.Column('actualizado_en', sa.DateTime(), nullable=False),
        )
    if 'wa_campana_tandas' not in tablas:
        op.create_table(
            'wa_campana_tandas',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('event_id', sa.Integer(), sa.ForeignKey('workshop_events.id', ondelete='CASCADE'), nullable=False),
            sa.Column('dia', sa.Date(), nullable=False),
            sa.Column('lote', sa.String(36), nullable=False, unique=True),
            sa.Column('cantidad', sa.Integer(), nullable=False),
            sa.Column('creado_en', sa.DateTime(), nullable=False),
            sa.UniqueConstraint('event_id', 'dia', name='uq_wa_campana_tanda_dia'),
        )
        op.create_index('ix_wa_campana_tandas_event_id', 'wa_campana_tandas', ['event_id'])


def downgrade():
    op.drop_index('ix_wa_campana_tandas_event_id', table_name='wa_campana_tandas')
    op.drop_table('wa_campana_tandas')
    op.drop_table('wa_campana')
