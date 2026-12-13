"""Clientes: cobrable o no, marcado a mano desde Cuotas por cobrar (ADR-W572)

Revision ID: e2d4f6a8c0b3
Revises: f4a2c8e6b0d1
Create Date: 2026-12-13
"""
from alembic import op
import sqlalchemy as sa


revision = 'e2d4f6a8c0b3'
down_revision = 'f4a2c8e6b0d1'
branch_labels = None
depends_on = None


def upgrade():
    columnas = {c['name'] for c in sa.inspect(op.get_bind()).get_columns('clients')}
    with op.batch_alter_table('clients') as batch:
        if 'cobrable' not in columnas:
            batch.add_column(sa.Column('cobrable', sa.Boolean(), nullable=True))
        if 'cobrable_por_id' not in columnas:
            batch.add_column(sa.Column('cobrable_por_id', sa.Integer(), nullable=True))
        if 'cobrable_at' not in columnas:
            batch.add_column(sa.Column('cobrable_at', sa.DateTime(), nullable=True))


def downgrade():
    with op.batch_alter_table('clients') as batch:
        batch.drop_column('cobrable_at')
        batch.drop_column('cobrable_por_id')
        batch.drop_column('cobrable')
