"""Marketing › Setting › Dashboard › «Desde la agenda» (ADR-W523): lo que pasa después de agendar, por palabra clave.

Las cifras de Closing (show up, presentación, tomadores de decisión, close rate, ticket) contadas sobre las LLAMADAS DE
SETTING DEL PERÍODO, por fecha de reunión (Mario, 17/12/2026: «de las llamadas que se tomaron, ¿cuál es el close rate?»).
Antes eran las personas que AGENDARON en el período, y muchas todavía no habían tenido su llamada: el close rate salía bajo.
Son las mismas llamadas de Setting que Closing (`conteo_agendas_service.personas(…, 'reunion')`, fuente setting), con las
MISMAS filas (`ComercialService.filas_de_citas`). Cada persona cuenta una vez:

  · base del show up: tuvo alguna llamada que ya pasó (con o sin reporte, como Closing);
  · asistió: se presentó a alguna (la llamada tomada); presentó: en alguna le mostraron la oferta;
  · decisor: en alguna a la que asistió estaba el que decide (`with_decision_maker`); se mide sobre las que el closer
    respondió, para que las sin dato no bajen la tasa;
  · cierre: alguna terminó en venta (pago completo o split pay, aunque se pague después del período); seña aparte.

Dos close rate: por llamada tomada (cierres ÷ asistieron) y por presentación (cierres ÷ presentaron). El ticket es el new
cash (señas, pay in full y split, neto) de los que cerraron ÷ cierres. La palabra de cada persona: la que le dio Setting al
agendar en el período o, si agendó antes, la que el setter le puso a la llamada.
"""
from collections import Counter, defaultdict
from datetime import datetime, time

from app import db
from app.models import Appointment
from app.services import anuncios_service, paises_lectura

TANDA = 500
_CUENTAS = ('personas', 'base', 'asistieron', 'presentaron', 'decisores', 'con_dato_decisor', 'cierres', 'senas', 'cash_cierres')


def _r(x):
    return round(float(x or 0), 2)


def _llamadas_de(desde, hasta, fuente='setting'):
    """Las llamadas de la fuente (setting o workshop, o una tupla de las dos) con reunión en el período (las de Closing)."""
    from sqlalchemy.orm import joinedload
    from app.services import conteo_agendas_service
    fuentes = (fuente,) if isinstance(fuente, str) else tuple(fuente)
    ids = sorted({p['agenda_id'] for p in conteo_agendas_service.personas(desde, hasta, 'reunion') if p['fuente'] in fuentes})
    citas = []
    for i in range(0, len(ids), TANDA):
        citas += Appointment.query.options(
            joinedload(Appointment.client), joinedload(Appointment.closer), joinedload(Appointment.setter)
        ).filter(Appointment.id.in_(ids[i:i + TANDA])).all()
    return citas


def _persona(f):
    """('p', uuid) | ('c', cliente) | ('a', agenda): quién es, sin confundir un uuid con un id."""
    if f.get('person_uuid'):
        return ('p', f['person_uuid'])
    return ('c', f['client_id']) if f.get('client_id') else ('a', f['id'])


def _cash_de_cierres(personas, desde):
    """{persona: new cash neto (señas, pay in full y split) desde el inicio del período}, de los que cerraron."""
    from app.models import FinancialSale
    from app.services.closer_service import NEW_CASH_TIPOS
    from app.services.comercial_service import ComercialService, venta_completada
    from app.services.commission_service import cash_neto
    uuids = sorted(v for k, v in personas if k == 'p')
    clientes = sorted(v for k, v in personas if k == 'c')
    inicio = datetime.combine(desde, time.min)
    cobros = []
    for campo, lista in ((FinancialSale.person_uuid, uuids), (FinancialSale.client_id, clientes)):
        for i in range(0, len(lista), TANDA):
            cobros += FinancialSale.query.filter(campo.in_(lista[i:i + TANDA]), FinancialSale.date >= inicio).all()
    salida, vistos = Counter(), set()
    for c in cobros:
        if c.id in vistos or not venta_completada(c) or ComercialService.clasificar_venta(c)[1] not in NEW_CASH_TIPOS:
            continue
        vistos.add(c.id)
        quien = ('p', c.person_uuid) if ('p', c.person_uuid) in personas else ('c', c.client_id)
        if quien in personas:
            salida[quien] += cash_neto(c)
    return salida


