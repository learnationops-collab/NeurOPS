"""Campañas que solo atienden respuestas a historias (aut_campanas.solo_historias).

Revision ID: b7d3f9a1c5e2
Revises: c4e6a8b0d2f1
Create Date: 2026-12-02

Idempotente.
"""
import sqlalchemy as sa
from alembic import op

revision = 'b7d3f9a1c5e2'
down_revision = 'c4e6a8b0d2f1'
branch_labels = None
depends_on = None


def upgrade():
    columnas = {c['name'] for c in sa.inspect(op.get_bind()).get_columns('aut_campanas')}
    if 'solo_historias' not in columnas:
        op.add_column('aut_campanas', sa.Column('solo_historias', sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade():
    op.drop_column('aut_campanas', 'solo_historias')
