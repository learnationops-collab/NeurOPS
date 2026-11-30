"""aut_embudos.grupos: las macroetapas del editor de flujos (ADR-W299). [{id, nombre, fases: [ids]}];
vacío = las de siempre (Conversión) o una sola con todas las fases (los demás).

Revision ID: e1a3c5b7d9f2
Revises: d4f6a8c0e2b1
Create Date: 2026-11-30

Idempotente.
"""
import sqlalchemy as sa
from alembic import op

revision = 'e1a3c5b7d9f2'
down_revision = 'd4f6a8c0e2b1'
branch_labels = None
depends_on = None


def _columnas(tabla):
    return {c['name'] for c in sa.inspect(op.get_bind()).get_columns(tabla)}


def upgrade():
    if 'grupos' not in _columnas('aut_embudos'):
        op.add_column('aut_embudos', sa.Column('grupos', sa.JSON(), nullable=True))


def downgrade():
    if 'grupos' in _columnas('aut_embudos'):
        op.drop_column('aut_embudos', 'grupos')
