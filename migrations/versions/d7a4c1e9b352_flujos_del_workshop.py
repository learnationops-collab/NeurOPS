"""Workshop: varios flujos por clase, el mapa de cada uno, borradores de plantillas y archivos que salen (ADR-W688).

Solo suma columnas y tablas; el único cambio sobre lo que había es que `wa_planes_taller.event_id` deja de ser único
y pasa a serlo entre los flujos principales. Idempotente.

Revision ID: d7a4c1e9b352
Revises: d7f1a3c9e520
Create Date: 2026-12-28

"""
import sqlalchemy as sa
from alembic import op

revision = 'd7a4c1e9b352'
down_revision = 'd7f1a3c9e520'
branch_labels = None
depends_on = None

NUEVAS = {
    'wa_planes_taller': [
        ('nombre', sa.String(80), None), ('principal', sa.Boolean(), sa.true()), ('serie', sa.String(36), None),
        ('repite', sa.Boolean(), sa.false()), ('por_dia', sa.Integer(), None), ('fuentes', sa.JSON(), None),
        ('pausado', sa.Boolean(), sa.false()), ('quitado_en', sa.DateTime(), None)],
    'wa_pasos_taller': [
        ('uid', sa.String(24), None), ('de', sa.JSON(), None), ('fijo', sa.Boolean(), sa.false()), ('mapa', sa.JSON(), None),
        ('clase', sa.String(12), None), ('apagado', sa.Boolean(), sa.false()), ('sigue_en', sa.DateTime(), None)],
    'workshop_mensajes_grupo': [('revisado', sa.Boolean(), sa.false())],
    'wa_plantillas_config': [('encabezado', sa.JSON(), None)],
}


def _unico_de_event_id(inspector):
    """El nombre del UNIQUE de event_id: lo puso la base (…_key) o la convención de nombres (uq_…)."""
    return next((u['name'] for u in inspector.get_unique_constraints('wa_planes_taller')
                 if u['column_names'] == ['event_id']), None)


def upgrade():
    inspector = sa.inspect(op.get_bind())
    tablas = set(inspector.get_table_names())
    for tabla, columnas in NUEVAS.items():
        ya = {c['name'] for c in inspector.get_columns(tabla)}
        with op.batch_alter_table(tabla) as batch:
            for nombre, tipo, defecto in columnas:
                if nombre not in ya:
                    batch.add_column(sa.Column(nombre, tipo, nullable=defecto is None, server_default=defecto))
    unico = _unico_de_event_id(inspector)
    if unico:
        with op.batch_alter_table('wa_planes_taller') as batch:
            batch.drop_constraint(unico, type_='unique')
    indices = {i['name'] for i in inspector.get_indexes('wa_planes_taller')}
    if 'uq_wa_plan_principal' not in indices:
        op.create_index('uq_wa_plan_principal', 'wa_planes_taller', ['event_id'], unique=True,
                        postgresql_where=sa.text('principal'), sqlite_where=sa.text('principal'))
    if 'ix_wa_planes_taller_serie' not in indices:
        op.create_index('ix_wa_planes_taller_serie', 'wa_planes_taller', ['serie'])
    if 'wa_plantillas_borrador' not in tablas:
        op.create_table(
            'wa_plantillas_borrador',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('nombre', sa.String(120), nullable=True),
            sa.Column('datos', sa.JSON(), nullable=False),
            sa.Column('autor_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
            sa.Column('actualizado_en', sa.DateTime(), nullable=False),
        )
    if 'wa_archivos' not in tablas:
        op.create_table(
            'wa_archivos',
            sa.Column('id', sa.String(32), primary_key=True),
            sa.Column('tipo', sa.String(60), nullable=False),
            sa.Column('nombre', sa.String(200), nullable=True),
            sa.Column('size', sa.Integer(), nullable=False),
            sa.Column('data', sa.LargeBinary(), nullable=False),
            sa.Column('autor_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
            sa.Column('creado_en', sa.DateTime(), nullable=False),
        )


def downgrade():
    # Los flujos que no son el principal no existían: se van con sus pasos antes de volver a exigir uno por taller.
    op.execute('DELETE FROM wa_pasos_taller WHERE plan_id IN (SELECT id FROM wa_planes_taller WHERE NOT principal)')
    op.execute('DELETE FROM wa_planes_taller WHERE NOT principal')
    op.drop_table('wa_archivos')
    op.drop_table('wa_plantillas_borrador')
    op.drop_index('ix_wa_planes_taller_serie', table_name='wa_planes_taller')
    op.drop_index('uq_wa_plan_principal', table_name='wa_planes_taller')
    for tabla, columnas in NUEVAS.items():
        with op.batch_alter_table(tabla) as batch:
            for nombre, _, _ in columnas:
                batch.drop_column(nombre)
    with op.batch_alter_table('wa_planes_taller') as batch:
        batch.create_unique_constraint('uq_wa_planes_taller_event_id', ['event_id'])
