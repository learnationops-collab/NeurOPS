"""El análisis de Learnito de cada reunión del equipo y de cada Loom (ADR-W518)

Revision ID: b5d1e7a3c9f2
Revises: a7c3e9d2f1b4
Create Date: 2026-12-11
"""
from alembic import op
import sqlalchemy as sa


revision = 'b5d1e7a3c9f2'
down_revision = 'a7c3e9d2f1b4'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('meeting_notes') as batch:
        batch.add_column(sa.Column('analysis', sa.JSON(), nullable=True))
        batch.add_column(sa.Column('analyzed_at', sa.DateTime(), nullable=True))


def downgrade():
    with op.batch_alter_table('meeting_notes') as batch:
        batch.drop_column('analyzed_at')
        batch.drop_column('analysis')
