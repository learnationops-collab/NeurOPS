# Lo corre cargar.sh, que le antepone GUIA (el JSON en base64) y GUARDAR.
import base64
import json
import os
import sys
from datetime import datetime

from sqlalchemy import create_engine, text

g = json.loads(base64.b64decode(GUIA).decode('utf-8'))  # noqa: F821
faltan = [k for k in ('slug', 'titulo', 'descripcion', 'roles', 'pasos') if not g.get(k)]
if faltan:
    sys.exit(f'Falta: {", ".join(faltan)}')
if g.get('importancia', 'normal') not in ('normal', 'critica'):
    sys.exit('importancia: normal o critica')
for i, p in enumerate(g['pasos'], 1):
    if not p.get('titulo') or not p.get('voz'):
        sys.exit(f'Paso {i}: falta el título o la voz')
    if g.get('practica') and not p.get('sec'):
        sys.exit(f'Paso {i}: con práctica, cada paso lleva su misión en sec')

datos = {'slug': g['slug'], 'titulo': g['titulo'], 'descripcion': g['descripcion'], 'orden': g.get('orden', 0),
         'importancia': g.get('importancia', 'normal'), 'practica': g.get('practica'), 'impacto': g.get('impacto'),
         'roles': json.dumps(g['roles']), 'pasos': json.dumps(g['pasos'], ensure_ascii=False), 'n': datetime.utcnow()}
motor = create_engine(os.environ['DATABASE_URL'].replace('postgres://', 'postgresql://'))
with motor.connect() as c:
    if c.execute(text('select 1 from guias where slug = :slug'), datos).first():
        sys.exit('Ya existe una guía con ese slug: se cambia desde el editor')
    nuevo = c.execute(text(
        'insert into guias (slug, titulo, descripcion, roles, pasos, version, version_at, activa, orden, importancia, practica, impacto, '
        'created_at, actualizado_at) values (:slug, :titulo, :descripcion, :roles, :pasos, 1, :n, false, :orden, :importancia, :practica, '
        ':impacto, :n, :n) returning id'), datos).scalar()
    if GUARDAR:  # noqa: F821
        c.commit()
        print(f'Guardada y archivada: id {nuevo}, {len(g["pasos"])} pasos')
    else:
        c.rollback()
        print(f'Ensayo bien, no se guardó nada: {len(g["pasos"])} pasos')
