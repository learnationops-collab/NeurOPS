"""Buscar personas por lo que se escribe (el buscador del espacio del closer, «Buscar lead»): sin distinguir
tildes ni mayúsculas, por partes del nombre en cualquier orden («stefy gar» encuentra a «Stefy García»).
Mira el cliente, su persona, todos sus datos (`PersonIdentity`) y el perfil de su conversación de Instagram,
que es donde suele estar el apodo («Stefy») cuando el nombre cargado es otro.

Con `replace` encadenados y no `translate`: SQLite (los tests) no tiene `translate`, y su `lower` no baja las
mayúsculas con tilde, por eso van las dos."""
import unicodedata

from sqlalchemy import and_, or_, select

from app import db
from app.models import Client, Person, PersonIdentity
from app.models.person import Conversation

_TILDES = {'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u', 'ü': 'u', 'ñ': 'n',
           'Á': 'a', 'É': 'e', 'Í': 'i', 'Ó': 'o', 'Ú': 'u', 'Ü': 'u', 'Ñ': 'n',
           'à': 'a', 'è': 'e', 'ì': 'i', 'ò': 'o', 'ù': 'u', 'À': 'a', 'È': 'e', 'Ì': 'i', 'Ò': 'o', 'Ù': 'u'}


def plano(texto):
    """El texto sin tildes y en minúsculas."""
    return ''.join(c for c in unicodedata.normalize('NFD', str(texto or '').lower()) if not unicodedata.combining(c))


def _columna(col):
    expr = db.func.lower(col)
    for con, sin in _TILDES.items():
        expr = db.func.replace(expr, con, sin)
    return expr


def palabras(texto):
    """Las partes de lo buscado, sin tildes ni «@» (un instagram se escribe con o sin él)."""
    return [p for p in plano(texto).replace('@', ' ').split() if p]


def coincide(columnas, texto):
    """Cada palabra está en alguna de las columnas. None si no hay nada que buscar."""
    partes = palabras(texto)
    if not partes:
        return None
    return and_(*[or_(*[_columna(c).like(f'%{p}%') for c in columnas]) for p in partes])


def personas(texto):
    """Subconsulta con el uuid de las personas que coinciden por nombre, datos o perfil de Instagram."""
    de_persona = select(Person.uuid).where(coincide([Person.full_name, Person.email, Person.instagram, Person.phone], texto))
    # Un dato suelto (un mail o instagram secundario) se busca entero: no tiene «partes».
    de_identidad = select(PersonIdentity.person_uuid).where(
        PersonIdentity.retired_at.is_(None), _columna(PersonIdentity.value).like(f"%{' '.join(palabras(texto))}%"))
    de_conversacion = select(Conversation.person_uuid).where(
        Conversation.person_uuid.isnot(None), coincide([Conversation.name, Conversation.ig], texto))
    return de_persona.union(de_identidad, de_conversacion)


def filtro_clientes(texto):
    """La condición de los clientes que coinciden con lo buscado, o None si no hay nada que buscar."""
    propios = coincide([Client.full_name, Client.email, Client.instagram, Client.phone], texto)
    if propios is None:
        return None
    return or_(propios, Client.person_uuid.in_(personas(texto)))
