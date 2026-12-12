"""Guías: desde cuándo rige su versión, para el plazo de 3 días (ADR-W569)

Revision ID: f4a2c8e6b0d1
Revises: b8d0f2a4c6e9
Create Date: 2026-12-12
"""
from alembic import op
import sqlalchemy as sa


revision = 'f4a2c8e6b0d1'
down_revision = 'b8d0f2a4c6e9'
branch_labels = None
depends_on = None


def upgrade():
    # Las guías que ya están cuentan sus 3 días desde el deploy, no desde que se crearon.
    columnas = {c['name'] for c in sa.inspect(op.get_bind()).get_columns('guias')}
    if 'version_at' not in columnas:
        with op.batch_alter_table('guias') as batch:
            batch.add_column(sa.Column('version_at', sa.DateTime(), nullable=False,
                                       server_default=sa.text('CURRENT_TIMESTAMP')))


def downgrade():
    with op.batch_alter_table('guias') as batch:
        batch.drop_column('version_at')
