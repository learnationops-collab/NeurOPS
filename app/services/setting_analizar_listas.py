"""Las listas de Setting › Analizar (ADR-W486): cada cifra abre lo que la suma, `{columnas, filas, resumen}` como
`fuentes_registros_service`, del que reusa las de leads, agendas, cobros y gasto. Suma las que son propias de esta vista:
las conversaciones nuevas (con o sin flujo), qué respondieron los descalificados, las agendas por país y por segmento.

`que`: entrantes | respondieron | sin_respuesta | conversando | pendientes | cualificados | descalificados | desc_apertura | desc_setter |
agendas | ventas | gasto | respuesta (valor = la clase) | conversaciones (valor = tipo, motivo o día) | pais (valor = código) |
segmento (valor = A…D, sin) | demora (valor = el tramo o `ventana`). `clave`: solo los de esa palabra clave.
"""
from datetime import timedelta

from app.services import fuentes_registros_service as registros
from app.services import paises_lectura, segmentos_marketing_service, setting_demora_service
from app.services import setting_analizar_conversaciones as conv
from app.services import setting_analizar_service as servicio

ESTADOS = {'cualificados': ('Calificado',), 'descalificados': ('Descalificado',), 'conversando': ('En conversación',),
           'sin_respuesta': ('Sin respuesta',), 'respondieron': ('Calificado', 'Descalificado', 'En conversación'),
           'pendientes': ('En conversación', 'Sin respuesta'),
           'entrantes': None}
DE_REGISTROS = {'agendas': 'agendas_alta', 'ventas': 'ventas', 'new_cash': 'new_cash', 'cash_total': 'cash_total', 'gasto': 'gasto',
                'desc_apertura': 'desc_apertura', 'desc_setter': 'desc_setter'}

_COLUMNAS_CONVERSACIONES = [
    {'key': 'persona', 'header': 'Persona', 'tipo': 'texto', 'ancho': 'minmax(160px,1.4fr)'},
    {'key': 'fecha', 'header': 'Escribió', 'tipo': 'fecha', 'ancho': '150px'},
    {'key': 'texto', 'header': 'Primer mensaje', 'tipo': 'texto', 'ancho': 'minmax(200px,2fr)'},
    {'key': 'tipo', 'header': 'Qué pasó', 'tipo': 'texto', 'ancho': 'minmax(150px,1fr)'},
    {'key': 'clave', 'header': 'Palabra clave', 'tipo': 'texto', 'ancho': 'minmax(110px,1fr)'},
    {'key': 'anuncio', 'header': 'Desde un anuncio', 'tipo': 'si_no', 'ancho': '130px', 'oculta': True},
]
_COLUMNA_RESPUESTA = [{'key': 'clase', 'header': 'Qué es', 'tipo': 'texto', 'ancho': 'minmax(130px,1fr)'},
                      {'key': 'respuesta', 'header': 'Respondió', 'tipo': 'texto', 'ancho': 'minmax(200px,2fr)'}]


def _leads(que, desde, hasta, clave):
    base = registros.registros('setting', 'leads', desde, hasta, clave=clave)
    estados = ESTADOS[que]
    filas = [f for f in base['filas'] if estados is None or f['estado'] in estados]
    return base['columnas'], filas


def _respuestas(desde, hasta, clave, clase):
    columnas, filas = _leads('descalificados', desde, hasta, clave)
    _tablero, entradas = servicio.datos_del_periodo(desde, hasta)
    resp = servicio.respuestas_del_periodo(entradas)
    salida = []
    for f in filas:
        lead, _sep, k = f['id'].partition('-')
        c, texto = resp.get((int(lead), None if k == 'sin' else k), ('No respondió', ''))
        if clase and c != clase:
            continue
        salida.append({**f, 'clase': c, 'respuesta': texto or '—'})
    return [columnas[0], *_COLUMNA_RESPUESTA, *columnas[1:]], salida


def _nombre(contacto):
    nombre, usuario = contacto or (None, None)
    return nombre or (f'@{usuario}' if usuario else 'Sin nombre')


def _conversaciones(desde, hasta, clave, valor):
    filas = conv.nuevas(desde, hasta)
    if valor in conv.SIN_FLUJO:
        filas = [c for c in filas if c['motivo'] == valor]
    elif valor in ('sin_flujo', 'anuncio', 'historia'):
        filas = [c for c in filas if c['tipo'] == valor]
    elif valor == 'sin_historia':
        filas = [c for c in filas if c['tipo'] != 'historia']
    elif valor:
        filas = [c for c in filas if c['dia'].isoformat() == valor]
    if clave:
        filas = [c for c in filas if c['clave'] == clave]
    nombres = conv.contactos({c['contacto_id'] for c in filas})
    rotulo = {**conv.CON_FLUJO, **conv.SIN_FLUJO}
    salida = [{
        'id': f"{c['contacto_id']}-{c['cuando'].isoformat()}",
        'persona': _nombre(nombres.get(c['contacto_id'])),
        'fecha': c['cuando'].isoformat(), 'texto': c['texto'] or '[adjunto]',
        'tipo': rotulo[c['motivo'] or c['tipo']], 'clave': c['clave'] or '—', 'anuncio': 'Sí' if c['anuncio_id'] else 'No',
    } for c in filas]
    salida.sort(key=lambda f: f['fecha'], reverse=True)
    return _COLUMNAS_CONVERSACIONES, salida


def _pais(desde, hasta, clave, valor):
    tablero, _entradas = servicio.datos_del_periodo(desde, hasta)
    ids = [i for f in tablero['filas'] if f['clave'] and (not clave or f['clave'] == clave) for i in f.get('_agenda_ids') or []]
    pais = paises_lectura.de_agendas_del_libro(ids)
    elegidas = {str(i) for i in ids if pais.get(i, paises_lectura.SIN) == valor}
    base = registros.registros('setting', 'agendas_alta', desde, hasta)
    return base['columnas'], [f for f in base['filas'] if f['id'] in elegidas]


def lista(que, desde, hasta, clave=None, valor=None):
    clave = clave or None
    if que in ESTADOS:
        columnas, filas = _leads(que, desde, hasta, clave)
        resumen = f"{len(filas):,} personas"
    elif que in DE_REGISTROS:
        base = registros.registros('setting', DE_REGISTROS[que], desde, hasta, clave=clave)
        columnas, filas, resumen = base['columnas'], base['filas'], base['resumen']
    elif que == 'respuesta':
        columnas, filas = _respuestas(desde, hasta, clave, valor)
        resumen = f"{len(filas):,} descalificados{f' · {valor}' if valor else ''}"
    elif que == 'conversaciones':
        columnas, filas = _conversaciones(desde, hasta, clave, valor)
        resumen = f"{len(filas):,} conversaciones nuevas (7 días sin escribir)"
    elif que == 'pais':
        columnas, filas = _pais(desde, hasta, clave, valor or paises_lectura.SIN)
        resumen = f"{len(filas):,} agendas de {paises_lectura.ETIQUETAS.get(valor, valor)}"
    elif que == 'demora':
        return setting_demora_service.lista(desde, hasta, valor)
    elif que == 'segmento':
        return segmentos_marketing_service.registros(hasta - timedelta(days=servicio.DIAS_SEGMENTOS), hasta, 'agendas',
                                                     valor or '', None, 'ninguno')
    else:
        raise ValueError('Esa cifra todavía no tiene lista.')
    if clave and que not in DE_REGISTROS:
        resumen += f" · {clave}"
    return {'columnas': columnas, 'filas': filas, 'resumen': resumen}
