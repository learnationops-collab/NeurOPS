"""users.timezone_fija: la zona elegida a mano en Configuración; el login ya no la pisa (ADR-W559)

Revision ID: c4e6a8b0d2f1
Revises: a7c9e1b3d5f8
Create Date: 2026-12-12
"""
from alembic import op
import sqlalchemy as sa


revision = 'c4e6a8b0d2f1'
down_revision = 'a7c9e1b3d5f8'
branch_labels = None
depends_on = None


def upgrade():
    if 'timezone_fija' in [c['name'] for c in sa.inspect(op.get_bind()).get_columns('users')]:
        return
    with op.batch_alter_table('users') as batch_op:
        batch_op.add_column(sa.Column('timezone_fija', sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade():
    with op.batch_alter_table('users') as batch_op:
        batch_op.drop_column('timezone_fija')
