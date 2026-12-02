"""Learnito 1.1, motor de Work (ADR-W306): learnito_motor_turnos, cada pregunta y quién la resolvió.

Revision ID: e8c1d4f6a2b9
Revises: a7c9e1f3b5d2
Create Date: 2026-12-01

Idempotente.
"""
import sqlalchemy as sa
from alembic import op

revision = 'e8c1d4f6a2b9'
down_revision = 'a7c9e1f3b5d2'
branch_labels = None
depends_on = None


def upgrade():
    if 'learnito_motor_turnos' in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        'learnito_motor_turnos',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('pregunta', sa.String(500), nullable=False),
        sa.Column('capacidad', sa.String(40), nullable=True),
        sa.Column('puntaje', sa.Integer(), nullable=True),
        sa.Column('resultado', sa.String(12), nullable=False),
        sa.Column('texto', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
    )
    op.create_index('ix_learnito_motor_turnos_user_id', 'learnito_motor_turnos', ['user_id'])
    op.create_index('ix_learnito_motor_turnos_created_at', 'learnito_motor_turnos', ['created_at'])


def downgrade():
    op.drop_index('ix_learnito_motor_turnos_created_at', table_name='learnito_motor_turnos')
    op.drop_index('ix_learnito_motor_turnos_user_id', table_name='learnito_motor_turnos')
    op.drop_table('learnito_motor_turnos')
