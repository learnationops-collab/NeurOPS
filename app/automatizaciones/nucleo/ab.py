"""Variantes A/B de un mensaje (ADR-W628, mockup flujos v4): el mismo paso con otro texto, para ver cuál contesta más.

Un mensaje guarda en `variantes_ab` las otras versiones: [{id: 'b'|'c', textos: [...], peso: 1-99, desde: ISO}]. Solo
cambia el texto (una entrada por cada parte de texto del mensaje, en su orden): los botones, las esperas y el camino
son los mismos, así nadie se mueve de recorrido. La A es el contenido del mensaje y se lleva lo que queda del 100 %.
A quién le toca cuál sale de su id y del paso (siempre la misma para la misma persona), sin guardar nada antes.
Lógica pura.
"""
import copy
import hashlib

IDS = ('b', 'c')


def _partes(nodo):
    return [c for c in nodo.get('contenido') or [] if c.get('tipo') == 'texto']


def de(nodo):
    return nodo.get('variantes_ab') or []


def elegir(nodo, contacto_id):
    """(el nodo a mandar, la variante: 'b', 'c' o None si es la A)."""
    variantes = de(nodo)
    if not variantes:
        return nodo, None
    punto = int(hashlib.sha1(f'{contacto_id}:{nodo.get("id")}'.encode()).hexdigest(), 16) % 100
    acumulado = 0
    for v in variantes:
        acumulado += v.get('peso') or 0
        if punto < acumulado:
            copia = copy.deepcopy(nodo)
            for parte, texto in zip(_partes(copia), v.get('textos') or []):
                parte['texto'] = texto
            return copia, v['id']
    return nodo, None


def errores(nodo, largo):
    """Lo que está mal en las variantes de un mensaje, para la validación del grafo."""
    variantes = de(nodo)
    if not variantes:
        return []
    nid, salida = nodo.get('id'), []
    if not isinstance(variantes, list) or len(variantes) > len(IDS):
        return [f'Nodo {nid}: hasta {len(IDS) + 1} variantes (A, B y C)']
    ids = [v.get('id') for v in variantes if isinstance(v, dict)]
    if len(ids) != len(variantes) or len(set(ids)) != len(ids) or not set(ids) <= set(IDS):
        salida.append(f'Nodo {nid}: las variantes se llaman b y c, sin repetir')
    partes = len(_partes(nodo))
    pesos = 0
    for v in variantes:
        if not isinstance(v, dict):
            continue
        peso = v.get('peso')
        if isinstance(peso, bool) or not isinstance(peso, int) or not 1 <= peso <= 99:
            salida.append(f'Nodo {nid}: cada variante va del 1 al 99 %')
        else:
            pesos += peso
        textos = v.get('textos')
        if not isinstance(textos, list) or len(textos) != partes or not all(isinstance(t, str) and t.strip() for t in textos):
            salida.append(f'Nodo {nid}: la variante {str(v.get("id")).upper()} necesita un texto por cada parte del mensaje')
        elif any(len(t) > largo for t in textos):
            salida.append(f'Nodo {nid}: un texto de la variante {str(v.get("id")).upper()} supera los {largo} caracteres')
    if pesos > 99:
        salida.append(f'Nodo {nid}: a la variante A le tiene que quedar al menos el 1 %')
    return salida
