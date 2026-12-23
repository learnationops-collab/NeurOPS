"""Las fases del setting (ADR-W184, estructura de setting de Mario, 20/11/2026). Subdividen las tres etapas
de `progreso.py`: la automática es la 1 (Apertura); la manual, de la 2 a la 6; el agendamiento, la 7 y la 8.
Dos salidas fuera del embudo: No lead e In-abrible. El guión de cada fase vive en la Guía; acá solo los ids, el
orden y el historial.

Etapas agregadas (ADR-W307): Conversión puede sumar etapas entre las de siempre desde el editor (se guardan en
`aut_embudos.fases`). Las ocho de `EMBUDO` quedan fijas y en su orden, porque lo que pasó (agenda, link) y el
reporte se cuentan con ellas; una agregada va como columna propia en el reporte. `orden()` es el embudo entero.

La fase la marca el setter («Adelantar» o el desplegable). Sin marcar, sale de lo que pasó, y nunca queda
detrás de lo que ya pasó (si agendó, está en Confirmación aunque haya quedado marcada en Dolor). Cada cambio
queda en `ig_fases`, con quién y cuándo: el reporte del día sale de ahí. La sub-etapa vieja (`etapa`) se
sigue llenando a partir de la fase, para lo que todavía la lee.
"""
import time

from app import db
from app.automatizaciones.modelos import IgContacto, IgFase

EMBUDO = ('apertura', 'conexion', 'dolor', 'consecuencia', 'compromiso', 'propuesta', 'link', 'confirmacion')
SALIDAS = ('nolead', 'inabrible')
TODAS = EMBUDO + SALIDAS
NOMBRES = {
    'apertura': 'Apertura', 'conexion': 'Conexión', 'dolor': 'Dolor', 'consecuencia': 'Consecuencia',
    'compromiso': 'Compromiso', 'propuesta': 'Propuesta de agenda', 'link': 'Link', 'confirmacion': 'Confirmación',
    'nolead': 'No lead', 'inabrible': 'In-abrible',
}
# Las cuatro etapas del reporte del setter (Entrantes, Dolor, Oferta, Link) y la agenda.
DEL_REPORTE = {'apertura': 'entrantes', 'conexion': 'entrantes', 'dolor': 'dolor', 'consecuencia': 'dolor',
               'compromiso': 'dolor', 'propuesta': 'oferta', 'link': 'link', 'confirmacion': 'agenda'}
# Los nombres de las columnas de siempre del embudo del reporte.
_COLUMNAS_BASE = {'dolor': 'Dolor', 'oferta': 'Oferta', 'link': 'Link'}
# La sub-etapa vieja que corresponde a cada fase.
_SUBETAPA = {'apertura': 'con_bot', 'link': 'link', 'confirmacion': 'agendo'}
CANALES = ('anuncios', 'inbound', 'bienvenida')


_CACHE = {'en': 0.0, 'fases': None}
_VIDA_S = 30


def _conversion():
    """[{id, nombre, tramo}] de Conversión con las agregadas. Se guarda 30 s: se pide por cada lead de la bandeja."""
    if _CACHE['fases'] is None or time.monotonic() - _CACHE['en'] > _VIDA_S:
        from app.automatizaciones import embudos  # embudos importa este módulo
        _CACHE['fases'] = embudos.fases_de(embudos.conversion())
        _CACHE['en'] = time.monotonic()
    return _CACHE['fases']


def olvidar():
    """Al cambiar las etapas de Conversión: la próxima lectura va a la base."""
    _CACHE['fases'] = None


def lista():
    """[{id, nombre, tramo, base}] de Conversión, sin las salidas."""
    return [dict(f) for f in _conversion()]


def orden():
    """Los ids del embudo de Conversión, en orden, con las agregadas."""
    return tuple(f['id'] for f in _conversion())


def todas():
    """Las de Conversión (con las agregadas) y las salidas."""
    return orden() + SALIDAS


def nombre(fase):
    return next((f['nombre'] for f in _conversion() if f['id'] == fase), None) or NOMBRES.get(fase, fase)


def del_reporte(fase):
    """La columna del reporte de la fase: la de siempre, o la propia si es agregada (None si no es de Conversión)."""
    if fase in DEL_REPORTE:
        return DEL_REPORTE[fase]
    return fase if fase in orden() else None


