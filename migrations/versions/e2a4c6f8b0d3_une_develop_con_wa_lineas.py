"""Une las dos cabezas de develop: la suya y la de main (líneas de WhatsApp, `wa_lineas`)

Revision ID: e2a4c6f8b0d3
Revises: a7c9e1b3d5f2, c4e6a8b0d2f1
Create Date: 2026-12-02

Solo existe en develop. Sin esta unión, `flask db upgrade` falla con «Multiple head revisions»
y el servidor de pruebas no despliega.
"""

revision = 'e2a4c6f8b0d3'
down_revision = ('a7c9e1b3d5f2', 'c4e6a8b0d2f1')
branch_labels = None
depends_on = None


def upgrade():
    pass


def downgrade():
    pass
