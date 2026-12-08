"""El día del closer contado como el dashboard (Mario, 08/12/2026, ADR-W423).

Las agendas son las de closing del día LOCAL del closer (`filas_de_closing`, con su 1ª/2ª), sin las
Momentum. De ahí salen, con las mismas funciones que Analizar › Closers:
  · el show up de cada llamada y el promedio (`_show_up_por_llamada`, ADR-W112 / W422);
  · las cuentas por persona (`personas_closing`): personas, se presentaron, presentación, ventas y señas
    por separado (una seña no es una venta), no cerradas.
Los cobros del día salen de `closer_detalle._ventas` (los mismos del reporte de siempre) en neto, y el
revenue de sus ventas (`revenue_comercial`).
"""
import logging
from datetime import datetime, timedelta

from app import db
from app.services import personas_closing
from app.services.closer_service import CloserService

logger = logging.getLogger(__name__)

TIPOS = ('primera', 'segunda')
ROTULO_LLAMADA = {'primera': '1ª', 'segunda': '2ª'}
GRUPOS = ('asistio', 'no_show', 'reagendo', 'cancelo', 'sin_resultado', 'por_ocurrir', 'otro')
RESULTADO = {'venta': ('Venta', 'ok'), 'sena': ('Seña', 'warn'), 'seguimiento': ('Seguimiento', 'info'),
             'segunda_llamada': ('2ª llamada', 'info'), 'asistio': ('Asistió', 'info'), 'no_show': ('No show', 'mal'),
             'reagendo': ('Reagendó', 'idle'), 'cancelo': ('Canceló', 'idle'), 'pendiente': ('Sin resultado', 'warn')}


def _instante(iso):
    try:
        return datetime.fromisoformat(str(iso).replace('Z', '')) if iso else None
    except ValueError:
        return None


def filas_del_dia(user, dia):
    """Las agendas de closing del día local del closer, con `llamada` y `segunda_de` marcadas."""
    from app.services.comercial_llamadas import filas_de_closing
    ini, fin = CloserService._day_bounds_utc(user, dia)
    # ±1 día: `filas_de_closing` corta por la zona de quien mira; acá se recorta por la del closer.
    filas = filas_de_closing(dia - timedelta(days=1), dia + timedelta(days=1), closer_id=user.id)
    return [f for f in filas if (t := _instante(f.get('fecha'))) and ini <= t <= fin]


def grupo(f):
    if f.get('asistio'):
        return 'asistio'
    k = f['post_call']['key']
    if k in ('no_show', 'reagendo', 'cancelo'):
        return k
    if k == 'pendiente':
        return 'sin_resultado' if f.get('ya_paso') else 'por_ocurrir'
    return 'otro'


def tipo(f):
    return 'segunda' if f.get('tipo_llamada') == 'segunda' else 'primera'


def _llamadas(closing):
    from app.services.comercial_analitica import _show_up_por_llamada
    su = _show_up_por_llamada(closing)
    salida = {}
    for t in TIPOS:
        g = [f for f in closing if tipo(f) == t]
        c = {k: sum(1 for f in g if grupo(f) == k) for k in GRUPOS}
        c['agendas'] = len(g)
        n = '1' if t == 'primera' else '2'
        c.update(base=su[f'base_{n}'], show=su[f'show_up_{n}'])
        salida[t] = c
    salida['show'] = su['show_up']
    salida['base'] = su['base_llamadas']
    salida['asistieron'] = su['asistieron_llamadas']
    return salida


def _personas(user, closing):
    """Cada lead del día con sus llamadas en orden y en qué terminó: la lista para revisar los números."""
    from app.reporte_dia.comun import hora_local
    from app.services.segunda_llamada import ROTULO
    grupos = {}
    for f in sorted(closing, key=lambda f: f.get('fecha') or ''):
        grupos.setdefault(personas_closing.clave_de(f), []).append(f)
    salida = []
    for p, (clave, g) in zip(personas_closing.personas(closing), grupos.items()):
        res = RESULTADO.get(p['post_call']['key'], (g[-1]['post_call'].get('label') or 'Otro', 'idle'))
        salida.append({
            'id': g[-1]['id'], 'nombre': g[0]['cliente'], 'asistio': p['asistio'], 'presento': p['presento'],
            'resultado': {'l': res[0], 'tono': res[1], 'clave': p['post_call']['key']},
            'llamadas': [{'l': ROTULO.get(f.get('segunda_de')) or ROTULO_LLAMADA[tipo(f)], 'hora': hora_local(user, f['fecha']),
                          'estado': grupo(f), 'presento': bool(f.get('asistio') and f.get('presento'))} for f in g],
        })
    return salida


