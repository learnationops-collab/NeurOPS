"""Revisión de un flujo antes de publicar (ADR-W299): lo que el editor muestra en «Publicar».

Cada chequeo es {id, titulo, problemas: [{nodo, nivel, texto}]}. `nivel` es 'error' (no se puede publicar:
lo mismo que rechaza `grafo.validar` o una palabra que ya usa otra campaña) o 'aviso' (se puede publicar
igual, pero algo va a salir distinto de lo que se espera). `nodo` es el id del paso, o None si es del flujo.
"""
import re

from app.automatizaciones import campanas
from app.automatizaciones.modelos import AutCampana, ahora
from app.automatizaciones.motor import SETTER, SIGUE
from app.automatizaciones.nucleo import grafo as g

_VARIABLE = re.compile(r'\{\{\s*([\w.]+)\s*\}\}')
# Las que el motor llena solo, sin que un paso las pida.
CONOCIDAS = {'nombre', 'usuario', SETTER, SIGUE}


def _textos(nodo):
    return [c.get('texto') or '' for c in nodo.get('contenido') or [] if c.get('tipo') == 'texto']


def _guardadas(grafo):
    """Las variables que guarda algún paso del flujo (respuesta libre o acción «variable»)."""
    nombres = set()
    for n in grafo.get('nodos') or []:
        if (n.get('espera') or {}).get('guardar_en'):
            nombres.add(n['espera']['guardar_en'])
        for a in n.get('acciones') or []:
            if a.get('tipo') == 'variable' and a.get('campo'):
                nombres.add(a['campo'])
    return nombres


def _alcanzables(grafo):
    por_id, vistos = g.nodos_por_id(grafo), set()
    pendientes = [grafo.get('inicio')]
    while pendientes:
        nid = pendientes.pop()
        if nid in vistos or nid not in por_id:
            continue
        vistos.add(nid)
        pendientes += [c.get('hacia') for c in grafo.get('conexiones') or [] if c.get('desde') == nid]
    return vistos


def _sin_seguir(grafo):
    """Botones sueltos al lado de otros conectados: parece un olvido. Una salida suelta termina el flujo (sigue el
    setter), y eso es normal cuando ninguna de la misma pregunta sigue; por eso solo se avisa si se mezclan."""
    conectadas = {(c.get('desde'), c.get('salida')) for c in grafo.get('conexiones') or []}
    problemas = []
    for n in grafo.get('nodos') or []:
        botones = (n.get('botones') or []) if n.get('tipo') == 'mensaje' else []
        sueltos = [b for b in botones if (n.get('id'), b.get('id')) not in conectadas]
        if sueltos and len(sueltos) < len(botones):
            nombres = ', '.join(f'«{b.get("titulo") or "Botón"}»' for b in sueltos)
            problemas.append({'nodo': n.get('id'), 'nivel': 'aviso',
                              'texto': f'{nombres} no lleva a ningún paso: quien lo toca termina el flujo, y los otros botones sí siguen.'})
    return problemas


def _variables(grafo):
    validas = CONOCIDAS | _guardadas(grafo)
    problemas = []
    for n in grafo.get('nodos') or []:
        faltan = sorted({v for t in _textos(n) for v in _VARIABLE.findall(t)} - validas)
        if faltan:
            problemas.append({'nodo': n.get('id'), 'nivel': 'aviso',
                              'texto': f'Usa {", ".join("{{" + v + "}}" for v in faltan)}, que ningún paso guarda: '
                                       'si el lead no lo tiene, sale vacío.'})
    return problemas


def _palabras(flujo, momento):
    """Palabras de las campañas del flujo que otra campaña vigente en las mismas fechas también usa."""
    problemas = []
    for c in AutCampana.query.filter_by(flujo_id=flujo.id).all():
        if c.hasta and c.hasta < momento:
            continue
        claves = {p.clave for p in c.palabras}
        for clave, otra in campanas.conflictos(claves, c.desde, c.hasta, excluir_id=c.id):
            problemas.append({'nodo': None, 'nivel': 'error',
                              'texto': f'{clave} está en «{c.nombre}» y también en «{otra.nombre}».'})
    return problemas


def _entrada(flujo, momento):
    if any(campanas.vigente(c, momento) for c in AutCampana.query.filter_by(flujo_id=flujo.id).all()):
        return []
    return [{'nodo': None, 'nivel': 'aviso',
             'texto': 'Ninguna campaña vigente apunta a este flujo: solo entra quien escriba la palabra de prueba.'}]


def revisar(flujo, momento=None):
    momento = momento or ahora()
    grafo = flujo.grafo or {}
    alcanzables = _alcanzables(grafo)
    chequeos = [
        ('publicable', 'El flujo se puede publicar', [{'nodo': None, 'nivel': 'error', 'texto': e} for e in g.validar(grafo)]),
        ('entrada', 'Hay por dónde entrar', _entrada(flujo, momento)),
        ('palabras', 'Palabras clave sin choque con otras campañas', _palabras(flujo, momento)),
        ('sin_seguir', 'Los botones de una misma pregunta siguen todos', _sin_seguir(grafo)),
        ('alcanzables', 'Todos los pasos tienen cómo llegar',
         [{'nodo': n.get('id'), 'nivel': 'aviso', 'texto': 'Ningún paso lleva hasta acá.'}
          for n in grafo.get('nodos') or [] if n.get('id') not in alcanzables]),
        ('variables', 'Las variables existen', _variables(grafo)),
    ]
    return [{'id': i, 'titulo': t, 'problemas': p} for i, t, p in chequeos]
