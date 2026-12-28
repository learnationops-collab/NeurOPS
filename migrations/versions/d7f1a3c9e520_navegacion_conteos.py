"""navegacion_conteos: contador general de secciones y herramientas (ADR-W686)

Revision ID: d7f1a3c9e520
Revises: c5e8a2f4b761
"""
import sqlalchemy as sa
from alembic import op

revision = 'd7f1a3c9e520'
down_revision = 'c5e8a2f4b761'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'navegacion_conteos',
        sa.Column('dia', sa.Date(), nullable=False),
        sa.Column('rol', sa.String(20), nullable=False),
        sa.Column('espacio', sa.String(60), nullable=False),
        sa.Column('seccion', sa.String(40), nullable=False),
        sa.Column('veces', sa.Integer(), nullable=False, server_default='0'),
        sa.PrimaryKeyConstraint('dia', 'rol', 'espacio', 'seccion'),
    )


def downgrade():
    op.drop_table('navegacion_conteos')
