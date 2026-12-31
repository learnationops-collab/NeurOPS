"""Workshop › Dashboard › el público (ADR-W716): de qué país y de qué perfil son los que agendan, los que se presentan,
los que compran y los que entran a la clase.

Cada columna sale del mismo código que la tarjeta de arriba, así que suma lo mismo que ella:

  · agendas: `conteo_agendas_service.personas` en la base elegida (la tarjeta «Agendas»);
  · llamadas, presentes, presentaciones y cierres: `setting_cierre_service` (el show up de los closers, Presentación y
    Close rate), solo llamadas de closing, por fecha de reunión y una vez por persona;
  · ventas, new cash y cash collected: los cobros de `segmentos_marketing_service.hechos` (la tarjeta «Cash collected»).

El país es el del WhatsApp (`paises_lectura`), el segmento el de `segmentos_lectura` y el perfil lo que la persona respondió
en el formulario de la agenda (`formulario_respuestas`). El formulario no pregunta la edad: por edad solo hay lo de Meta.

En la clase, Meet da el nombre y nada más: la persona es la confirmada en «En vivo» o la única que se llama igual. A quien
no se reconoce va aparte, no se le inventa país.
"""
import re
import time
from collections import Counter, defaultdict

from app import db
from app.models import Client, WorkshopAsistente, WorkshopEvent
from app.services import conteo_agendas_service, fuentes_registros_service, paises_lectura, segmentos_lectura
from app.services import formulario_respuestas as fr
from app.services import recorrido_agendas_service, segmentos_marketing_service, setting_cierre_service, workshop_sala_service

SIN = 'sin'
CORTES = {'pais': 'País', 'segmento': 'Segmento', 'etapa': 'Etapa', 'examen': 'Examen', 'inversion': 'Inversión', 'decide': 'Quién decide'}
PREGUNTA_DE = {'etapa': fr.ETAPA, 'examen': fr.EXAMEN, 'inversion': fr.INVERSION, 'decide': fr.DECIDE}
ESTADOS = {'asistio': 'Se presentaron', 'no_show': 'No show', 'cancelada': 'Canceladas', 'pendiente': 'Sin resultado'}
TANDA = 500
VIGENCIA = 60
_memoria = {}


def _r(x):
    return round(float(x or 0), 2)


# --- Los perfiles ---

def _clientes_por(campo, valores):
    valores = sorted(valores)
    for i in range(0, len(valores), TANDA):
        yield from Client.query.filter(campo.in_(valores[i:i + TANDA])).order_by(Client.id)


def _respuestas(uuids, ids):
    """{('p', uuid) | ('c', cliente): respuestas}: las del último cliente de la persona que llenó el formulario."""
    persona_de = {c.id: c.person_uuid for c in _clientes_por(Client.id, ids)}
    salida = {('c', c.id): fr.de_cliente(c) or {} for c in _clientes_por(Client.id, {i for i, u in persona_de.items() if not u})}
    for c in _clientes_por(Client.person_uuid, uuids | {u for u in persona_de.values() if u}):
        resp = fr.de_cliente(c)
        if resp or ('p', c.person_uuid) not in salida:
            salida[('p', c.person_uuid)] = resp or {}
    salida.update({('c', i): salida.get(('p', u), {}) for i, u in persona_de.items() if u})
    return salida


def _perfiles(personas):
    """{('p', uuid) | ('c', cliente): {corte: valor}} de todas las personas de la vista."""
    uuids = {v for k, v in personas if k == 'p' and v}
    ids = {v for k, v in personas if k == 'c' and isinstance(v, int)}
    respuestas = _respuestas(uuids, ids)
    paises = {'p': paises_lectura.de_personas(uuids), 'c': paises_lectura.de_clientes(ids)}
    segmentos = {'p': segmentos_lectura.de_personas(uuids), 'c': segmentos_lectura.de_clientes(ids)}
    salida = {}
    for quien in personas:
        tipo, v = quien  # 'a' es una agenda sin persona: va a «sin dato» en todos los cortes
        resp = respuestas.get(quien) or {}
        salida[quien] = {
            'pais': paises.get(tipo, {}).get(v) or SIN,
            'segmento': segmentos_lectura.clave(segmentos.get(tipo, {}).get(v)),
            **{corte: resp.get(q) or SIN for corte, q in PREGUNTA_DE.items()}}
    return salida


# La opción larga del formulario que no tiene texto corto.
_ROTULOS = {fr.PODRIA_AYUDA: 'Con ayuda de alguien'}


