"""Conversaciones de Meta por clic y por vista (ADR-W486)

Revision ID: a7c3e9d2f1b4
Revises: f4b8d2a6c1e3
Create Date: 2026-12-10
"""
from alembic import op
import sqlalchemy as sa


revision = 'a7c3e9d2f1b4'
down_revision = 'f4b8d2a6c1e3'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('meta_gastos_diarios') as batch:
        batch.add_column(sa.Column('mensajes_clic', sa.Integer(), nullable=True))
        batch.add_column(sa.Column('mensajes_vista', sa.Integer(), nullable=True))


def downgrade():
    with op.batch_alter_table('meta_gastos_diarios') as batch:
        batch.drop_column('mensajes_vista')
        batch.drop_column('mensajes_clic')
