"""aut_flujos.inactividad_de_id: el flujo gemelo con los mensajes de los días sin setters (ADR-W648)

Revision ID: a4c7e2d91b58
Revises: f3d8a1c6b902
Create Date: 2026-12-24
"""
from alembic import op
import sqlalchemy as sa

revision = 'a4c7e2d91b58'
down_revision = 'f3d8a1c6b902'
branch_labels = None
depends_on = None


def upgrade():
    if 'inactividad_de_id' in {c['name'] for c in sa.inspect(op.get_bind()).get_columns('aut_flujos')}:
        return
    with op.batch_alter_table('aut_flujos') as tabla:
        tabla.add_column(sa.Column('inactividad_de_id', sa.Integer(), nullable=True))
        tabla.create_foreign_key('fk_aut_flujos_inactividad_de', 'aut_flujos', ['inactividad_de_id'], ['id'],
                                 ondelete='SET NULL')
        tabla.create_unique_constraint('uq_aut_flujos_inactividad_de', ['inactividad_de_id'])


def downgrade():
    with op.batch_alter_table('aut_flujos') as tabla:
        tabla.drop_constraint('uq_aut_flujos_inactividad_de', type_='unique')
        tabla.drop_constraint('fk_aut_flujos_inactividad_de', type_='foreignkey')
        tabla.drop_column('inactividad_de_id')
