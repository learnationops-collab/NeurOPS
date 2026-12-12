"""Lo que lee la extensión del navegador: grupos de WhatsApp y curva del Meet (ADR-W561)

Revision ID: b8d0f2a4c6e9
Revises: e8f1a3c5d7b9
Create Date: 2026-12-12
"""
from alembic import op
import sqlalchemy as sa


revision = 'b8d0f2a4c6e9'
down_revision = 'e8f1a3c5d7b9'
branch_labels = None
depends_on = None


def upgrade():
    columnas = {c['name'] for c in sa.inspect(op.get_bind()).get_columns('workshop_events')}
    with op.batch_alter_table('workshop_events') as batch:
        if 'wa_grupos' not in columnas:
            batch.add_column(sa.Column('wa_grupos', sa.JSON(), nullable=True))
        if 'vivo_curva' not in columnas:
            batch.add_column(sa.Column('vivo_curva', sa.JSON(), nullable=True))


def downgrade():
    with op.batch_alter_table('workshop_events') as batch:
        batch.drop_column('vivo_curva')
        batch.drop_column('wa_grupos')
