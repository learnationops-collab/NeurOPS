"""Las piezas orgánicas de Learnation Marketing para Marketing › Stories (ADR-W608).

En LM (la app de Mario, `marketing_app`), una pieza de la app «Orgánico» es una secuencia de stories: un documento de
`creativos` con `app: organico`, sus bloques (`bodyBloques`, uno por story), lo que se ve en cada una (`bodyActing`)
y sus criterios (ángulo, recurso, formato…). Acá solo se lee: lo escribe LM. La keyword sale del texto («Respondé
GANAS»), la misma que después llega en las respuestas.
"""
import html
import re

from app.models import MarketingAppDoc
from app.models.marketing import clave_de_palabra

KEYWORD = re.compile(r'Respond[eé]\s+([A-ZÁÉÍÓÚÑ]{3,})')
ETIQUETA = re.compile(r'<[^>]+>')
SALTO = re.compile(r'<\s*(br|/div|/p)\s*/?>', re.IGNORECASE)


def _texto(valor):
    """El texto plano de un bloque de LM (guarda HTML del editor: <div>, <br>, <strong>)."""
    plano = ETIQUETA.sub('', SALTO.sub('\n', valor or ''))
    return re.sub(r'\n{3,}', '\n\n', html.unescape(plano)).strip()


def _keyword(datos):
    # La elegida al publicar en Marketing › Producción manda; si no hay, la del texto («Respondé GANAS»).
    if clave_de_palabra(datos.get('kw') or ''):
        return clave_de_palabra(datos['kw'])
    m = KEYWORD.search(_texto(datos.get('body')) or ' '.join(_texto(b) for b in datos.get('bodyBloques') or []))
    return clave_de_palabra(m.group(1)) if m else None


def _organicos():
    filas = MarketingAppDoc.query.filter_by(collection='creativos').all()
    return [f for f in filas if isinstance(f.data, dict) and f.data.get('app') == 'organico' and not f.data.get('borrado')]


def _etiquetas():
    """{criterio: (nombre, {valor: rótulo})} de los criterios de LM."""
    salida = {}
    for f in MarketingAppDoc.query.filter_by(collection='criterios').all():
        d = f.data if isinstance(f.data, dict) else {}
        salida[f.doc_id] = (d.get('nombre') or f.doc_id, {v.get('id'): v.get('label') for v in d.get('valores') or []})
    return salida


def resumen(fila):
    d = fila.data
    return {'id': fila.doc_id, 'nombre': d.get('nombre') or 'Sin nombre', 'estado': d.get('estado'),
            'formato': (d.get('criterios') or {}).get('formato'), 'keyword': _keyword(d)}


def lista():
    """Las piezas orgánicas, las de formato story primero."""
    piezas = [resumen(f) for f in _organicos()]
    return sorted(piezas, key=lambda p: (p['formato'] != 'story', p['nombre'].lower()))


def por_keyword():
    """{clave: id de la pieza}: para sugerir la pieza de un día por la keyword que respondieron."""
    return {p['keyword']: p['id'] for p in lista() if p['keyword']}


def detalle(creativo_id):
    """La pieza con sus criterios legibles y el texto de cada story, o None si ya no está en LM."""
    fila = next((f for f in _organicos() if f.doc_id == creativo_id), None)
    if not fila:
        return None
    d, etiquetas = fila.data, _etiquetas()
    criterios = []
    for clave, valor in (d.get('criterios') or {}).items():
        if not valor:
            continue
        nombre, rotulos = etiquetas.get(clave, (clave.capitalize(), {}))
        valores = valor if isinstance(valor, list) else [valor]
        criterios.append({'nombre': nombre, 'valor': ', '.join(rotulos.get(v, str(v)) for v in valores)})
    acting = d.get('bodyActing') or []
    bloques = [{'texto': _texto(b), 'se_ve': _texto(acting[i]) if i < len(acting) else ''}
               for i, b in enumerate(d.get('bodyBloques') or [])]
    return {**resumen(fila), 'criterios': criterios, 'bloques': bloques}
