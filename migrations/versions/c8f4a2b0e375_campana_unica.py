"""wa_campana.unica y wa_campana_tandas.freno: la invitación en un solo día, con prueba (ADR-W655)

Revision ID: c8f4a2b0e375
Revises: b7e3f1a9d264
Create Date: 2026-12-26
"""
from alembic import op
import sqlalchemy as sa

revision = 'c8f4a2b0e375'
down_revision = 'b7e3f1a9d264'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('wa_campana', sa.Column('unica', sa.Date(), nullable=True))
    op.add_column('wa_campana_tandas', sa.Column('freno', sa.String(200), nullable=True))


def downgrade():
    op.drop_column('wa_campana_tandas', 'freno')
    op.drop_column('wa_campana', 'unica')
