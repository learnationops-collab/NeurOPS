"""Enviado / visto en el Inbox: hasta cuándo el lead vio lo que le mandamos (ADR-W535)

Revision ID: d4f6b8c0e2a5
Revises: c3e5a7b9d1f4
Create Date: 2026-12-11
"""
from alembic import op
import sqlalchemy as sa


revision = 'd4f6b8c0e2a5'
down_revision = 'c3e5a7b9d1f4'
branch_labels = None
depends_on = None


def upgrade():
    columnas = [c['name'] for c in sa.inspect(op.get_bind()).get_columns('ig_contactos')]
    if 'lead_vio_en' not in columnas:
        op.add_column('ig_contactos', sa.Column('lead_vio_en', sa.DateTime(), nullable=True))


def downgrade():
    op.drop_column('ig_contactos', 'lead_vio_en')
