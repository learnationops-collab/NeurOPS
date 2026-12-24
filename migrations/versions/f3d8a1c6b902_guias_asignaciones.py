"""guias_asignaciones: una guía asignada o quitada a una persona, por encima de sus roles (ADR-W641)

Revision ID: f3d8a1c6b902
Revises: e7b2c9d4a1f6
Create Date: 2026-12-24
"""
from alembic import op
import sqlalchemy as sa

revision = 'f3d8a1c6b902'
down_revision = 'e7b2c9d4a1f6'
branch_labels = None
depends_on = None


def upgrade():
    if 'guias_asignaciones' in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        'guias_asignaciones',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('guia_id', sa.Integer(), sa.ForeignKey('guias.id', ondelete='CASCADE'), nullable=False),
        sa.Column('asignada', sa.Boolean(), nullable=False),
        sa.Column('asignada_at', sa.DateTime(), nullable=False),
        sa.Column('asignada_por', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
        sa.UniqueConstraint('user_id', 'guia_id', name='uq_guias_asignaciones_user_guia'),
    )
    op.create_index('ix_guias_asignaciones_user_id', 'guias_asignaciones', ['user_id'])
    op.create_index('ix_guias_asignaciones_guia_id', 'guias_asignaciones', ['guia_id'])


def downgrade():
    op.drop_table('guias_asignaciones')
