"""Finanzas › Profit › Gastos: lo que hay que guardar y pagar del mes

Revision ID: a9c2e4f6b8d0
Revises: b7d3f9a1c5e2
Create Date: 2026-12-04

`finance_liquidity.expenses`: [{nombre, monto, gastado}], los gastos editables de la foto de saldos
(ahorro del mes, anuncios, software…). El payroll no se guarda: sale de la nómina.
"""
from alembic import op
import sqlalchemy as sa


revision = 'a9c2e4f6b8d0'
down_revision = 'b7d3f9a1c5e2'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('finance_liquidity') as batch:
        batch.add_column(sa.Column('expenses', sa.JSON(), nullable=True))


def downgrade():
    with op.batch_alter_table('finance_liquidity') as batch:
        batch.drop_column('expenses')
