"""setter_daily_stats.extra_stages: las etapas que se agregaron a Conversión desde el editor (ADR-W307).
{fase: {embudo, followups, followups_respondidos}}; vacío = solo las columnas de siempre.

Revision ID: f2b4d6e8a0c3
Revises: e1a3c5b7d9f2
Create Date: 2026-11-30

Idempotente.
"""
import sqlalchemy as sa
from alembic import op

revision = 'f2b4d6e8a0c3'
down_revision = 'e1a3c5b7d9f2'
branch_labels = None
depends_on = None


def _columnas(tabla):
    return {c['name'] for c in sa.inspect(op.get_bind()).get_columns(tabla)}


def upgrade():
    if 'extra_stages' not in _columnas('setter_daily_stats'):
        op.add_column('setter_daily_stats', sa.Column('extra_stages', sa.JSON(), nullable=True))


def downgrade():
    if 'extra_stages' in _columnas('setter_daily_stats'):
        op.drop_column('setter_daily_stats', 'extra_stages')
