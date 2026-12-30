"""mensajes programados con plantilla de WhatsApp

Revision ID: e3b8d5f1a746
Revises: d7a4c1e9b352
Create Date: 2026-12-30
"""
import sqlalchemy as sa
from alembic import op

revision = 'e3b8d5f1a746'
down_revision = 'd7a4c1e9b352'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('aut_seguimientos') as batch:
        batch.add_column(sa.Column('plantilla', sa.JSON(), nullable=True))
        batch.add_column(sa.Column('aunque_responda', sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade():
    with op.batch_alter_table('aut_seguimientos') as batch:
        batch.drop_column('aunque_responda')
        batch.drop_column('plantilla')
