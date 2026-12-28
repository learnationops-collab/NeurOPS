"""La gente de un flujo de la clase (ADR-W688): de qué etiquetas, clases o archivos salió, y cómo se saca una.

La audiencia sigue siendo la etiqueta del flujo (`audiencia.py`). Cada fuente anota a quién trajo (`ids`) y a quiénes
etiquetó ella (`suyos`): al quitarla se van solo los suyos que no trajo también otra fuente. Los que ya tenían la etiqueta
de antes no son de ninguna, y por acá no se sacan.
"""
import secrets
from datetime import datetime

from app import db
from app.models.tag import TARGET_IG_CONTACT, Tag
from app.whatsapp import audiencia

LARGO = 60


class FuenteInvalida(ValueError):
    pass


def _como_ya_se_usa(nombre):
    """«ws 02/01» es la «WS 02/01» que ya existe, como al etiquetar a mano (`tags_service.poner`)."""
    nombre = (nombre or '').strip()[:LARGO]
    return (db.session.query(Tag.name).filter(Tag.target_type == TARGET_IG_CONTACT, Tag.tag_group_id.is_(None),
                                              db.func.lower(Tag.name) == nombre.lower()).limit(1).scalar()) or nombre


def etiqueta_nueva(plan, evento):
    """La etiqueta con que arranca un flujo: su nombre y la fecha de la clase, sin pisar una que ya tenga gente."""
    base = f'{(plan.nombre or "Flujo")[:46].strip()} {evento.date.strftime("%d/%m")}'
    nombre, n = base, 2
    while db.session.query(Tag.id).filter(Tag.target_type == TARGET_IG_CONTACT, db.func.lower(Tag.name) == nombre.lower()).first():
        nombre, n = f'{base} {n}', n + 1
    return nombre


def _marcar(etiqueta, ids, usuario_id):
    """Les pone la etiqueta a los que no la tienen, de una. Devuelve sus ids. No commitea."""
    ya = audiencia.con_etiqueta(ids, [etiqueta])
    nuevos = [i for i in dict.fromkeys(ids) if i not in ya]
    db.session.add_all([Tag(name=etiqueta, target_type=TARGET_IG_CONTACT, target_id=str(i), created_by=usuario_id) for i in nuevos])
    db.session.flush()
    return nuevos


def _anotar(plan, k, titulo, ids, suyos, talleres=None, fid=None):
    fuente = {'id': fid or secrets.token_hex(4), 'k': k, 't': titulo[:120], 'ids': sorted(set(ids)), 'suyos': sorted(set(suyos)),
              **({'talleres': talleres} if talleres else {})}
    plan.fuentes = [*(plan.fuentes or []), fuente]
    plan.actualizado_en = datetime.utcnow()
    return fuente


def sumar_etiqueta(plan, evento, nombre, usuario_id=None):
    if any(f['k'] == 'eti' and f['t'] == nombre for f in plan.fuentes or []):
        return None
    ids = [c.id for c in audiencia.miembros(nombre)]
    if not ids:
        raise FuenteInvalida(f'«{nombre}» no tiene a nadie con WhatsApp')
    plan.etiqueta = plan.etiqueta or etiqueta_nueva(plan, evento)
    if nombre == plan.etiqueta:
        raise FuenteInvalida('Esa ya es la etiqueta de este flujo')
    return _anotar(plan, 'eti', nombre, ids, _marcar(plan.etiqueta, ids, usuario_id))


def sumar_filas(plan, evento, k, titulo, filas, usuario_id, talleres=None):
    """Un CSV o los que no cerraron en unas clases. Devuelve el resumen de la carga. Commitea."""
    if not filas:
        raise FuenteInvalida('Nadie agendó sin cerrar en esos workshops' if k == 'ws' else 'No encontré teléfonos en ese archivo')
    plan.etiqueta = plan.etiqueta or etiqueta_nueva(plan, evento)
    r, ids, nuevos = audiencia.cargar(plan.etiqueta, filas, usuario_id, datetime.utcnow())
    if not ids:
        raise FuenteInvalida('No encontré teléfonos válidos')
    _anotar(plan, k, titulo, ids, nuevos, talleres)
    return r