def _cobros(user, dia):
    """Cobros del día por tipo en bruto y neto, y el revenue de sus ventas."""
    from app.reporte_dia.closer_detalle import _ventas
    from app.services.commission_service import cash_neto
    from app.services.revenue_comercial import revenue
    por = {}
    ids = []
    for bucket, s in _ventas(user, dia):
        b = por.setdefault(bucket, {'n': 0, 'bruto': 0.0, 'neto': 0.0})
        b['n'] += 1
        b['bruto'] += float(s.monto or 0)
        b['neto'] += cash_neto(s)
        ids.append({'sale_id': s.sale_id})
    ini, fin = CloserService._day_bounds_utc(user, dia)
    rev = revenue(ids, ini, fin)
    return {'por_tipo': {k: {**v, 'bruto': round(v['bruto'], 2), 'neto': round(v['neto'], 2)} for k, v in por.items()},
            'bruto': round(sum(v['bruto'] for v in por.values()), 2),
            'neto': round(sum(v['neto'] for v in por.values()), 2),
            'revenue': rev['revenue'], 'ventas_revenue': rev['ventas']}


def resumen(user, dia, filas):
    """Todo lo del día que se cuenta desde las agendas y los cobros. None si falla (se loguea)."""
    from app.reporte_dia.comun import pct
    try:
        closing = [f for f in filas if f.get('tipo_llamada') != 'momentum']
        pt = personas_closing.totales(closing)
        r = {
            'llamadas': _llamadas(closing),
            'personas': pt['personas'], 'asistieron': pt['asistieron'], 'presentaciones': pt['presentaciones'],
            'ventas': pt['ventas'], 'senas': pt['senas'], 'no_cerradas': pt['no_cerradas'],
            'lista': _personas(user, closing),
            'cobros': _cobros(user, dia),
        }
        r['close_llamada'] = pct(pt['ventas'], pt['asistieron'])
        r['close_senas'] = pct(pt['ventas'] + pt['senas'], pt['asistieron'])
        r['presentacion_rate'] = pct(pt['presentaciones'], pt['asistieron'])
        return r
    except Exception as e:
        logger.error(f"[reporte closer] resumen de {user.id} {dia}: {e}")
        db.session.rollback()
        return None


def a_columnas(r):
    """Las columnas de `closer_daily_reports` que salen del resumen: así la fila guardada, Discord y el
    historial cuentan igual que la pantalla."""
    if not r:
        return {}
    salida = {'offers_made': r['presentaciones']}
    for t, pre in (('primera', 'first_call'), ('segunda', 'second_call')):
        c = r['llamadas'][t]
        salida.update({f'{pre}_scheduled': c['agendas'], f'{pre}_attended': c['asistio'], f'{pre}_no_show': c['no_show'],
                       f'{pre}_rescheduled': c['reagendo'], f'{pre}_canceled': c['cancelo']})
    return salida


def extra(r):
    """Lo que no tiene columna (por persona, neto, revenue): va en `vals` y en `DailyClose.data`."""
    if not r:
        return {}
    ll = r['llamadas']
    return {'personas': r['personas'], 'personas_asistieron': r['asistieron'], 'ventas_p': r['ventas'],
            'senas_p': r['senas'], 'no_cerradas': r['no_cerradas'], 'cash_neto': r['cobros']['neto'],
            'revenue': r['cobros']['revenue'], 'show_base': ll['base'], 'show_asistieron': ll['asistieron']}


# --- Detalle de cada número (el modal de «Tus números») ---------------------------------------------------

ESTADO_TXT = {'asistio': 'Se presentó', 'no_show': 'No se presentó', 'reagendo': 'Reagendó', 'cancelo': 'Canceló',
              'sin_resultado': 'Sin resultado', 'por_ocurrir': 'Todavía no pasó', 'otro': 'Otro'}
COL_GRUPO = {'scheduled': None, 'attended': 'asistio', 'no_show': 'no_show', 'rescheduled': 'reagendo',
             'canceled': 'cancelo', 'sin_resultado': 'sin_resultado'}
