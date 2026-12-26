"""guias: importancia, práctica e impacto; avance por misión, evaluación y eventos de uso (ADR-W658)

Revision ID: a4e7c1d9b352
Revises: c8f4a2b0e375
Create Date: 2026-12-26
"""
from alembic import op
import sqlalchemy as sa

revision = 'a4e7c1d9b352'
down_revision = 'c8f4a2b0e375'
branch_labels = None
depends_on = None


def upgrade():
    # Las guías que ya existen quedan críticas: siguen con sus 3 días y abriéndose solas.
    op.add_column('guias', sa.Column('importancia', sa.String(10), nullable=False, server_default='critica'))
    op.add_column('guias', sa.Column('practica', sa.String(60), nullable=True))
    op.add_column('guias', sa.Column('impacto', sa.String(60), nullable=True))
    op.add_column('guias_progreso', sa.Column('misiones', sa.JSON(), nullable=True))
    op.add_column('guias_progreso', sa.Column('intentos', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('guias_progreso', sa.Column('con_ayuda', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('guias_progreso', sa.Column('aprobada_at', sa.DateTime(), nullable=True))
    op.add_column('guias_progreso', sa.Column('pospuesta_hasta', sa.DateTime(), nullable=True))
    op.create_table(
        'guias_eventos',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('guia_id', sa.Integer(), sa.ForeignKey('guias.id', ondelete='CASCADE'), nullable=False),
        sa.Column('version', sa.Integer(), nullable=False),
        sa.Column('tipo', sa.String(20), nullable=False),
        sa.Column('mision', sa.String(160), nullable=True),
        sa.Column('paso', sa.Integer(), nullable=True),
        sa.Column('segundos', sa.Integer(), nullable=True),
        sa.Column('detalle', sa.JSON(), nullable=True),
        sa.Column('en', sa.DateTime(), nullable=False),
    )
    op.create_index('ix_guias_eventos_guia_user', 'guias_eventos', ['guia_id', 'user_id'])


def downgrade():
    op.drop_table('guias_eventos')
    for c in ('pospuesta_hasta', 'aprobada_at', 'con_ayuda', 'intentos', 'misiones'):
        op.drop_column('guias_progreso', c)
    for c in ('impacto', 'practica', 'importancia'):
        op.drop_column('guias', c)
