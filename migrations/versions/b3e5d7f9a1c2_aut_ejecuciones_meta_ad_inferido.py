"""Automatizaciones: el anuncio de la entrada puede ser deducido por la palabra (ADR-W590)

Revision ID: b3e5d7f9a1c2
Revises: a7c3e9f1b2d4
Create Date: 2026-12-17
"""
from alembic import op
import sqlalchemy as sa


revision = 'b3e5d7f9a1c2'
down_revision = 'a7c3e9f1b2d4'
branch_labels = None
depends_on = None


def upgrade():
    columnas = {c['name'] for c in sa.inspect(op.get_bind()).get_columns('aut_ejecuciones')}
    if 'meta_ad_inferido' not in columnas:
        with op.batch_alter_table('aut_ejecuciones') as batch:
            batch.add_column(sa.Column('meta_ad_inferido', sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade():
    with op.batch_alter_table('aut_ejecuciones') as batch:
        batch.drop_column('meta_ad_inferido')
