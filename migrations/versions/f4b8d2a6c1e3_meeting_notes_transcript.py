"""Transcripción literal de las notas de Meet (ADR-W478)

Revision ID: f4b8d2a6c1e3
Revises: e2c6a9f4b1d8
Create Date: 2026-12-10
"""
from alembic import op
import sqlalchemy as sa


revision = 'f4b8d2a6c1e3'
down_revision = 'e2c6a9f4b1d8'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('meeting_notes') as batch:
        batch.add_column(sa.Column('transcript', sa.Text(), nullable=True))


def downgrade():
    with op.batch_alter_table('meeting_notes') as batch:
        batch.drop_column('transcript')