def columnas_reporte():
    """[{k, n}] del embudo del reporte, en el orden del embudo: dolor, oferta, link y las agregadas donde caen.
    Los follow-ups son estas más Entrantes (adelante)."""
    salida, vistas = [], set()
    for f in _conversion():
        k = del_reporte(f['id'])
        if k in ('entrantes', 'agenda') or k in vistas:
            continue
        vistas.add(k)
        salida.append({'k': k, 'n': _COLUMNAS_BASE.get(k) or f['nombre']})
    return salida


def extras_reporte():
    """Las columnas del reporte que son etapas agregadas."""
    return [c for c in columnas_reporte() if c['k'] not in _COLUMNAS_BASE]


def derivada(avance):
    """La fase que dice lo que pasó: agendó → Confirmación; link enviado → Link; habló el equipo → Conexión."""
    etapas = avance.get('etapas') or {}
    if etapas.get('agenda') == 'completada':
        return 'confirmacion'
    if etapas.get('agenda') == 'progreso':
        return 'link'
    return 'conexion' if etapas.get('manual') not in (None, 'pendiente') else 'apertura'


def efectiva(contacto, avance):
    """La marcada, salvo que lo que pasó vaya más adelante. Las salidas (No lead, In-abrible) mandan."""
    sugerida = derivada(avance)
    if contacto.fase in SALIDAS:
        return contacto.fase
    if getattr(contacto, 'embudo_id', None):  # otro embudo (ADR-W204): su fase es la marcada
        return contacto.fase or sugerida
    embudo = orden()
    if contacto.fase not in embudo:
        return sugerida
    return max(contacto.fase, sugerida, key=embudo.index)


# Las fases que salen solas de lo que pasó (`derivada`): para ellas no alcanza con la marcada.
_DERIVADAS = ('apertura', 'conexion', 'confirmacion')


def candidatas(consulta, pedidas):
    """Acota la consulta de la bandeja a las que pueden estar en esas fases (Ops y Ventas, 14/12/2026: «si se elige una
    etapa, que traiga a todos los de esa etapa»). La fase efectiva se calcula después; esto solo evita calcularla para
    todos. Una marcada en la fase cuenta; Link también por la sub-etapa vieja (el link enviado). Apertura, Conexión y
    Confirmación salen de lo que pasó: con alguna de ellas solo se descartan las salidas que no se pidieron."""
    if set(pedidas) & set(_DERIVADAS):
        fuera = [f for f in SALIDAS if f not in pedidas]
        return consulta.filter(db.or_(IgContacto.fase.is_(None), IgContacto.fase.notin_(fuera))) if fuera else consulta
    condicion = IgContacto.fase.in_(list(pedidas))
    if 'link' in pedidas:
        condicion = db.or_(condicion, IgContacto.etapa == 'link')
    return consulta.filter(condicion)


def canal(contacto, asignado):
    """El marcado o, sin marcar: entró por una campaña paga → Anuncios; si no (también una historia, campaña
    orgánica: ADR-W464), Inbound."""
    if contacto.canal in CANALES:
        return contacto.canal
    asignado = asignado or {}
    return 'anuncios' if asignado.get('campana') and not asignado.get('organica') else 'inbound'


def mover(contacto, fase, usuario_id, desde=None):
    """Marca la fase, deja el cambio en el historial y acomoda la sub-etapa vieja."""
    db.session.add(IgFase(contacto_id=contacto.id, fase=fase, desde=desde, user_id=usuario_id))
    contacto.fase = fase
    contacto.etapa = _SUBETAPA.get(fase, 'conversando' if fase in orden() else contacto.etapa)


def cerradas(contactos):
    """Los ids marcados No lead o In-abrible que no volvieron a escribir desde que se los marcó. Si el lead
    escribe de nuevo, vuelve a la bandeja (puede haber cambiado de idea)."""
    salidos = [c for c in contactos if c.fase in SALIDAS]
    if not salidos:
        return set()
    marcas = dict(db.session.query(IgFase.contacto_id, db.func.max(IgFase.en))
                  .filter(IgFase.contacto_id.in_([c.id for c in salidos]), IgFase.fase.in_(SALIDAS))
                  .group_by(IgFase.contacto_id).all())
    return {c.id for c in salidos
            if not (c.ultimo_entrante_en and marcas.get(c.id) and c.ultimo_entrante_en > marcas[c.id])}


def historial(contacto_id, limite=30):
    filas = (IgFase.query.filter_by(contacto_id=contacto_id).order_by(IgFase.en.desc(), IgFase.id.desc())
             .limit(limite).all())
    return [{'fase': f.fase, 'desde': f.desde, 'por': f.usuario.username if f.usuario else None,
             'en': f.en.isoformat() + 'Z'} for f in filas]
