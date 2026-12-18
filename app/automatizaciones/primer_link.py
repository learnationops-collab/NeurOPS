"""Cuándo se le mandó el link de agenda a una conversación (17/12/2026, Eli y Pau).

Antes el link contaba el día en que la conversación pasaba a Link (`ig_fases`): un «Adelantar» de más contaba un
link que no salió, una conversación movida la noche anterior contaba el día equivocado y una que recibió el link sin
moverse no contaba (Eli, 12, 14 y 16/12: 2, 3 y 3 contra 1, 5 y 4 mandados).

Ahora: el primer mensaje del equipo con un link de la página de reserva (`/agendas-v2/agenda/`), salga del Inbox o
de la app de Instagram. Sin ese mensaje (un link pegado en otro lado), el primer paso a Link, como antes. Cuenta una
sola vez: un link que se vuelve a mandar no suma otra vez. El bot no cuenta (sus avisos de agenda no son el link).

Además, mandar el link pasa la conversación a Link si estaba antes (`al_salir`).
"""
import logging

from app import db
from app.automatizaciones import fases
from app.automatizaciones.modelos import IgFase, IgMensaje
from app.models.inbox_work import EVENT, Note
from app.models.tag import TARGET_IG_CONTACT

logger = logging.getLogger(__name__)

RUTA = '/agendas-v2/agenda/'
_ANTES_DE_LINK = fases.EMBUDO[:fases.EMBUDO.index('link')]


def tiene_link(texto):
    return bool(texto) and RUTA in texto


def _con_link():
    return db.and_(IgMensaje.direccion == IgMensaje.SALIENTE, IgMensaje.origen != IgMensaje.MOTOR,
                   IgMensaje.texto.contains(RUTA))


def momentos(ids):
    """{contacto_id: primera vez que se le mandó el link (UTC naive)}; sin link, no está."""
    ids = list(set(ids))
    salida = {}
    for tanda in (ids[i:i + 1000] for i in range(0, len(ids), 1000)):
        salida.update(db.session.query(IgMensaje.contacto_id, db.func.min(IgMensaje.enviado_en))
                      .filter(IgMensaje.contacto_id.in_(tanda), _con_link()).group_by(IgMensaje.contacto_id).all())
        faltan = [i for i in tanda if i not in salida]
        if faltan:
            salida.update(db.session.query(IgFase.contacto_id, db.func.min(IgFase.en))
                          .filter(IgFase.contacto_id.in_(faltan), IgFase.fase == 'link').group_by(IgFase.contacto_id).all())
    return salida


def del_periodo(desde, hasta):
    """{contacto_id: momento} de las que recibieron el link por primera vez entre `desde` y `hasta`."""
    candidatas = {i for (i,) in db.session.query(IgMensaje.contacto_id).filter(
        _con_link(), IgMensaje.enviado_en >= desde, IgMensaje.enviado_en <= hasta).distinct()}
    candidatas |= {i for (i,) in db.session.query(IgFase.contacto_id).filter(
        IgFase.fase == 'link', IgFase.en >= desde, IgFase.en <= hasta).distinct()}
    return {cid: en for cid, en in momentos(candidatas).items() if desde <= en <= hasta}


def al_salir(contacto, texto, autor_id=None):
    """Salió un mensaje del equipo: si lleva el link de agenda y la conversación está antes de Link, pasa a Link.
    No toca las salidas (No lead, In-abrible) ni las de otro embudo (ADR-W204). Nunca frena el envío."""
    try:
        if not tiene_link(texto) or getattr(contacto, 'embudo_id', None):
            return
        if contacto.fase is not None and contacto.fase not in _ANTES_DE_LINK:
            return
        fases.mover(contacto, 'link', autor_id, contacto.fase)
        db.session.add(Note(target_type=TARGET_IG_CONTACT, target_id=str(contacto.id), kind=EVENT,
                            body='Fase: Link (le mandaron el link de agenda)'))
    except Exception as e:
        logger.error(f'primer_link {getattr(contacto, "id", None)}: {e}')