def de_talleres(plan, evento, talleres, usuario_id):
    """Los que agendaron y no cerraron: es una sola fuente, con las clases elegidas. Sin ninguna, se quita."""
    anterior = next((f for f in plan.fuentes or [] if f['k'] == 'ws'), None)
    filas = audiencia.no_cerraron(talleres) if talleres else []
    if talleres and not filas:
        raise FuenteInvalida('Nadie agendó sin cerrar en esos workshops')
    if anterior:
        quitar(plan, anterior['id'])
    if not talleres:
        return None
    n = len(talleres)
    return sumar_filas(plan, evento, 'ws', f'No cerraron, {n} workshop{"s" if n > 1 else ""}', filas, usuario_id, talleres)


def volver(plan, fuente, usuario_id):
    """Deshacer: vuelve una fuente que se quitó, con los mismos contactos."""
    from app.automatizaciones.modelos import IgContacto
    pedidos = [int(i) for i in fuente.get('ids') or [] if str(i).isdigit()]
    ids = [i for (i,) in db.session.query(IgContacto.id).filter(IgContacto.id.in_(pedidos), IgContacto.igsid.like('wa:%'))]
    if not ids or fuente.get('k') not in ('eti', 'ws', 'csv') or not plan.etiqueta:
        raise FuenteInvalida('No quedó nadie para volver a sumar')
    talleres = [int(t) for t in fuente.get('talleres') or [] if str(t).isdigit()]
    return _anotar(plan, fuente['k'], str(fuente.get('t') or 'Lista'), ids, _marcar(plan.etiqueta, ids, usuario_id), talleres)


def quitar(plan, fid):
    """Saca una fuente y a los que trajo solo ella. Devuelve la fuente, para poder deshacer. No commitea."""
    fuente = next((f for f in plan.fuentes or [] if f['id'] == fid), None)
    if fuente is None:
        raise FuenteInvalida('Esa fuente ya no está')
    suyos, quedan = set(fuente['suyos']), []
    for otra in plan.fuentes:
        if otra is fuente:
            continue
        hereda = suyos & set(otra['ids'])
        suyos -= hereda
        quedan.append({**otra, 'suyos': sorted({*otra['suyos'], *hereda})} if hereda else otra)
    if suyos:
        Tag.query.filter(Tag.target_type == TARGET_IG_CONTACT, Tag.name == plan.etiqueta,
                         Tag.target_id.in_([str(i) for i in suyos])).delete(synchronize_session=False)
    plan.fuentes, plan.actualizado_en = quedan, datetime.utcnow()
    return fuente


def renombrar(plan, nombre, usuario_id):
    """Cambia la etiqueta del flujo: a toda su gente se le pone la nueva. La vieja les queda, y si la nueva ya tenía
    gente, esa gente entra."""
    nombre = _como_ya_se_usa(nombre)
    if not nombre:
        raise FuenteInvalida('El flujo necesita una etiqueta')
    if nombre in (audiencia.ETIQUETA_BAJA, plan.etiqueta):
        if nombre == plan.etiqueta:
            return
        raise FuenteInvalida('Esa es la etiqueta de las bajas')
    _marcar(nombre, [c.id for c in audiencia.miembros(plan.etiqueta)], usuario_id)
    plan.etiqueta, plan.actualizado_en = nombre, datetime.utcnow()


def traer_etiquetas(modelo, plan, evento):
    """La copia de un flujo que se repite arranca con la gente que hoy tiene cada etiqueta de la que salía. No commitea."""
    for f in modelo.fuentes or []:
        if f['k'] == 'eti':
            try:
                sumar_etiqueta(plan, evento, f['t'])
            except FuenteInvalida:
                continue