def _corto(opcion):
    """El rótulo de una opción: «Entre $1000 y $2000 USD.» → «$1000 – 2000»; «Examen de residencias | Panamá» → «Residencia Panamá»."""
    texto = _ROTULOS.get(opcion['id']) or opcion.get('corto') or opcion.get('texto') or opcion['id']
    texto = re.sub(r'^Entre \$(\d+) y \$(\d+) USD\.?$', r'$\1 – \2', texto.strip())
    return texto.replace('Examen de residencias | ', 'Residencia ')


def _opciones():
    """{corte: {opción: rótulo}} del formulario de hoy."""
    from app.services.segmentos_respuestas import _preguntas_del_formulario
    preguntas = _preguntas_del_formulario()
    return {corte: {o['id']: _corto(o) for o in (preguntas.get(q) or {}).get('opciones') or []}
            for corte, q in PREGUNTA_DE.items()}


# --- La clase ---

def _en_la_clase(desde, hasta):
    """Una fila por persona y clase de los talleres del período con la asistencia de Meet guardada."""
    con_gente = db.session.query(WorkshopAsistente.event_id).distinct()
    eventos = [e for e in WorkshopEvent.query.filter(WorkshopEvent.date >= desde, WorkshopEvent.date <= hasta,
                                                     WorkshopEvent.id.in_(con_gente)).order_by(WorkshopEvent.date)
               if e.inicio_at and workshop_sala_service._guardada(e)]
    filas = []
    for e in eventos:
        sala = workshop_sala_service.sala(e)
        pitch = ((sala['pitch'] or {}).get('inicio') or {}).get('minuto')
        for p in sala['gente']:
            quien = p['persona'] or p['sugerida']
            tramos = [(a, b if b is not None else sala['hasta']) for a, b in p['tramos']]
            filas.append({
                'id': f"{e.id}-{p['clave']}", 'clave': p['clave'] if p['cuenta'] else f"{e.id}-{p['clave']}", 'nombre': p['nombre'],
                'fecha': e.date.isoformat(), 'uuid': quien['uuid'] if quien else None, 'confirmada': bool(p['persona']),
                'minutos': round(sum(b - a for a, b in tramos)), 'agendo': bool(p['agenda']),
                'pitch': None if pitch is None else any(a <= pitch < b for a, b in tramos)})
    return filas, [e.date.isoformat() for e in eventos]


def _resumen_clase(filas):
    con_pitch = [f for f in filas if f['pitch'] is not None]
    return {'entradas': len(filas), 'personas': len({f['uuid'] or f['clave'] for f in filas}),
            'minutos': round(sum(f['minutos'] for f in filas) / len(filas)) if filas else None,
            'pitch': sum(1 for f in con_pitch if f['pitch']), 'base_pitch': len(con_pitch),
            'agendaron': len({f['uuid'] or f['clave'] for f in filas if f['agendo']})}


# --- Los datos del período ---

def _quien_de_agenda(p):
    return p.get('lead') or (('p', p['person_uuid']) if p.get('person_uuid') else ('a', p['agenda_id']))


def _estado(p):
    if p['asistio']:
        return 'asistio'
    if 'cancel' in (p['estado'] or '').lower():
        return 'cancelada'
    return 'no_show' if p['con_resultado'] else 'pendiente'


def _datos(desde, hasta, base):
    """Las agendas, las llamadas, los cobros y los asistentes, cada uno con el perfil de su persona. Se recuerda un minuto: la
    vista y las listas que se abren desde ella piden lo mismo."""
    ahora = time.monotonic()
    llave = (desde, hasta, base)
    guardado = _memoria.get(llave)
    if guardado and ahora - guardado[0] < VIGENCIA:
        return guardado[1]
    agendas = [{'id': str(p['agenda_id']), 'quien': _quien_de_agenda(p), 'estado': _estado(p)}
               for p in conteo_agendas_service.personas(desde, hasta, base) if p['fuente'] == 'workshop']
    citas = recorrido_agendas_service.partir(setting_cierre_service._llamadas_de(desde, hasta, 'workshop'))[0]
    por_persona = setting_cierre_service._por_persona(citas)
    citas_de = defaultdict(list)
    for a in citas:
        citas_de[setting_cierre_service._persona({'person_uuid': a.person_uuid, 'client_id': a.client_id, 'id': a.id})].append(str(a.id))
    cobros = [h for h in segmentos_marketing_service.hechos(desde, hasta)[0] if h['t'] == 'cobro' and h['fuente'] == 'workshop']
    clase, fechas = _en_la_clase(desde, hasta)
    perfil = _perfiles({a['quien'] for a in agendas} | set(por_persona) | {('c', c['cliente']) for c in cobros}
                       | {('p', f['uuid']) for f in clase if f['uuid']})
    # El país y el segmento de un cobro ya vienen resueltos (persona, cliente o el teléfono del cobro): mandan esos.
    for c in cobros:
        perfil[('c', c['cliente'])].update(pais=c['pais'], segmento=c['seg'])
    datos = {'agendas': agendas, 'llamadas': por_persona, 'citas_de': citas_de, 'cobros': cobros, 'clase': clase,
             'fechas': fechas, 'perfil': perfil}
    for k in [k for k, (t, _) in _memoria.items() if ahora - t >= VIGENCIA]:
        del _memoria[k]
    _memoria[llave] = (ahora, datos)
    return datos


