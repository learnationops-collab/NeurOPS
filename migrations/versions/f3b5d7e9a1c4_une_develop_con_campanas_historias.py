"""Une las dos cabezas de develop: la suya y la de main (campañas solo de historias)

Revision ID: f3b5d7e9a1c4
Revises: e2a4c6f8b0d3, b7d3f9a1c5e2
Create Date: 2026-12-02

Solo existe en develop. Sin esta unión, `flask db upgrade` falla con «Multiple head revisions»
y el servidor de pruebas no despliega.
"""

revision = 'f3b5d7e9a1c4'
down_revision = ('e2a4c6f8b0d3', 'b7d3f9a1c5e2')
branch_labels = None
depends_on = None


def upgrade():
    pass


def downgrade():
    pass
