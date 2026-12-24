"""La comisión de Triage (Mario, 04/12/2026, ADR-W365): quien hace el triage cobra su % (Dari, 5%) de lo que
compran los leads que pasó a un closer.

Una venta le cuenta a la persona de triage si:
  · la cerró un closer con comisión (`clave_de_closer`) y no es una renovación (sí pago completo, split, cuota
    y seña). Desde diciembre de 2026 (`TODAS_LAS_VENTAS_DESDE`, ADR-W640) vale quien la haya cerrado, también
    Mario, menos la propia persona de triage;
  · su lead (cliente o persona) tuvo una llamada de triage de esa persona que pasó al closer (hay una agenda
    de closing con `agenda_triage_id` apuntándola), del día anterior al pago o antes y no más de
    `VENTANA_DIAS` atrás. Con varias, la más reciente.
La base es la misma de la nómina (`monto_neto`: lo que llegó a bancos, ADR-W358). El low ticket que vende
la misma persona de triage no entra: no lo carga un closer.
"""
from datetime import timedelta

from sqlalchemy import or_

from app.services.commission_service import TODAS_LAS_VENTAS_DESDE, clave_de_closer
from app.services.fuente_service import normalizar

# Nombre de usuario (normalizado) de quien hace triage -> clave en la nómina y en `PERSONAS['triage']`.
TRIAGE_CON_COMISION = {'dari gonzalez': 'dari', 'dari': 'dari'}
VENTANA_DIAS = 90
_LOTE = 400


def clave_de_triage(nombre):
    return TRIAGE_CON_COMISION.get(normalizar(nombre or ''))


def _llamadas_pasadas(ventas):
    """{('c', client_id) | ('p', person_uuid): [(inicio de la llamada de triage, clave)]} de los leads de `ventas`,
    solo de las llamadas que se pasaron a un closer."""
    from app.models import Appointment, User

    triage = {u.id: clave_de_triage(u.username) for u in User.query.all() if u.tiene_rol('triage')}
    triage = {uid: clave for uid, clave in triage.items() if clave}
    clientes = sorted({v.client_id for v in ventas if v.client_id})
    personas = sorted({v.person_uuid for v in ventas if v.person_uuid})
    if not triage or not (clientes or personas):
        return {}
    llamadas = {}
    for i in range(0, max(len(clientes), len(personas)), _LOTE):
        filtro = or_(Appointment.client_id.in_(clientes[i:i + _LOTE] or [0]),
                     Appointment.person_uuid.in_(personas[i:i + _LOTE] or ['']))
        for a in Appointment.query.filter(Appointment.closer_id.in_(list(triage)), filtro):
            llamadas[a.id] = a
    if not llamadas:
        return {}
    ids = list(llamadas)
    pasadas = set()
    for i in range(0, len(ids), _LOTE):
        for (tid,) in Appointment.query.with_entities(Appointment.agenda_triage_id).filter(
                Appointment.agenda_triage_id.in_(ids[i:i + _LOTE])):
            pasadas.add(tid)
    salida = {}
    for tid in pasadas:
        a = llamadas[tid]
        if not a.start_time:
            continue
        for clave in (('c', a.client_id), ('p', a.person_uuid)):
            if clave[1]:
                salida.setdefault(clave, []).append((a.start_time, triage[a.closer_id]))
    return salida


def _triage_de(venta, llamadas):
    """La clave de quien hizo el triage de la venta, o None."""
    if not venta.date:
        return None
    piso, tope = venta.date - timedelta(days=VENTANA_DIAS), venta.date + timedelta(days=1)
    previas = [x for k in (('c', venta.client_id), ('p', venta.person_uuid)) if k[1]
               for x in llamadas.get(k, ()) if piso <= x[0] <= tope]
    return max(previas)[1] if previas else None


def nomina_por_persona(completadas, tasas_de_mes, es_renovacion):
    """{clave: {'sales', 'total_recaudado_neto', 'comision_total', 'total_ventas', 'porcentajes'}} de cada
    persona de triage con comisión. `completadas` son los pares (venta, sale_data) de la nómina."""
    def de_un_closer(v, d):
        if clave_de_closer(d['closer']):
            return True
        de_todas = bool(v.date) and v.date.strftime('%Y-%m') >= TODAS_LAS_VENTAS_DESDE
        return de_todas and not clave_de_triage(d['closer'])

    candidatas = [(v, d) for v, d in completadas if de_un_closer(v, d) and not es_renovacion(v.tipo_pago)]
    llamadas = _llamadas_pasadas([v for v, _ in candidatas])
    salida = {}
    for v, d in candidatas:
        clave = _triage_de(v, llamadas)
        if not clave:
            continue
        pct = tasas_de_mes(v.date.strftime('%Y-%m'))['triage'].get(clave, 0)
        m = salida.setdefault(clave, {'sales': [], 'total_recaudado_neto': 0.0, 'comision_total': 0.0,
                                      'total_ventas': 0, 'porcentajes': set()})
        m['porcentajes'].add(pct)
        fila = {**d, 'porcentaje': pct, 'comision': round(d['monto_neto'] * pct / 100, 2), 'concepto': 'triage'}
        m['sales'].append(fila)
        if not d['is_excluded_from_payroll']:
            m['total_recaudado_neto'] += d['monto_neto']
            m['comision_total'] += d['monto_neto'] * pct / 100
            m['total_ventas'] += 1
    return salida


def sumar_a_la_nomina(nomina, completadas, tasas_de_mes, es_renovacion):
    """Le suma a cada persona de triage su partida en `nomina` (la de Fulfillment, si la tiene, queda como la otra
    partida del `desglose`)."""
    for clave, t in nomina_por_persona(completadas, tasas_de_mes, es_renovacion).items():
        pct = next(iter(t['porcentajes'])) if len(t['porcentajes']) == 1 else None
        triage = {'porcentaje': pct, 'total_recaudado_neto': round(t['total_recaudado_neto'], 2),
                  'comision_total': round(t['comision_total'], 2), 'total_ventas': t['total_ventas']}
        previa = nomina.get(clave)
        if not previa:
            nomina[clave] = {'sales': t['sales'], **triage, 'porcentaje_comision': pct, 'desglose': {'triage': triage}}
            continue
        previa['desglose'] = {
            'fulfillment': {'porcentaje': None, 'total_recaudado_neto': previa['total_recaudado_neto'],
                            'comision_total': previa['comision_total'], 'total_ventas': previa['total_ventas']},
            'triage': triage}
        previa['sales'] = previa['sales'] + t['sales']
        previa['total_recaudado_neto'] = round(previa['total_recaudado_neto'] + triage['total_recaudado_neto'], 2)
        previa['comision_total'] = round(previa['comision_total'] + triage['comision_total'], 2)
        previa['total_ventas'] += triage['total_ventas']
        previa['porcentaje_comision'] = None
    return nomina
