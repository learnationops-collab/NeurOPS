"""Finanzas › Profit › Mes actual: el plan del mes

Revision ID: d3a7c1e9f5b2
Revises: a9c2e4f6b8d0
Create Date: 2026-12-07

`finance_liquidity.plan`: [{nombre, monto}], lo que el mes en curso tiene que dejar listo además de la
nómina (retiro, anuncios, software…). None: todavía no se armó y se usa el de siempre.
"""
from alembic import op
import sqlalchemy as sa


revision = 'd3a7c1e9f5b2'
down_revision = 'a9c2e4f6b8d0'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('finance_liquidity') as batch:
        batch.add_column(sa.Column('plan', sa.JSON(), nullable=True))


def downgrade():
    with op.batch_alter_table('finance_liquidity') as batch:
        batch.drop_column('plan')
