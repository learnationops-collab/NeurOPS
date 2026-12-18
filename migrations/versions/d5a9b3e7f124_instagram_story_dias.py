"""instagram_story_dias: la ficha de cada día de stories (ADR-W608)

Revision ID: d5a9b3e7f124
Revises: c4f8a2d6e913
Create Date: 2026-12-18
"""
from alembic import op
import sqlalchemy as sa

revision = 'd5a9b3e7f124'
down_revision = 'c4f8a2d6e913'
branch_labels = None
depends_on = None


def upgrade():
    if sa.inspect(op.get_bind()).has_table('instagram_story_dias'):
        return
    op.create_table(
        'instagram_story_dias',
        sa.Column('fecha', sa.Date(), primary_key=True),
        sa.Column('creativo_id', sa.String(length=200), nullable=True),
        sa.Column('objetivo', sa.String(length=20), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.Column('updated_by', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
    )


def downgrade():
    op.drop_table('instagram_story_dias')
