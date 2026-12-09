"""Guías narradas en lugar del Playbook (ADR-W459)

Revision ID: c3a9e5f1d7b2
Revises: b7e3d9a1c5f2
Create Date: 2026-12-09
"""
from alembic import op
import sqlalchemy as sa


revision = 'c3a9e5f1d7b2'
down_revision = 'b7e3d9a1c5f2'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'guias',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('slug', sa.String(length=80), nullable=False, unique=True),
        sa.Column('titulo', sa.String(length=160), nullable=False),
        sa.Column('descripcion', sa.String(length=500), nullable=True),
        sa.Column('icono', sa.String(length=16), nullable=True),
        sa.Column('roles', sa.JSON(), nullable=False),
        sa.Column('pasos', sa.JSON(), nullable=False),
        sa.Column('version', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('activa', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('orden', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('actualizado_por', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('actualizado_at', sa.DateTime(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )
    op.create_table(
        'guias_progreso',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('guia_id', sa.Integer(), sa.ForeignKey('guias.id', ondelete='CASCADE'), nullable=False),
        sa.Column('version', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('pasos_vistos', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('terminada_at', sa.DateTime(), nullable=True),
        sa.Column('actualizado_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('user_id', 'guia_id', name='uq_guias_progreso_user_guia'),
    )
    op.create_index('ix_guias_progreso_user_id', 'guias_progreso', ['user_id'])
    op.create_index('ix_guias_progreso_guia_id', 'guias_progreso', ['guia_id'])


def downgrade():
    op.drop_index('ix_guias_progreso_guia_id', table_name='guias_progreso')
    op.drop_index('ix_guias_progreso_user_id', table_name='guias_progreso')
    op.drop_table('guias_progreso')
    op.drop_table('guias')
