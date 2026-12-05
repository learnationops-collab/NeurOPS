"""Reconocer la capacidad de una frase sin IA, con el método del buscador de la Academia (GuideSearchService):
la frase del catálogo contenida en lo escrito vale 100; si no, coincidencia parecida por palabras (con errores de
tipeo). Desde UMBRAL se responde; entre CERCA y UMBRAL no se adivina: se ofrecen las más cercanas; abajo, al cerebro.
Lo que pide interpretar («por qué», «compará», «conviene») o una pregunta larga va directo al cerebro."""
import re
from difflib import SequenceMatcher

from app.services.learnito_motor.academia import FRASES_AVANCE, FRASES_MATERIAL, es_situacion
from app.services.learnito_motor.catalogo import CAPACIDADES, POR_CLAVE
from app.services.learnito_motor.metricas import detectar as detectar_metricas

# «Cargá estos pedidos: …» (ADR-W371): va antes que todo, porque una lista dictada es larga y puede decir «escribí».
CARGAR_PEDIDOS = re.compile(r'^(?:learnito\s+)?(?:carg|report|anot|registr)\w*\s+(?:est[eoa]s?\s+|un[oa]?s?\s+|mis\s+)?'
                            r'(?:pedidos?|errore?s?|bugs?|mejoras?|reportes?|problemas?)\b')
MIS_PEDIDOS = re.compile(r'\b(?:mis pedidos|mi pedido|mis reportes)\b')
UMBRAL = 65
CERCA = 35
MAX_PALABRAS = 12
INTERPRETAR = re.compile(r'\b(por que|porque|analiz\w*|compar\w*|conviene\w*|explic\w*|recomend\w*|deberia\w*|'
                         r'suger\w*|redact\w*|escrib\w*|ayudame|como hago|como le|que le digo|resum\w*|opinas?|'
                         r'tendencia|predec\w*|estrategia)\b')
VACIAS = {'de', 'la', 'el', 'los', 'las', 'me', 'que', 'a', 'en', 'y', 'o', 'un', 'una', 'con', 'para', 'del', 'al',
          'es', 'son', 'lo', 'le', 'se', 'su', 'sus', 'hay', 'cual', 'cuales', 'como', 'esta', 'este', 'por'}


def _palabras(t):
    return [w for w in t.split() if w not in VACIAS]


def _parecida(a, b):
    return a == b or (len(a) > 3 and len(b) > 3 and SequenceMatcher(None, a, b).ratio() >= 0.8)


def _puntaje(t, frase):
    if re.search(rf'(^|\s){re.escape(frase)}(\s|$)', t):
        return 100
    pf, pt = _palabras(frase), _palabras(t)
    if not pf or not pt:
        return 0
    iguales = sum(1 for w in pf if any(_parecida(w, x) for x in pt))
    return round(100 * 2 * iguales / (len(pf) + len(pt)))


def _entiende_por(cap, t):
    """Un «por closer» que la capacidad no sabe agrupar la deja afuera (sería otra pregunta)."""
    pedidos = set(re.findall(r'\bpor (\w+)', t)) - {'favor', 'ejemplo', 'ahora'}
    return pedidos <= set(cap.get('por') or ())


def reconocer(t):
    """{'tipo': 'barra' | 'frase' | 'cercanas' | 'cerebro', 'cap', 'puntaje', 'cercanas'} de un texto plano."""
    m = re.match(r'^/(\w+)', t)
    if m and m.group(1) in POR_CLAVE:
        return {'tipo': 'barra', 'cap': POR_CLAVE[m.group(1)], 'puntaje': 100}
    if CARGAR_PEDIDOS.search(t):
        return {'tipo': 'frase', 'cap': POR_CLAVE['cargar_pedidos'], 'puntaje': 100}
    if MIS_PEDIDOS.search(t) and len(t.split()) <= MAX_PALABRAS:
        return {'tipo': 'frase', 'cap': POR_CLAVE['mis_pedidos'], 'puntaje': 100}
    # Lo educativo va antes que «interpretar»: «qué le digo a alguien ansioso» es material, no una pregunta abierta.
    if any(f in t for f in FRASES_AVANCE):
        return {'tipo': 'frase', 'cap': POR_CLAVE['avance'], 'puntaje': 100}
    if es_situacion(t) or any(f in t for f in FRASES_MATERIAL):
        return {'tipo': 'frase', 'cap': POR_CLAVE['material'], 'puntaje': 100}
    if INTERPRETAR.search(t):
        return {'tipo': 'cerebro', 'puntaje': None}
    # Lo de cada uno va antes que las métricas: «asistencia de triage» es Triage, no el show up de los closers.
    # Marketing va antes que las métricas: «cac de setting» es de Marketing, no el CAC de los closers.
    for clave in ('sueldo', 'triage', 'reporte', 'programas', 'marketing', 'workshop'):
        if any(re.search(rf'(^|\s){re.escape(f)}(\s|$)', t) for f in POR_CLAVE[clave]['frases']):
            return {'tipo': 'frase', 'cap': POR_CLAVE[clave], 'puntaje': 100}
    # Un número del dashboard («mi show up de noviembre», «ranking de cash») sale con la cuenta de la pantalla.
    if detectar_metricas(t):
        return {'tipo': 'frase', 'cap': POR_CLAVE['metricas'], 'puntaje': 100}
    if len(t.split()) > MAX_PALABRAS:
        return {'tipo': 'cerebro', 'puntaje': None}
    puntajes = []
    for cap in CAPACIDADES:
        if not _entiende_por(cap, t):
            continue
        puntajes.append((max(_puntaje(t, f) for f in cap['frases']), cap))
    puntajes.sort(key=lambda x: -x[0])
    if not puntajes or puntajes[0][0] < CERCA:
        return {'tipo': 'cerebro', 'puntaje': puntajes[0][0] if puntajes else 0}
    mejor, cap = puntajes[0]
    if mejor >= UMBRAL:
        return {'tipo': 'frase', 'cap': cap, 'puntaje': mejor}
    return {'tipo': 'cercanas', 'puntaje': mejor, 'cercanas': [c for s, c in puntajes[:3] if s >= CERCA]}
