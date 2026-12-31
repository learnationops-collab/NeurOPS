"""finanzas personales: saldo en reales y gastos por persona

Revision ID: f4c9e6a2b857
Revises: e3b8d5f1a746
Create Date: 2026-12-31
"""
import sqlalchemy as sa
from alembic import op

revision = 'f4c9e6a2b857'
down_revision = 'e3b8d5f1a746'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'personal_finance',
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), primary_key=True),
        sa.Column('saldo_brl', sa.Numeric(12, 2), nullable=False),
        sa.Column('saldo_at', sa.DateTime(), nullable=False),
        sa.Column('tasa', sa.Numeric(10, 4), nullable=True),
        sa.Column('tasa_at', sa.DateTime(), nullable=True),
    )
    op.create_table(
        'personal_expense',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('concepto', sa.String(80), nullable=False),
        sa.Column('categoria', sa.String(20), nullable=False),
        sa.Column('monto', sa.Numeric(12, 2), nullable=False),
        sa.Column('moneda', sa.String(3), nullable=False),
        sa.Column('fecha', sa.Date(), nullable=False),
        sa.Column('pagado_at', sa.DateTime(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
    )
    op.create_index('ix_personal_expense_user_id', 'personal_expense', ['user_id'])


def downgrade():
    op.drop_index('ix_personal_expense_user_id', table_name='personal_expense')
    op.drop_table('personal_expense')
    op.drop_table('personal_finance')
