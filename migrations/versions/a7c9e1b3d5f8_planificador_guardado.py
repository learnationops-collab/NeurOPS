"""El Planificador guarda su escenario (ADR-W550)

Revision ID: a7c9e1b3d5f8
Revises: f6b8d0c2e4a7
Create Date: 2026-12-11
"""
from alembic import op
import sqlalchemy as sa


revision = 'a7c9e1b3d5f8'
down_revision = 'f6b8d0c2e4a7'
branch_labels = None
depends_on = None


def upgrade():
    if 'planificador_guardado' in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        'planificador_guardado',
        sa.Column('clave', sa.String(length=32), primary_key=True),
        sa.Column('valor', sa.JSON(), nullable=False),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
    )


def downgrade():
    op.drop_table('planificador_guardado')