# --- La vista ---

_CUENTAS = ('agendas', 'llamadas', 'presentes', 'presentaron', 'cierres', 'ventas', 'cash_ventas', 'new_cash', 'cash', 'clase')

_MONTOS = ('cash_ventas', 'new_cash', 'cash')


def _sumar(d, corte):
    """{valor del corte: cuentas}. Cada columna, sumada, es la cifra de su tarjeta."""
    t = defaultdict(lambda: Counter({k: 0 for k in _CUENTAS}))

    def de(quien):
        return d['perfil'][quien][corte]

    for a in d['agendas']:
        t[de(a['quien'])]['agendas'] += 1
    for quien, p in d['llamadas'].items():
        t[de(quien)].update({'llamadas': p['base'], 'presentes': p['asistio'], 'presentaron': p['presento'], 'cierres': p['cierre']})
    for c in d['cobros']:
        t[de(('c', c['cliente']))].update({'ventas': int(c['es_venta']), 'cash_ventas': c['monto'] if c['es_venta'] else 0,
                                          'new_cash': c['monto'] if c['es_nuevo'] else 0, 'cash': c['monto']})
    for uuid in {f['uuid'] for f in d['clase'] if f['uuid']}:
        t[de(('p', uuid))]['clase'] += 1
    # A quien no se reconoce también entró a la clase: va en «sin», así la columna suma a todos.
    sin_reconocer = len({f['clave'] for f in d['clase'] if not f['uuid']})
    if sin_reconocer:
        t[SIN]['clase'] += sin_reconocer
    return t


def _rotulo(corte, valor, opciones):
    if corte == 'pais':
        return paises_lectura.ETIQUETAS.get(valor, valor)
    if corte == 'segmento':
        return segmentos_lectura.ETIQUETAS.get(valor, valor)
    return 'Sin respuesta' if valor == SIN else opciones[corte].get(valor, 'Otra respuesta')


def _filas(d, corte, opciones):
    filas = [{'key': k, 'label': _rotulo(corte, k, opciones), **c,
              **{k: _r(c[k]) for k in _MONTOS}}
             for k, c in _sumar(d, corte).items()]
    if corte == 'segmento':
        orden = {s: i for i, s in enumerate(segmentos_lectura.ORDEN)}
        return sorted(filas, key=lambda f: orden.get(f['key'], 99))
    return sorted(filas, key=lambda f: (f['key'] == SIN, -f['agendas'], -f['cash'], f['label']))


def _paises_de_la_clase(d):
    grupos = defaultdict(list)
    for f in d['clase']:
        if f['uuid']:
            grupos[d['perfil'][('p', f['uuid'])]['pais']].append(f)
    return sorted(({'key': k, 'label': paises_lectura.ETIQUETAS.get(k, k), **_resumen_clase(fs)} for k, fs in grupos.items()),
                  key=lambda x: (x['key'] == SIN, -x['personas']))


def vista(desde, hasta, base=None):
    base = conteo_agendas_service.base_de(base)
    d = _datos(desde, hasta, base)
    opciones = _opciones()
    estados = Counter(a['estado'] for a in d['agendas'])
    paises = _paises_de_la_clase(d)
    reconocidos = [f for f in d['clase'] if f['uuid']]
    return {
        'desde': desde.isoformat(), 'hasta': hasta.isoformat(), 'base': base,
        'cortes': [{'key': k, 'label': v, 'filas': _filas(d, k, opciones)} for k, v in CORTES.items()],
        'estados': [{'key': k, 'label': v, 'n': estados.get(k, 0)} for k, v in ESTADOS.items()],
        'clase': {'fechas': d['fechas'], 'con_pais': sum(p['personas'] for p in paises if p['key'] != SIN), 'total': _resumen_clase(d['clase']), 'reconocidos': _resumen_clase(reconocidos),
                  'paises': paises},
    }


# --- Las listas ---

