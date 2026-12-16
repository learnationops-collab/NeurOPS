"""Ventas: lo ofrecido en Elite Learners (ADR-W584)

Revision ID: a7c3e9f1b2d4
Revises: e2d4f6a8c0b3
Create Date: 2026-12-16
"""
from alembic import op
import sqlalchemy as sa


revision = 'a7c3e9f1b2d4'
down_revision = 'e2d4f6a8c0b3'
branch_labels = None
depends_on = None


def upgrade():
    columnas = {c['name'] for c in sa.inspect(op.get_bind()).get_columns('sales')}
    if 'offer_detail' not in columnas:
        with op.batch_alter_table('sales') as batch:
            batch.add_column(sa.Column('offer_detail', sa.JSON(), nullable=True))


def downgrade():
    with op.batch_alter_table('sales') as batch:
        batch.drop_column('offer_detail')
