"""Stories de Instagram con sus métricas (captura automática, reunión de Ventas del 17/12)

Revision ID: c4f8a2d6e913
Revises: b3e5d7f9a1c2
Create Date: 2026-12-18
"""
from alembic import op
import sqlalchemy as sa


revision = 'c4f8a2d6e913'
down_revision = 'b3e5d7f9a1c2'
branch_labels = None
depends_on = None


def upgrade():
    if 'instagram_stories' in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        'instagram_stories',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('ig_id', sa.String(40), nullable=False, unique=True),
        sa.Column('publicada_at', sa.DateTime(), nullable=False),
        sa.Column('media_type', sa.String(20), nullable=True),
        sa.Column('permalink', sa.String(300), nullable=True),
        sa.Column('metricas', sa.JSON(), nullable=False),
        sa.Column('leida_at', sa.DateTime(), nullable=True),
        sa.Column('imagen', sa.LargeBinary(), nullable=True),
        sa.Column('imagen_tipo', sa.String(40), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
    )
    op.create_index('ix_instagram_stories_publicada_at', 'instagram_stories', ['publicada_at'])


def downgrade():
    op.drop_index('ix_instagram_stories_publicada_at', table_name='instagram_stories')
    op.drop_table('instagram_stories')
