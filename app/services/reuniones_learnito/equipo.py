"""Quiénes son el equipo para Learnito: la gente de Leadership (las tareas viven ahí), con nombre, email y puesto.

Se pide a /rapido/opciones a nombre de alguien del equipo (la lista trae a todos menos a quien pregunta, así que
se completa con una segunda consulta). Caché en memoria de una hora.
"""
import logging
import os
import time

from app.services.notas_meet import parseo
from app.services.reuniones_learnito import leadership

logger = logging.getLogger(__name__)

_CACHE = {'at': 0, 'gente': None}
VIGENCIA_S = 3600


def _semillas(extra=()):
    base = [e.strip().lower() for e in os.environ.get('REUNIONES_LEARNITO_EMAILS', '').split(',') if e.strip()]
    return list(dict.fromkeys([*base, *[e.lower() for e in extra if e]]))


def gente(semillas=()):
    """[{email, nombre, puesto}] o [] si Leadership no responde."""
    if _CACHE['gente'] and time.time() - _CACHE['at'] < VIGENCIA_S:
        return _CACHE['gente']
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
    return lista


def nombre(email, lista=None):
    for p in lista or gente():
        if p['email'] == (email or '').lower():
            return p['nombre']
    return (email or '').split('@')[0].capitalize() or '—'


def participantes(nota, lista):
    """Los del equipo que estuvieron: los emails de la cabecera del Doc que son de Leadership."""
    emails = {p['email'] for p in lista}
    cabecera = parseo.invitados(nota.content or '')
    return [e for e in cabecera if e in emails]