def _clave_de_llamadas(citas, clave_de):
    """Completa `clave_de` {persona: clave} con la palabra de sus llamadas, con la regla de las agendas de Setting
    (`anuncios_service._agendas`): el anuncio que eligió el setter o, si no, el origen guardado (ADR-W101)."""
    from app.services.origen_service import clave_guardada
    clave_de_anuncio = anuncios_service._clave_de_cada_anuncio()
    for a in sorted(citas, key=lambda a: (a.anuncio_id is not None, a.created_at or datetime.min, a.id), reverse=True):
        quien = _persona({'person_uuid': a.person_uuid, 'client_id': a.client_id, 'id': a.id})
        if quien in clave_de:
            continue
        clave = (clave_de_anuncio.get(a.anuncio_id) if a.anuncio_id else None) or clave_guardada(
            a.atribucion, a.keyword, None, clave_de_anuncio)
        if clave:
            clave_de[quien] = clave


def _por_persona(citas):
    """{persona: {base, asistio, presento, decisor, con_dato_decisor, cierre, sena}}."""
    from app.services.comercial_service import ComercialService
    decisor_de = {a.id: a.with_decision_maker for a in citas}
    salida = defaultdict(Counter)
    for f in ComercialService.filas_de_citas(citas):
        if f.get('descartada'):
            continue
        p = salida[_persona(f)]
        p['base'] |= bool(f['base_show_up'])
        if f['asistio']:
            p['asistio'] = 1
            p['presento'] |= bool(f['presento'])
            dec = decisor_de.get(f['id'])
            if dec is not None:
                p['con_dato_decisor'] = 1
                p['decisor'] |= bool(dec)
        p['cierre'] |= bool(f['con_venta'])
        p['sena'] |= bool(f['con_sena']) and not f['con_venta']
    return salida


def _sumar(uuids, por_persona, cash=None):
    c = Counter({k: 0 for k in _CUENTAS})
    for u in uuids:
        p = por_persona.get(u)
        c['personas'] += 1
        if not p:
            continue
        c['base'] += p['base']
        c['asistieron'] += p['asistio']
        c['presentaron'] += p['presento']
        c['decisores'] += p['decisor']
        c['con_dato_decisor'] += p['con_dato_decisor']
        c['cierres'] += p['cierre']
        c['senas'] += p['sena'] and not p['cierre']
        c['cash_cierres'] += cash.get(u, 0.0) if cash is not None and p['cierre'] else 0.0
    return c


def _paises(ventas, pais_de):
    t = defaultdict(lambda: [0, 0.0])
    for i, neto in ventas:
        x = t[pais_de.get(i, paises_lectura.SIN)]
        x[0] += 1
        x[1] += neto or 0
    return sorted(([p, n, _r(c)] for p, (n, c) in t.items()), key=lambda x: (-x[2], -x[1]))


