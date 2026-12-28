"""El WhatsApp automático a quien no terminó de agendar: qué pasó con cada intento (ADR-W682).

Revision ID: c5e8a2f4b761
Revises: b9d3f6a1c742
Create Date: 2026-12-28

"""
from alembic import op
import sqlalchemy as sa


revision = 'c5e8a2f4b761'
down_revision = 'b9d3f6a1c742'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('sched_intentos') as batch:
        batch.add_column(sa.Column('wa_estado', sa.String(length=20), nullable=True))
        batch.add_column(sa.Column('wa_detalle', sa.String(length=300), nullable=True))
        batch.add_column(sa.Column('wa_en', sa.DateTime(), nullable=True))


def downgrade():
    with op.batch_alter_table('sched_intentos') as batch:
        batch.drop_column('wa_en')
        batch.drop_column('wa_detalle')
        batch.drop_column('wa_estado')
