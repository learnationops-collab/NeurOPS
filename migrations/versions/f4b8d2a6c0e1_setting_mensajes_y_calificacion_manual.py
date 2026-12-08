"""Setting › Analizar: los mensajes de Meta por día y quién descalificó

Revision ID: f4b8d2a6c0e1
Revises: d3a7c1e9f5b2
Create Date: 2026-12-08

`meta_gastos_diarios.mensajes`: las conversaciones por mensaje que Meta cuenta (`messaging_conversation_started_7d`),
para compararlas con los entrantes reales. Null en los días sincronizados antes, hasta que se vuelvan a pedir.
`lead_answers.calificada_a_mano`: la calificación la puso una persona (setter o dirección) y no el flujo.
"""
from alembic import op
import sqlalchemy as sa


revision = 'f4b8d2a6c0e1'
down_revision = 'd3a7c1e9f5b2'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('meta_gastos_diarios') as batch:
        batch.add_column(sa.Column('mensajes', sa.Integer(), nullable=True))
    with op.batch_alter_table('lead_answers') as batch:
        batch.add_column(sa.Column('calificada_a_mano', sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade():
    with op.batch_alter_table('lead_answers') as batch:
        batch.drop_column('calificada_a_mano')
    with op.batch_alter_table('meta_gastos_diarios') as batch:
        batch.drop_column('mensajes')