def vista(desde, hasta):
    from app.services.setting_analizar_service import _paises_de_ventas
    tablero = anuncios_service.tablero(desde, hasta, detalle=True)
    filas = [f for f in tablero['filas'] if f['clave'] and (f['agendas'] or f['ventas'] or f['gasto'])]
    # La palabra de cada persona: la de Setting si agendó en el período; si no, la que el setter le puso a la llamada.
    clave_de = {('p', u): f['clave'] for f in tablero['filas'] if f['clave'] for u in f.get('_agendadas') or [] if u}
    citas = _llamadas_de(desde, hasta, 'setting')
    _clave_de_llamadas(citas, clave_de)
    por_persona = _por_persona(citas)
    cash = _cash_de_cierres({u for u, p in por_persona.items() if p['cierre']}, desde)
    de_clave = defaultdict(list)
    for u in por_persona:
        de_clave[clave_de.get(u)].append(u)
    pais_de = _paises_de_ventas([i for f in filas for i, _n in f.get('_ventas') or []])

    claves, total, paises = [], Counter({k: 0 for k in _CUENTAS}), defaultdict(lambda: [0, 0.0])
    tot_extra = Counter()
    vistas = set()
    for f in filas:
        vistas.add(f['clave'])
        c = _sumar(de_clave.get(f['clave'], []), por_persona, cash)
        total.update(c)
        extra = {'entrantes': f['entrantes'], 'cualificados': f['calificados'], 'agendas': f['agendas'],
                 'ventas': f['ventas'], 'cash': _r(f['new_cash']), 'gasto': _r(f['gasto'])}
        tot_extra.update(extra)
        por_pais = _paises(f.get('_ventas') or [], pais_de)
        for p, n, monto in por_pais:
            paises[p][0] += n
            paises[p][1] += monto
        claves.append({'clave': f['clave'], 'nombre': f['nombre'], **c, 'cash_cierres': _r(c['cash_cierres']), **extra, 'paises': por_pais})
    # Las llamadas de palabras sin movimiento en el período, o sin palabra: suman al total y van en una fila aparte.
    resto = [u for k, us in de_clave.items() if k not in vistas for u in us]
    if resto:
        c = _sumar(resto, por_persona, cash)
        total.update(c)
        claves.append({'clave': '__resto', 'nombre': 'Otras o sin palabra', **c, 'cash_cierres': _r(c['cash_cierres']),
                       'entrantes': 0, 'cualificados': 0, 'agendas': 0, 'ventas': 0, 'cash': 0.0, 'gasto': 0.0, 'paises': []})
    claves.sort(key=lambda x: (x['clave'] == '__resto', -x['agendas'], -x['cash'], x['nombre']))
    return {
        'desde': desde.isoformat(), 'hasta': hasta.isoformat(), 'moneda': tablero.get('moneda'),
        'total': {**total, 'cash_cierres': _r(total['cash_cierres']),
                  **{k: (_r(v) if k in ('cash', 'gasto') else v) for k, v in tot_extra.items()}},
        'claves': claves,
        'paises': sorted(({'key': p, 'label': paises_lectura.ETIQUETAS.get(p, p), 'ventas': n, 'cash': _r(monto)}
                          for p, (n, monto) in paises.items()), key=lambda x: -x['cash']),
        'nombres_pais': {p: paises_lectura.ETIQUETAS.get(p, p) for c in claves for p, *_ in c['paises']},
    }


def totales(desde, hasta, fuente='workshop'):
    """Las mismas cifras de cierre, sin partir por palabra, para otra fuente (Workshop › Dashboard, Mario 17/12/2026):
    show up, presentación, decisores, close rate por llamada tomada y por presentación, y ticket de los que cerraron.
    `comisiones`: la del closer (Workshop no tiene setter), para el ROI."""
    from app.services.commission_service import CLOSER_RATE
    return {'desde': desde.isoformat(), 'hasta': hasta.isoformat(), 'fuente': fuente,
            'total': _total_de(desde, hasta, fuente), 'comisiones': {'closer': CLOSER_RATE, 'setter': 0}}


def _total_de(desde, hasta, fuente):
    por_persona = _por_persona(_llamadas_de(desde, hasta, fuente))
    cash = _cash_de_cierres({u for u, p in por_persona.items() if p['cierre']}, desde)
    c = _sumar(list(por_persona), por_persona, cash)
    return {**c, 'cash_cierres': _r(c['cash_cierres'])}


def general(desde, hasta):
    """Todos › Resumen (Mario, 17/12/2026): las cifras de cierre de las llamadas de Setting y Workshop juntas (una persona con
    llamadas de las dos cuenta una vez) y de cada una, para comparar el close rate con la misma base que sus Dashboards.
    `comisiones`: las de cada fuente, para el ROI (Workshop no tiene setter)."""
    from app.services.commission_service import CLOSER_RATE, SETTER_RATE
    return {'desde': desde.isoformat(), 'hasta': hasta.isoformat(),
            'total': _total_de(desde, hasta, ('setting', 'workshop')),
            'por_fuente': {f: _total_de(desde, hasta, f) for f in ('setting', 'workshop')},
            'comisiones': {'setting': {'closer': CLOSER_RATE, 'setter': SETTER_RATE},
                           'workshop': {'closer': CLOSER_RATE, 'setter': 0}}}
