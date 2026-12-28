"""El buscador de la bandeja (ADR-W294): por usuario o nombre, o «#texto» en lo que el equipo ya le escribió
(Elías y Paula, 27/11/2026: «nos acordamos de una palabra de una devolución y queremos copiarla»).
Sin distinguir tildes ni mayúsculas."""
import unicodedata
from datetime import datetime

from app import db
from app.automatizaciones.modelos import IgContacto, IgMensaje

_CON = 'áéíóúüàèìòùÁÉÍÓÚÜÀÈÌÒÙ'
_SIN = 'aeiouuaeiouaeiouuaeiou'


def _plano(texto):
    return ''.join(c for c in unicodedata.normalize('NFD', texto.lower()) if unicodedata.category(c) != 'Mn')


def _columna(col):
    return db.func.translate(db.func.lower(col), _CON, _SIN)


def rango_del_mes(mes):
    """'2026-12' -> (1/12, 1/1) en UTC, o None. Para buscar dentro de un mes (Sales Team, 19/12/2026: Pau y Eli
    corroboran los links que mandaron en un mes)."""
    try:
        anio, m = (int(x) for x in str(mes or '').split('-')[:2])
        return datetime(anio, m, 1), datetime(anio + (m == 12), m % 12 + 1, 1)
    except (TypeError, ValueError):
        return None


def _en_rango(rango):
    return [IgMensaje.enviado_en >= rango[0], IgMensaje.enviado_en < rango[1]] if rango else []


def filtrar(consulta, buscar, mes=None):
    """La consulta de la bandeja, filtrada por lo buscado. Devuelve (consulta, patron de mensajes o None).
    `mes` ('2026-12'): «#texto» mira solo lo que el equipo escribió ese mes; por usuario o nombre, las que tuvieron
    mensajes ese mes."""
    buscar = (buscar or '').strip()
    if not buscar:
        return consulta, None
    rango = rango_del_mes(mes)
    if buscar.startswith('#'):
        patron = f'%{_plano(buscar[1:].strip())}%'
        if patron == '%%':
            return consulta, None
        return consulta.filter(IgContacto.id.in_(db.session.query(IgMensaje.contacto_id).filter(
            IgMensaje.direccion == IgMensaje.SALIENTE, _columna(IgMensaje.texto).like(patron), *_en_rango(rango)))), patron
    patron = f'%{_plano(buscar)}%'
    consulta = consulta.filter(db.or_(_columna(IgContacto.username).like(patron), _columna(IgContacto.nombre).like(patron),
                                      IgContacto.igsid.like(patron)))
    if rango:
        consulta = consulta.filter(IgContacto.id.in_(db.session.query(IgMensaje.contacto_id).filter(*_en_rango(rango))))
    return consulta, None


def ultima_coincidencia(patron, mes=None):
    """Subconsulta (contacto_id, en): cuándo le mandó el equipo por última vez lo buscado, para ordenar por eso (bug #54)."""
    return (db.session.query(IgMensaje.contacto_id, db.func.max(IgMensaje.enviado_en).label('en'))
            .filter(IgMensaje.direccion == IgMensaje.SALIENTE, _columna(IgMensaje.texto).like(patron),
                    *_en_rango(rango_del_mes(mes)))
            .group_by(IgMensaje.contacto_id).subquery())


def coincidencias(ids, patron, mes=None):
    """{contacto_id: {id, texto, en}}: el último mensaje del equipo que coincide (en ese mes, si se eligió), para
    mostrarlo en la fila."""
    if not ids or not patron:
        return {}
    filas = (IgMensaje.query.filter(IgMensaje.contacto_id.in_(ids), IgMensaje.direccion == IgMensaje.SALIENTE,
                                    _columna(IgMensaje.texto).like(patron), *_en_rango(rango_del_mes(mes)))
             .order_by(IgMensaje.enviado_en).all())
    from app.whatsapp import como_se_vio
    vistos = como_se_vio.de(filas)
    return {m.contacto_id: {'id': m.id, 'texto': (como_se_vio.texto(m, vistos) or '')[:300],
                            'en': m.enviado_en.isoformat() + 'Z' if m.enviado_en else None} for m in filas}
