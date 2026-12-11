"""Quiénes son el equipo para Learnito: la gente de Leadership (las tareas viven ahí), con nombre, email y puesto.

Se pide a /rapido/opciones a nombre de alguien del equipo (la lista trae a todos menos a quien pregunta, así que
se completa con una segunda consulta). Caché en memoria de una hora.
Un invitado que es usuario activo de Work y no está en Leadership se consulta a su nombre: con un pase de Work,
Leadership le abre la cuenta (como el ingreso). Los invitados de afuera (alumnos, candidatos) no se consultan.
"""
import logging
import os
import time

from app.services.notas_meet import parseo
from app.services.reuniones_learnito import leadership

logger = logging.getLogger(__name__)

_CACHE = {'at': 0, 'gente': None}
VIGENCIA_S = 3600


def _de_work(emails):
    """{email: nombre} de los que son usuarios activos de Work."""
    from sqlalchemy import func

    from app.models import User
    emails = [e.lower() for e in emails if e]
    if not emails:
        return {}
    filas = User.query.filter(func.lower(User.email).in_(emails), User.is_active.is_(True)).all()
    return {u.email.lower(): u.username or u.email for u in filas}


def _semillas(extra=()):
    base = [e.strip().lower() for e in os.environ.get('REUNIONES_LEARNITO_EMAILS', '').split(',') if e.strip()]
    return list(dict.fromkeys([*base, *_de_work(extra)]))


def gente(semillas=()):
    """[{email, nombre, puesto}] o [] si Leadership no responde."""
    if _CACHE['gente'] and time.time() - _CACHE['at'] < VIGENCIA_S:
        return _sumar_de_work(_CACHE['gente'], semillas)
    por_email = {}
    consultados = []
    for email in _semillas(semillas):
        try:
            datos = leadership.opciones(email)
        except leadership.LeadershipError as e:
            logger.warning(f'[REUNIONES] opciones como {email}: {e}')
            continue
        consultados.append(email)
        for p in datos.get('personas') or []:
            if p.get('email'):
                por_email[p['email'].lower()] = {'email': p['email'].lower(), 'nombre': p.get('nombre') or p['email'],
                                                 'puesto': p.get('puesto')}
        if len(consultados) >= 2 or (consultados and all(c in por_email for c in consultados)):
            break
    for email in consultados:
        por_email.setdefault(email, {'email': email, 'nombre': email.split('@')[0].capitalize(), 'puesto': None})
    lista = sorted(por_email.values(), key=lambda p: p['nombre'])
    if lista:
        _CACHE.update(at=time.time(), gente=lista)
    return _sumar_de_work(lista, semillas) if lista else lista


def _sumar_de_work(lista, semillas):
    """Los invitados de Work que Leadership todavía no tiene: consultar a su nombre les abre la cuenta."""
    conocidos = {p['email'] for p in lista}
    faltan = {e: n for e, n in _de_work(semillas).items() if not _del_equipo(e, conocidos)}
    for email, nombre_work in faltan.items():
        try:
            leadership.opciones(email)
        except leadership.LeadershipError as e:
            logger.warning(f'[REUNIONES] no se abrió la cuenta de {email} en Leadership: {e}')
            continue
        lista = sorted([*lista, {'email': email, 'nombre': nombre_work, 'puesto': None}], key=lambda p: p['nombre'])
        _CACHE.update(at=time.time(), gente=lista)
    return lista


def nombre(email, lista=None):
    for p in lista or gente():
        if p['email'] == (email or '').lower():
            return p['nombre']
    return (email or '').split('@')[0].capitalize() or '—'


def participantes(nota, lista):
    """Los del equipo que estuvieron: los emails de la cabecera del Doc que son de Leadership."""
    emails = {p['email'] for p in lista}
    presentes = []
    for e in parseo.invitados(nota.content or ''):
        e = _del_equipo(e, emails)
        if e and e not in presentes:
            presentes.append(e)
    return presentes


# Los dos dominios propios son la misma persona: el calendario invita con uno y Leadership guarda el otro.
DOMINIOS_PROPIOS = ('@thelearnation.com', '@neurocogniciones.com')


def _del_equipo(email, emails):
    if email in emails:
        return email
    local, _, dominio = email.partition('@')
    if f'@{dominio}' in DOMINIOS_PROPIOS:
        return next((f'{local}{d}' for d in DOMINIOS_PROPIOS if f'{local}{d}' in emails), None)
    return None
