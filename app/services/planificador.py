"""Planificador de la dirección comercial: los datos de partida (11/12/2026, ADR-W547).

Reemplaza al Simulador. La pantalla (`frontend/src/pages/comercial/components/planificador/`) proyecta el
cierre del mes y simula los meses que vienen en el navegador; acá se entrega, de una sola lectura de los
últimos seis meses cerrados más el mes en curso (hasta AYER: hoy está a medias y bajaría el ritmo):

  · `serie`: un valor por día de cada cifra (`planificador_series`);
  · `ventanas`: lo que no se puede sumar por día porque cuenta PERSONAS, como Analizar (ADR-W421): cuántas
    se presentaron, a cuántas se les presentó la oferta, ventas y señas; más el ticket del tablero;
  · `pronostico`: el resto del mes de cada cifra con el modelo que menos se equivocó (`proyeccion_tendencia`);
  · `senas`: en qué terminaron las señas de esos meses (`senas_de`) y cuánto hay en espera;
  · `por_cobrar`: la deuda a hoy (`por_cobrar_de`); `en_calendario`: las llamadas ya agendadas del mes;
  · `setters`: cuántas agendas sacó cada setter en cada ventana (ADR-W551), para partir los objetivos de
    Setting por persona; `closers_reparto`: cuántas llamadas tuvo cada closer (ADR-W563), para los de Closing.

Todo el dinero va en neto. Es el alcance de equipo que ve la dirección en Analizar.
"""
import calendar
import logging
import time
from datetime import date, timedelta

from app import db
from app.services import personas_closing, planificador_series, proyeccion_tendencia, setter_analitica
from app.services.comercial_service import ComercialService
from app.services.commission_service import CLOSER_RATE, SETTER_RATE

logger = logging.getLogger(__name__)

MESES_ATRAS = 6
VENTANAS = (7, 14, 30, 60, 90)
PRONOSTICADAS = ('agendas', 'asistieron', 'ventas', 'senas', 'cash_nuevas', 'cash_senas',
                 'leads_set', 'ag_set', 'ag_ws', 'ag_otras')
TTL = 1800

_cache = {}


