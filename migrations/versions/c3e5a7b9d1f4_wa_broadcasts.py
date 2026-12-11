"""El broadcast de WhatsApp sobre cualquier cosa: audiencia, quién contesta y flujo (ADR-W522)

Revision ID: c3e5a7b9d1f4
Revises: b5d1e7a3c9f2
Create Date: 2026-12-11
"""
from alembic import op
import sqlalchemy as sa


revision = 'c3e5a7b9d1f4'
down_revision = 'b5d1e7a3c9f2'
branch_labels = None
depends_on = None


def upgrade():
    if 'wa_broadcasts' in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        'wa_broadcasts',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('nombre', sa.String(60), nullable=False, unique=True),
        sa.Column('lote', sa.String(36), nullable=False, unique=True),
        sa.Column('contesta', sa.String(10), nullable=False, server_default='setting'),
        sa.Column('flujo_id', sa.Integer(), sa.ForeignKey('aut_flujos.id', ondelete='SET NULL'), nullable=True),
        sa.Column('plantillas', sa.JSON(), nullable=True),
        sa.Column('descartes', sa.JSON(), nullable=True),
        sa.Column('cargas', sa.JSON(), nullable=True),
        sa.Column('programado_para', sa.DateTime(), nullable=True),
        sa.Column('mandado_en', sa.DateTime(), nullable=True),
        sa.Column('creado_por_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('creado_en', sa.DateTime(), nullable=False),
        sa.Column('actualizado_en', sa.DateTime(), nullable=False),
    )


def downgrade():
    op.drop_table('wa_broadcasts')
