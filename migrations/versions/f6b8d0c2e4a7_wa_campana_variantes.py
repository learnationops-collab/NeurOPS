"""La campaña del taller rota entre variantes de la plantilla (ADR-W543)

Revision ID: f6b8d0c2e4a7
Revises: e5a7c9b1d3f6
Create Date: 2026-12-11
"""
from alembic import op
import sqlalchemy as sa


revision = 'f6b8d0c2e4a7'
down_revision = 'e5a7c9b1d3f6'
branch_labels = None
depends_on = None


def upgrade():
    if 'variantes' not in [c['name'] for c in sa.inspect(op.get_bind()).get_columns('wa_campana')]:
        op.add_column('wa_campana', sa.Column('variantes', sa.JSON(), nullable=True))


def downgrade():
    op.drop_column('wa_campana', 'variantes')
