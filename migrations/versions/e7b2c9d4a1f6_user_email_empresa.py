"""user_email_empresa: la cuenta de la empresa del closer, para grabar sus llamadas (ADR-W619)

Revision ID: e7b2c9d4a1f6
Revises: d5a9b3e7f124
Create Date: 2026-12-21
"""
from alembic import op
import sqlalchemy as sa

revision = 'e7b2c9d4a1f6'
down_revision = 'd5a9b3e7f124'
branch_labels = None
depends_on = None


def upgrade():
    columnas = {c['name'] for c in sa.inspect(op.get_bind()).get_columns('users')}
    if 'email_empresa' not in columnas:
        op.add_column('users', sa.Column('email_empresa', sa.String(length=120), nullable=True))


def downgrade():
    op.drop_column('users', 'email_empresa')
