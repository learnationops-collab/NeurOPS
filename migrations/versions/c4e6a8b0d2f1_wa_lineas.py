"""WhatsApp con más de un número (wa_lineas): el +55 de Dari para confirmaciones y recordatorios.

Revision ID: c4e6a8b0d2f1
Revises: e8c1d4f6a2b9
Create Date: 2026-12-01

Idempotente. Carga la línea de Dari (+55 41 9744-6766) si encuentra su usuario.
"""
import sqlalchemy as sa
from alembic import op

revision = 'c4e6a8b0d2f1'
down_revision = 'e8c1d4f6a2b9'
branch_labels = None
depends_on = None

DARI_EMAIL = 'asistentevirtualdariangonzalez@gmail.com'


def upgrade():
    bind = op.get_bind()
    if 'wa_lineas' not in sa.inspect(bind).get_table_names():
        op.create_table(
            'wa_lineas',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('clave', sa.String(20), nullable=False, unique=True),
            sa.Column('nombre', sa.String(60), nullable=False),
            sa.Column('telefono', sa.String(20), nullable=False),
            sa.Column('phone_number_id', sa.String(40), nullable=False, unique=True),
            sa.Column('waba_id', sa.String(40), nullable=False),
            sa.Column('usuario_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
            sa.Column('activa', sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column('creado_en', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        )
    if bind.execute(sa.text("SELECT 1 FROM wa_lineas WHERE clave = 'dari'")).first():
        return
    usuario = bind.execute(sa.text('SELECT id FROM users WHERE lower(email) = :e'), {'e': DARI_EMAIL}).first()
    bind.execute(sa.text(
        "INSERT INTO wa_lineas (clave, nombre, telefono, phone_number_id, waba_id, usuario_id, activa, creado_en) "
        "VALUES ('dari', 'Dari', '554197446766', '1250095971516745', '817696741334651', :u, :a, CURRENT_TIMESTAMP)"),
        {'u': usuario[0] if usuario else None, 'a': True})


def downgrade():
    op.drop_table('wa_lineas')
