"""sched_gracias: «Gracias Workshop» pasa a llamarse «Thank you page agenda»

Revision ID: b9d3f6a1c742
Revises: a4e7c1d9b352
Create Date: 2026-12-27 18:00:00.000000

Es la página de gracias de todos los links de agenda, no solo la del Workshop (Mario, 27/12/2026, ADR-W668).
Cambia solo el nombre: los eventos la siguen por su id.

"""

import json

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'b9d3f6a1c742'
down_revision = 'a4e7c1d9b352'
branch_labels = None
depends_on = None

ANTES, DESPUES = 'Gracias Workshop', 'Thank you page agenda'
gracias = sa.table('sched_gracias', sa.column('id', sa.String), sa.column('datos', sa.JSON))


def _renombrar(de, a):
    con = op.get_bind()
    for fila in con.execute(sa.select(gracias.c.id, gracias.c.datos)).all():
        datos = json.loads(fila.datos) if isinstance(fila.datos, str) else fila.datos
        if isinstance(datos, dict) and str(datos.get('nombre') or '').strip().lower() == de.lower():
            con.execute(gracias.update().where(gracias.c.id == fila.id).values(datos={**datos, 'nombre': a}))


def upgrade():
    _renombrar(ANTES, DESPUES)


def downgrade():
    _renombrar(DESPUES, ANTES)