_COLUMNAS_CLASE = [
    {'key': 'persona', 'header': 'En Meet', 'tipo': 'texto', 'ancho': 'minmax(170px,1.6fr)'},
    {'key': 'fecha', 'header': 'Clase', 'tipo': 'fecha', 'ancho': '110px'},
    {'key': 'minutos', 'header': 'Minutos', 'tipo': 'numero', 'ancho': '90px'},
    {'key': 'pitch', 'header': 'Al pitch', 'tipo': 'texto', 'ancho': '90px'},
    {'key': 'agendo', 'header': 'Agendó', 'tipo': 'si_no', 'ancho': '90px'},
    {'key': 'pais', 'header': 'País', 'tipo': 'texto', 'ancho': 'minmax(110px,1fr)'},
    {'key': 'reconocida', 'header': 'Cómo se reconoció', 'tipo': 'texto', 'ancho': 'minmax(140px,1fr)'},
]
_DE_LLAMADAS = {'llamadas': ('base', 'con llamada de closing que ya pasó'), 'presentes': ('asistio', 'se presentaron'),
                'presentaron': ('presento', 'vieron la oferta'), 'cierres': ('cierre', 'compraron')}
_DE_COBROS = {'ventas': 'ventas', 'cash_ventas': 'ventas', 'new_cash': 'new_cash', 'cash': 'cash_total'}


def _lista_clase(d, elegido, valor):
    from app.services import ficha_de_fila
    filas = [f for f in d['clase'] if elegido is None or (elegido(('p', f['uuid'])) if f['uuid'] else valor == SIN)]
    con_cliente = ficha_de_fila.personas_con_cliente(f['uuid'] for f in filas if f['uuid'])
    return {'columnas': _COLUMNAS_CLASE, 'resumen': f"{len({f['uuid'] or f['clave'] for f in filas})} personas · {len(filas)} entradas a la clase", 'filas': [{
        'id': f['id'], 'persona': f['nombre'], 'fecha': f['fecha'], 'minutos': f['minutos'],
        'pitch': '—' if f['pitch'] is None else 'Sí' if f['pitch'] else 'No', 'agendo': 'Sí' if f['agendo'] else 'No',
        'pais': paises_lectura.ETIQUETAS[d['perfil'][('p', f['uuid'])]['pais']] if f['uuid'] else '—',
        'reconocida': 'Confirmada' if f['confirmada'] else 'Por el nombre' if f['uuid'] else 'Sin reconocer',
        'ficha': ficha_de_fila.ficha_de(person_uuid=f['uuid'], con_cliente=con_cliente) if f['uuid'] else None,
    } for f in sorted(filas, key=lambda f: (f['fecha'], f['minutos']), reverse=True)]}


def lista(que, desde, hasta, corte=None, valor=None, base=None):
    """`{columnas, filas, resumen}` de una cifra: `que` es una de `_CUENTAS`; `corte` y `valor`, el grupo (vacío = todos).
    Con `corte=estado`, las agendas que terminaron así."""
    if que not in _CUENTAS:
        raise ValueError('Esa cifra todavía no tiene lista.')
    if corte and corte not in CORTES and corte != 'estado':
        raise ValueError('Ese corte no existe.')
    base = conteo_agendas_service.base_de(base)
    d = _datos(desde, hasta, base)
    elegido = None if not corte or corte == 'estado' else lambda quien: d['perfil'][quien][corte] == valor
    if que == 'clase':
        return _lista_clase(d, elegido, valor)
    if que == 'agendas':
        ids = {a['id'] for a in d['agendas'] if (a['estado'] == valor if corte == 'estado' else elegido is None or elegido(a['quien']))}
        todo = fuentes_registros_service.registros('workshop', 'agendas', desde, hasta, base)
        filas = [f for f in todo['filas'] if f['id'] in ids]
        return {'columnas': todo['columnas'], 'filas': filas, 'resumen': f'{len(filas)} agendas'}
    if que in _DE_COBROS:
        ids = {c['id'] for c in d['cobros'] if elegido is None or elegido(('c', c['cliente']))}
        todo = fuentes_registros_service.registros('workshop', _DE_COBROS[que], desde, hasta)
        filas = [f for f in todo['filas'] if f['id'] in ids]
        return {'columnas': todo['columnas'], 'filas': filas, 'resumen': f"{len(filas)} cobros · ${sum(f['monto'] for f in filas):,.2f}"}
    campo, texto = _DE_LLAMADAS[que]
    todo = fuentes_registros_service.registros('workshop', 'agendas', desde, hasta, 'reunion')
    por_id = {f['id']: f for f in todo['filas']}
    filas = []
    for quien, p in d['llamadas'].items():
        if not p[campo] or not (elegido is None or elegido(quien)):
            continue
        # Una fila por persona: la llamada a la que asistió o, si no fue a ninguna, la última.
        suyas = [por_id[i] for i in d['citas_de'][quien] if i in por_id]
        if suyas:
            filas.append(max(suyas, key=lambda f: (f['asistio'] == 'Sí', f['cita'])))
    filas.sort(key=lambda f: f['cita'], reverse=True)
    return {'columnas': todo['columnas'], 'filas': filas, 'resumen': f'{len(filas)} personas {texto}'}