PERSONA = {
    'personas': (lambda p: True, 'Cada lead con una agenda del día, una vez aunque tenga 1ª y 2ª.'),
    'personas_asistieron': (lambda p: p['asistio'], 'Leads que se presentaron a alguna llamada del día.'),
    'presentaciones': (lambda p: p['presento'], 'Leads que se presentaron y a los que les presentaste la oferta.'),
    'ventas_p': (lambda p: p['resultado']['clave'] == 'venta', 'Leads que compraron (pago completo o split). Una seña no cuenta.'),
    'senas_p': (lambda p: p['resultado']['clave'] == 'sena', 'Leads que dejaron seña.'),
    'no_cerradas': (lambda p: p['asistio'] and p['resultado']['clave'] not in ('venta', 'sena'),
                    'Se presentaron y no compraron ni dejaron seña.'),
    'close_llamada': (lambda p: p['asistio'], 'Ventas ÷ leads que se presentaron.'),
    'close_senas': (lambda p: p['asistio'], '(Ventas + señas) ÷ leads que se presentaron.'),
    'presentacion_rate': (lambda p: p['asistio'], 'Leads con la oferta presentada ÷ leads que se presentaron.'),
}
SHOW = {'show_rate': (None, 'Promedio de todas las llamadas: se presentaron ÷ las que ya pasaron con resultado '
                            '(se presentó, no show, canceló o reagendó) o sin reportar.'),
        'show_1': ('primera', 'Primeras llamadas: se presentaron ÷ las que ya pasaron.'),
        'show_2': ('segunda', 'Segundas llamadas: se presentaron ÷ las que ya pasaron.')}


def _fila_agenda(user, f):
    from app.reporte_dia.comun import hora_local
    from app.services.segunda_llamada import ROTULO
    return [f['cliente'], hora_local(user, f['fecha']), ROTULO.get(f.get('segunda_de')) or ROTULO_LLAMADA[tipo(f)],
            ESTADO_TXT[grupo(f)]]


def registros(user, dia, clave, ctx):
    """{cols, filas, como} de un número contado desde las agendas del día, o None si no es de acá."""
    filas = [f for f in (ctx.get('filas') or []) if f.get('tipo_llamada') != 'momentum']
    r = ctx.get('resumen') or {}
    cols = ['Lead', 'Hora', 'Llamada', 'Resultado']
    if clave.startswith(('first_call_', 'second_call_', 'l1_', 'l2_')):
        t = 'primera' if clave.startswith(('first', 'l1_')) else 'segunda'
        est = COL_GRUPO.get(clave.split('_call_')[-1] if '_call_' in clave else clave[3:], 'x')
        if est == 'x':
            return None
        sel = [f for f in filas if tipo(f) == t and (est is None or grupo(f) == est)]
        return {'cols': cols, 'filas': [_fila_agenda(user, f) for f in sel],
                'como': f"{'Primeras' if t == 'primera' else 'Segundas'} llamadas del día."}
    if clave in SHOW:
        t, como = SHOW[clave]
        sel = [f for f in filas if f.get('base_show_up') and (t is None or tipo(f) == t)]
        si = sum(1 for f in sel if f.get('asistio'))
        return {'cols': cols, 'filas': [_fila_agenda(user, f) for f in sel],
                'como': f"{como} Hoy: {si} de {len(sel)}." if sel else como}
    if clave in PERSONA:
        cond, como = PERSONA[clave]
        lista = [p for p in r.get('lista') or [] if cond(p)]
        return {'cols': ['Lead', 'Llamadas', 'En qué terminó'],
                'filas': [[p['nombre'], ' → '.join(f"{c['l']} {c['hora']}" for c in p['llamadas']), p['resultado']['l']]
                          for p in lista],
                'como': como}
    if clave == 'revenue':
        return {'cols': ['Lead', 'Tipo', 'Monto', 'Hora', 'Dónde'], 'filas': _filas_revenue(user, dia),
                'como': 'Lo vendido hoy, no lo cobrado: el total que acordó pagar cada venta o seña nueva '
                        '(el precio del programa). Una seña de US$ 150 por un programa de US$ 1.500 suma 1.500.'}
    return None


def _filas_revenue(user, dia):
    from app.models.sale import Sale
    from app.reporte_dia.closer_detalle import _fila_venta, _ventas
    from app.services.deuda_service import total_de
    from app.services.revenue_comercial import _adentro
    ini, fin = CloserService._day_bounds_utc(user, dia)
    salida, vistas = [], set()
    for bucket, s in _ventas(user, dia):
        venta = db.session.get(Sale, s.sale_id) if s.sale_id else None
        if venta is None or venta.id in vistas or venta.status != 'active' or not _adentro(venta.sold_at, ini, fin):
            continue
        vistas.add(venta.id)
        fila = _fila_venta(user, bucket, s)
        fila[2] = f"US$ {round(total_de(venta) or 0):,}".replace(',', '.')
        salida.append(fila)
    return salida
