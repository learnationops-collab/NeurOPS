"""Texto plano y parámetros que el motor saca de la frase sin IA: fecha, días, período, programa, cantidad y nombre."""
import re
import unicodedata
from datetime import timedelta

from app.services.user_time_service import hoy_del_usuario

MENCION = re.compile(r'@\[([^\],]+),\s*(?:id|equipo)\s*\d+\]')


def plano(texto):
    """Minúsculas, sin tildes ni signos, las menciones como su nombre y los espacios de a uno."""
    t = MENCION.sub(lambda m: m.group(1), texto or '')
    t = unicodedata.normalize('NFKD', t)
    t = ''.join(c for c in t if not unicodedata.combining(c)).casefold()
    t = re.sub(r'[^\w/@ ]+', ' ', t)
    return re.sub(r'\s+', ' ', t).strip()


def mencion(texto):
    """El nombre del primer cliente nombrado con @, o None."""
    m = MENCION.search(texto or '')
    return m.group(1).strip() if m else None


def mencion_id(texto):
    """El id de Work del primer cliente nombrado con @[Nombre, id N], o None."""
    m = re.search(r'@\[[^\],]+,\s*id\s*(\d+)\]', texto or '')
    return int(m.group(1)) if m else None


def fecha(user, t):
    """AAAA-MM-DD si la frase dice otro día que hoy («mañana», «ayer», «el 3/12»); None es hoy."""
    hoy = hoy_del_usuario(user)
    if 'pasado manana' in t:
        return (hoy + timedelta(days=2)).isoformat()
    if 'manana' in t:
        return (hoy + timedelta(days=1)).isoformat()
    if 'ayer' in t:
        return (hoy - timedelta(days=1)).isoformat()
    m = re.search(r'\b(\d{1,2})/(\d{1,2})\b', t)
    if m:
        try:
            return hoy.replace(day=int(m.group(1)), month=int(m.group(2))).isoformat()
        except ValueError:
            return None
    return None


def dias(t, defecto):
    m = re.search(r'\b(\d{1,4}) ?dias?\b', t)
    if m:
        return int(m.group(1))
    for palabra, n in (('hoy', 1), ('semana', 7), ('quincena', 15), ('mes', 30), ('trimestre', 90), ('ano', 365)):
        if re.search(rf'\b{palabra}\b', t):
            return n
    return defecto


def periodo(t):
    for palabra, clave in (('dia', 'day'), ('semana', 'week'), ('mes', 'month'), ('trimestre', 'quarter'), ('ano', 'year')):
        if re.search(rf'\bpor {palabra}\b', t):
            return clave
    return None


def programa(original):
    """AL, RR o SI escritos en mayúsculas (en minúscula «si» es una palabra)."""
    m = re.search(r'\b(AL|RR|SI)\b', original or '')
    return m.group(1) if m else None


def cantidad(t, defecto):
    m = re.search(r'\b(\d{1,2})\b', t)
    return int(m.group(1)) if m else defecto


def nombre_despues(t, frases):
    """Lo que sigue a la frase que se reconoció («cuánto debe Juan Pérez» → «juan perez»)."""
    for f in frases:
        i = t.find(f)
        if i >= 0:
            resto = t[i + len(f):].strip()
            if len(resto) >= 2:
                return resto
    return None