def _meses_atras(dia, cuantos):
    """El primer día del mes que está `cuantos` meses antes del de `dia`."""
    total = dia.year * 12 + dia.month - 1 - cuantos
    return date(total // 12, total % 12 + 1, 1)


def _dentro(filas, desde, hasta):
    ini, fin = desde.isoformat(), hasta.isoformat()
    return [f for f in filas if f.get('fecha') and ini <= f['fecha'][:10] <= fin]


def _ventana(desde, hasta, agendas, ventas):
    ag, ve = _dentro(agendas, desde, hasta), _dentro(ventas, desde, hasta)
    pt = personas_closing.totales(ag)
    tot = ComercialService.totales_ventas(ve)
    return {
        'desde': desde.isoformat(), 'hasta': hasta.isoformat(),
        'dias': (hasta - desde).days + 1,
        'habiles': setter_analitica.dias_habiles(desde, hasta),
        'personas': pt['personas'], 'asistieron': pt['asistieron'], 'presentaciones': pt['presentaciones'],
        'ventas': pt['ventas'], 'senas': pt['senas'],
        'ticket': tot['ticket_neto'], 'ticket_n': tot['ticket_n'],
        'closers': len({f['closer_id'] for f in ag if f.get('closer_id')}),
    }


def _senas(ventas):
    """En qué terminaron las señas de la historia leída, y lo que hay hoy en espera."""
    from app.services.comercial_analitica import SENA_EN_ESPERA, senas_de
    from app.services.comercial_vocabulario import DIAS_SENA_CAIDA

    filas = [f for f in ventas if f['tipo_pago']['key'] == 'seña']
    espera = [f for f in filas if f.get('sena_estado') == SENA_EN_ESPERA]
    return {**senas_de(filas), 'espera_monto': round(sum(f['monto_neto'] for f in espera), 2),
            'dias_caida': DIAS_SENA_CAIDA}


def _en_calendario(hoy, ultimo):
    """Las llamadas de Closing ya agendadas de hoy al fin del mes, y cuántas personas son."""
    from app.services.comercial_analitica import _sin_triage
    filas = [f for f in _sin_triage(ComercialService.agendas(hoy, ultimo))
             if f.get('tipo_llamada') != 'momentum' and not f['descartada']]
    return {'agendas': len(filas), 'personas': len({personas_closing.clave_de(f) for f in filas})}


def _setters(agendas, ventanas):
    """Por setter del equipo, las agendas que sacó (fecha de alta) en cada ventana. Solo la proporción entre
    ellos se usa: una agenda sacada hace poco para después de ayer no está en las filas, igual para todos."""
    from app.services.comercial_vocabulario import ROL_SETTERS

    filas = [f for f in agendas if f.get('setter_id') and f.get('creada')]
    res = []
    for m in ComercialService.miembros_comparativas(ROL_SETTERS):
        suyas = [f['creada'][:10] for f in filas if f['setter_id'] == m['id']]
        cuenta = {clave: sum(1 for d in suyas if v['desde'] <= d <= v['hasta'])
                  for clave, v in ventanas.items() if v}
        res.append({'id': m['id'], 'nombre': m['nombre'], 'agendas': cuenta})
    return res


def _closers(agendas, ventanas):
    """Por closer, las llamadas que tuvo (fecha de la llamada) en cada ventana, para repartir los objetivos
    de Closing en porcentajes (ADR-W563). Entran los closers del selector con alguna llamada en 90 días."""
    from app.services.comercial_vocabulario import ROL_CLOSERS

    filas = [f for f in agendas if f.get('closer_id') and f.get('fecha')]
    res = []
    for m in ComercialService.miembros(ROL_CLOSERS):
        suyas = [f['fecha'][:10] for f in filas if f['closer_id'] == m['id']]
        cuenta = {clave: sum(1 for d in suyas if v['desde'] <= d <= v['hasta'])
                  for clave, v in ventanas.items() if v}
        if cuenta.get('90'):
            res.append({'id': m['id'], 'nombre': m['nombre'], 'llamadas': cuenta})
    return res


def _opcional(nombre, leer):
    """Un bloque que puede faltar sin tirar la pantalla: None si falla."""
    try:
        return leer()
    except Exception as e:
        logger.error(f"planificador {nombre}: {e}")
        db.session.rollback()
        return None


def base(hoy=None):
    """Los datos de partida del Planificador. Ver el docstring del módulo."""
    hoy = hoy or date.today()
    guardado = _cache.get(hoy)
    if guardado and time.time() - guardado[0] < TTL:
        return guardado[1]

    ayer = hoy - timedelta(days=1)
    primero = hoy.replace(day=1)
    ultimo = hoy.replace(day=calendar.monthrange(hoy.year, hoy.month)[1])
    desde = _meses_atras(hoy, MESES_ATRAS)
    agendas, ventas = planificador_series.filas(desde, ayer)
    serie, sin = planificador_series.series(desde, ayer, agendas, ventas)

    ventanas = {str(n): _ventana(hoy - timedelta(days=n), ayer, agendas, ventas) for n in VENTANAS}
    # El día 1 el mes en curso todavía no tiene ningún día cerrado.
    ventanas['mes'] = _ventana(primero, ayer, agendas, ventas) if primero <= ayer else None
    ventanas['anterior'] = _ventana(_meses_atras(hoy, 1), primero - timedelta(days=1), agendas, ventas)

    resto = (ultimo - ayer).days

    def pronosticos():
        return {c: proyeccion_tendencia.pronostico(serie[c], desde, resto) for c in PRONOSTICADAS}

    from app.services.comercial_analitica import por_cobrar_de
    res = {
        'hoy': hoy.isoformat(), 'desde': desde.isoformat(), 'hasta': ayer.isoformat(),
        'serie': serie, 'sin': sin, 'ventanas': ventanas,
        'pronostico': _opcional('pronostico', pronosticos),
        'senas': _opcional('senas', lambda: _senas(ventas)),
        'por_cobrar': _opcional('por_cobrar', por_cobrar_de),
        'en_calendario': _opcional('en_calendario', lambda: _en_calendario(hoy, ultimo)),
        'setters': _opcional('setters', lambda: _setters(agendas, ventanas)),
        'closers_reparto': _opcional('closers_reparto', lambda: _closers(agendas, ventanas)),
        'comisiones': {'closers': CLOSER_RATE, 'setters': SETTER_RATE},
        'closers': len(ComercialService.miembros('closers')),
    }
    _cache.clear()
    _cache[hoy] = (time.time(), res)
    return res
