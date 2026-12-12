"""Aviso de nota interna del Inbox (bug #36): la nota llega a la campanita de quien tiene que leerla.

Destinatarios: el setter asignado a la conversación, cada @usuario nombrado en la nota y el autor de la
última nota anterior de otra persona (para que una respuesta le llegue a quien preguntó). Nunca quien escribe.
"""
import logging
import re
import unicodedata

from app.models import User
from app.models.inbox_work import NOTE, Note
from app.models.tag import TARGET_IG_CONTACT
from app.services import avisos_service

logger = logging.getLogger(__name__)
MENCION = re.compile(r'@([\w.\-]+)', re.UNICODE)


def _plano(s):
    """«@Elías» y el usuario «Elias» son el mismo: sin tildes ni mayúsculas."""
    return ''.join(c for c in unicodedata.normalize('NFD', s or '') if not unicodedata.combining(c)).lower()


def _mencionados(texto):
    nombres = {_plano(m).rstrip('.-') for m in MENCION.findall(texto)}
    if not nombres:
        return set()
    return {u.id for u in User.query.filter(User.is_active.is_(True)) if _plano(u.username) in nombres}


def _ultimo_que_escribio(contacto_id, autor_id, nota_id):
    previa = (Note.query.filter(Note.target_type == TARGET_IG_CONTACT, Note.target_id == str(contacto_id),
                                Note.kind == NOTE, Note.created_by.isnot(None), Note.created_by != autor_id,
                                Note.id != nota_id)
              .order_by(Note.id.desc()).first())
    return previa.created_by if previa else None


def avisar(contacto, nota, autor):
    """Crea el aviso sin commit (va en la transacción de la nota)."""
    ids = _mencionados(nota.body) | {contacto.setter_id, _ultimo_que_escribio(contacto.id, autor.id, nota.id)}
    ids = sorted(i for i in ids if i and i != autor.id)
    if not ids:
        return None
    quien = contacto.nombre or (f'@{contacto.username}' if contacto.username else 'un lead')
    return avisos_service.avisar('nota', 'grupo', ids, f'Nota interna sobre {quien}', f'{autor.username}: {nota.body}',
                                 origen='inbox', origen_id=contacto.id)
