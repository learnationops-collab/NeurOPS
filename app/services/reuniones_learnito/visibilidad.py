"""Quién ve qué de una reunión (ADR-W695): cada uno, solo lo suyo; lo de los demás y lo que quedó sin dueño, solo
quienes coordinan (Mario, Santi y Marlon) en las reuniones donde estuvieron.

Todo lo que muestra una reunión (la tarjeta del chat, la herramienta y los recordatorios) pasa por acá.
`REUNIONES_SUPERVISORES` (correos separados por coma) reemplaza la lista.
"""
import os

SUPERVISORES = ('mario@thelearnation.com', 'santiago@thelearnation.com', 'marlongarcia27948@gmail.com',
                'marlon@thelearnation.com')


def _canonico(email):
    """Los dos dominios propios son la misma persona (equipo.DOMINIOS_PROPIOS)."""
    email = (email or '').strip().lower()
    local, _, dominio = email.partition('@')
    return f'{local}@thelearnation.com' if dominio == 'neurocogniciones.com' else email


def misma(a, b):
    return bool(a and b) and _canonico(a) == _canonico(b)


def es_supervisor(email):
    lista = [e for e in os.environ.get('REUNIONES_SUPERVISORES', '').split(',') if e.strip()] or SUPERVISORES
    return any(misma(email, s) for s in lista)


def estuvo(a, email):
    return any(misma(p, email) for p in a.get('presentes') or [])


def ve_todo(nota, email):
    """Coordina y estuvo en la reunión. Un Loom lo ve todo el canal: alcanza con coordinar."""
    return es_supervisor(email) and (bool(nota.loom_id) or estuvo(nota.analysis or {}, email))


def ve_reunion(nota, email):
    """Si le corresponden el resumen, las notas y la grabación."""
    return bool(nota.loom_id) or estuvo(nota.analysis or {}, email)


def supervisor_de(presentes, preferido=None):
    """A quién se le pregunta lo que quedó sin dueño: `preferido` si coordina y estuvo, o el primero que coordina de
    los que estuvieron. None si no estuvo ninguno."""
    coordinan = [p for p in presentes or [] if es_supervisor(p)]
    return next((p for p in coordinan if misma(p, preferido)), coordinan[0] if coordinan else None)


def _sueltas_a_la_vista(a):
    """Una 1:1 con alguien de afuera (una clase, un onboarding) la revisa quien la dio, también lo que no tiene dueño;
    si en ella aparece alguien que coordina, no."""
    gente = [*(a.get('presentes') or []), *[t.get(c) for t in a.get('tareas') or [] for c in ('hace', 'pide')]]
    return not a.get('grupal') and not any(es_supervisor(e) for e in gente)


def para(nota, email, todo=None):
    """El análisis recortado a lo que puede ver `email` (los mismos dicts de tareas y preguntas, no copias). `todo`
    lo da entero (quien audita desde la herramienta)."""
    a = nota.analysis or {}
    if todo or ve_todo(nota, email):
        return a
    sueltas = estuvo(a, email) and _sueltas_a_la_vista(a)
    visto = {
        **a,
        'tareas': [t for t in a.get('tareas') or [] if misma(t.get('hace'), email) or (sueltas and not t.get('hace'))],
        'preguntas': [q for q in a.get('preguntas') or [] if misma(q.get('a'), email)],
        'avisos': [v for v in a.get('avisos') or [] if misma(v.get('a'), email)],
    }
    if not ve_reunion(nota, email):  # le quedó algo de una reunión donde no estuvo: solo eso
        visto.update(resumen='', decisiones=[], trabas=[])
    return visto
