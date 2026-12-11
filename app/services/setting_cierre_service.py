"""Marketing › Setting › Dashboard › «Desde la agenda» (ADR-W523): lo que pasa después de agendar, por palabra clave.

Las cifras de Closing (show up, presentación, tomadores de decisión, close rate, ticket) contadas sobre las personas
que agendaron por Setting en el período (fecha de alta, como el resto de Setting) y partidas por la palabra clave que
las trajo (`anuncios_service._agendas`). Cada persona cuenta una vez: se miran todas sus llamadas desde el día del
período en adelante, con las MISMAS filas que Closing (`ComercialService.filas_de_citas`):

  · base del show up: tuvo alguna llamada que ya pasó (con o sin reporte, como Closing);
  · asistió: se presentó a alguna; presentó: en alguna le mostraron la oferta;
  · decisor: en alguna a la que asistió estaba el que decide (`with_decision_maker`); se mide sobre las que el closer
    respondió, para que las sin dato no bajen la tasa;
  · cierre: alguna terminó en venta (pago completo o split pay); seña aparte.

El ticket y el cash son los de Setting (`new_cash` ÷ ventas, neto), y el cash por país, el de sus cobros.
"""
from collections import Counter, defaultdict
from datetime import datetime, time

from app import db
from app.models import Appointment
from app.services import anuncios_service, paises_lectura
from app.services.comercial_cruces import no_es_marcador

TANDA = 500
_CUENTAS = ('personas', 'base', 'asistieron', 'presentaron', 'decisores', 'con_dato_decisor', 'cierres', 'senas')


def _r(x):
    return round(float(x or 0), 2)


def _citas(uuids, desde):
    from sqlalchemy.orm import joinedload
    from app.services.agendas_vigentes import vigentes
    inicio = datetime.combine(desde, time.min)
    lista = sorted(u for u in uuids if u)
    citas = []
    for i in range(0, len(lista), TANDA):
        citas += Appointment.query.options(
            joinedload(Appointment.client), joinedload(Appointment.closer), joinedload(Appointment.setter)
        ).filter(Appointment.person_uuid.in_(lista[i:i + TANDA]), Appointment.start_time >= inicio, no_es_marcador()).all()
    return vigentes(citas)


def _por_persona(citas):
    """{person_uuid: {base, asistio, presento, decisor, con_dato_decisor, cierre, sena}}."""
    from app.services.comercial_service import ComercialService
    decisor_de = {a.id: a.with_decision_maker for a in citas}
    salida = defaultdict(Counter)
    for f in ComercialService.filas_de_citas(citas):
        if f.get('descartada'):
            continue
        p = salida[f['person_uuid']]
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


def _sumar(uuids, por_persona):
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
    uuids = {u for f in filas for u in f.get('_agendadas') or [] if u}
    por_persona = _por_persona(_citas(uuids, desde))
    pais_de = _paises_de_ventas([i for f in filas for i, _n in f.get('_ventas') or []])

    claves, total, paises = [], Counter({k: 0 for k in _CUENTAS}), defaultdict(lambda: [0, 0.0])
    tot_extra = Counter()
    for f in filas:
        c = _sumar([u for u in f.get('_agendadas') or [] if u], por_persona)
        total.update(c)
        extra = {'entrantes': f['entrantes'], 'cualificados': f['calificados'], 'agendas': f['agendas'],
                 'ventas': f['ventas'], 'cash': _r(f['new_cash']), 'gasto': _r(f['gasto'])}
        tot_extra.update(extra)
        por_pais = _paises(f.get('_ventas') or [], pais_de)
        for p, n, cash in por_pais:
            paises[p][0] += n
            paises[p][1] += cash
        claves.append({'clave': f['clave'], 'nombre': f['nombre'], **c, **extra, 'paises': por_pais})
    claves.sort(key=lambda x: (-x['agendas'], -x['cash'], x['nombre']))
    return {
        'desde': desde.isoformat(), 'hasta': hasta.isoformat(), 'moneda': tablero.get('moneda'),
        'total': {**total, **{k: (_r(v) if k in ('cash', 'gasto') else v) for k, v in tot_extra.items()}},
        'claves': claves,
        'paises': sorted(({'key': p, 'label': paises_lectura.ETIQUETAS.get(p, p), 'ventas': n, 'cash': _r(cash)}
                          for p, (n, cash) in paises.items()), key=lambda x: -x['cash']),
        'nombres_pais': {p: paises_lectura.ETIQUETAS.get(p, p) for c in claves for p, *_ in c['paises']},
    }
