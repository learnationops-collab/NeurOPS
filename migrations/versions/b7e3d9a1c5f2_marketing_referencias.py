"""Marketing › Rendimiento: las referencias contra las que se juzga cada cifra (ADR-W444, W449)

Revision ID: b7e3d9a1c5f2
Revises: f4b8d2a6c0e1
Create Date: 2026-12-09
"""
from alembic import op
import sqlalchemy as sa


revision = 'b7e3d9a1c5f2'
down_revision = 'f4b8d2a6c0e1'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'marketing_referencias',
        sa.Column('clave', sa.String(length=20), primary_key=True),
        sa.Column('modo', sa.String(length=10), nullable=True),
        sa.Column('valor', sa.Float(), nullable=True),
        sa.Column('actualizado_por', sa.String(length=255), nullable=True),
        sa.Column('actualizado_at', sa.DateTime(), nullable=True),
    )


def downgrade():
    op.drop_table('marketing_referencias')
