"""Un paso de la Guía que «pasa a la siguiente» mueve al lead cuando contesta, no cuando sale (ADR-W344).
Paula, 02/12/2026: mandar «Método» la pasaba a Dolor antes de que el lead respondiera."""
import logging

from app import db
from app.automatizaciones import embudos, fases, guia
from app.automatizaciones.modelos import IgMensaje
from app.models.inbox_work import EVENT, Note
from app.models.tag import TARGET_IG_CONTACT

logger = logging.getLogger(__name__)


def al_responder(contacto, entrante):
    """Si lo último que salió de la Guía antes de esta respuesta tiene `avanza` y el lead sigue en esa etapa,
    lo pasa a la siguiente del embudo. Solo la primera respuesta después del paso cuenta."""
    try:
        _avanzar(contacto, entrante)
    except Exception as e:  # nunca frena el registro del mensaje
        logger.error(f'guia_avance {contacto.id}: {e}')


def _avanzar(contacto, entrante):
    if entrante is None or (entrante.mid or '').startswith('comentario:'):
        return
    ultima = (IgMensaje.query.filter(IgMensaje.contacto_id == contacto.id, IgMensaje.direccion == IgMensaje.SALIENTE,
                                     IgMensaje.guia.isnot(None), IgMensaje.enviado_en <= entrante.enviado_en)
              .order_by(IgMensaje.enviado_en.desc()).first())
    if ultima is None:
        return
    antes = (IgMensaje.query.filter(IgMensaje.contacto_id == contacto.id, IgMensaje.direccion == IgMensaje.ENTRANTE,
                                    IgMensaje.id != entrante.id, IgMensaje.enviado_en > ultima.enviado_en,
                                    IgMensaje.enviado_en <= entrante.enviado_en).first())
    if antes is not None:
        return
    fase, paso_id, _ = ultima.guia.split(':')
    if contacto.fase != fase:
        return
    embudo = embudos.de_contacto(contacto)
    contenido = guia.vigente(embudo)[1] or {}
    pasos = (contenido.get('etapas') or {}).get(fase, {}).get('pasos') or []
    if not any(p.get('id') == paso_id and p.get('avanza') for p in pasos):
        return
    ids = [f['id'] for f in embudos.fases_de(embudo)]
    if fase not in ids or ids.index(fase) + 1 >= len(ids):
        return
    destino = ids[ids.index(fase) + 1]
    fases.mover(contacto, destino, None, fase)
    db.session.add(Note(target_type=TARGET_IG_CONTACT, target_id=str(contacto.id), kind=EVENT,
                        body=f'Fase: {fases.nombre(destino)} (contestó al paso de la Guía)'))
