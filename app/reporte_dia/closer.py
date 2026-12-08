"""Reporte único del closer: números, pendientes, candidatos y guardado en `closer_daily_reports`.

Las llamadas, las personas, el show up, el cierre y el cash salen de las agendas y cobros del día contados
como el dashboard (`closer_dia`, ADR-W423); el resto (seguimientos, confirmaciones, decisores) sigue en
`CloserService.compute_daily_report_fields`, y los referidos en `get_daily_activity_summary`. Lo único a
mano son los slots.
"""
import logging
from datetime import datetime

from app import db
from app.models import CloserDailyReport
from app.reporte_dia import closer_dia
from app.reporte_dia.comun import hora_local, pct, plural
from app.services.closer_service import CloserService

logger = logging.getLogger(__name__)

FUENTE = 'Salen de tus agendas y ventas en Work.'
FUENTE_DETALLE = 'Agendas y ventas de Work'
MANO = (('slots', 'Slots', 'Slots disponibles'),)
CORREGIBLES = ()
# `auto` cuenta las llamadas desde las agendas del día (`closer_dia`): necesita el contexto.
AUTO_USA_CONTEXTO = True
OPCIONES = ['Show up', 'No show', 'Reagendado', 'Cancelado']
TIPOS_VENTA = (('pif', 'PIF'), ('deposit', 'Seña'), ('split', 'Split'), ('installment', 'Cuotas'),
               ('renewal', 'Renovación'), ('upsell', 'Upsell'))
COLUMNAS = tuple(c.name for c in CloserDailyReport.__table__.columns
                 if c.name not in ('id', 'closer_id', 'date', 'is_non_working_day', 'created_at',
                                   'reflection_victory', 'reflection_opportunity', 'reflections'))
# Lo que se muestra en el historial y en el promedio de 7 días.
HIST = (('cash', 'Cash', 'usd', 'sum'), ('ventas', 'Ventas', 'n', 'sum'), ('show_rate', 'Show up', '%', 'avg'))
# Lo que no tiene columna en `closer_daily_reports` (por persona, neto, revenue) se guarda en `DailyClose.data`.
CALCULADOS = ('personas', 'personas_asistieron', 'ventas_p', 'senas_p', 'no_cerradas', 'cash_neto', 'revenue',
              'show_base', 'show_asistieron', 'seg_pendientes')
# El desglose del cash en la vista compacta (ADR-W431): solo se muestra lo que tuvo cobros.
GRUPOS_CASH = (('nuevo', 'Nuevo', ('pif', 'split', 'deposit')), ('cuotas', 'Cuotas', ('installment',)),
               ('upsell', 'Upsell', ('upsell',)), ('renovacion', 'Renovación', ('renewal',)))
# A qué tabla de Mi cartera lleva cada kpi.
KPI_IR = {'cash': 'ventas', 'revenue': 'ventas', 'show_rate': 'agendas', 'close_llamada': 'agendas'}
TTL_COMISION = 120
_COMISION = {}


def fila(user, dia):
    return CloserDailyReport.query.filter_by(closer_id=user.id, date=dia).first()


def filas_rango(user, desde, hasta):
    return {r.date: r for r in CloserDailyReport.query.filter(
        CloserDailyReport.closer_id == user.id, CloserDailyReport.date >= desde, CloserDailyReport.date <= hasta)}


def mano_de_fila(row):
    return {'slots': row.slots} if row is not None and row.slots else {}


def valores_de_fila(row):
    return {c: (getattr(row, c) or 0) for c in COLUMNAS}


def contexto(user, dia):
    """Las agendas del día (las filas de Mi cartera) y el atraso de días anteriores."""
    ctx = {'filas': [], 'atraso': None, 'resumen': None}
    try:
        # El día LOCAL del closer, con la 1ª/2ª del dashboard (antes: el día UTC de Mi cartera).
        ctx['filas'] = closer_dia.filas_del_dia(user, dia)
    except Exception as e:
        logger.error(f"[reporte closer] agendas de {user.id} {dia}: {e}")
        db.session.rollback()
    ctx['resumen'] = closer_dia.resumen(user, dia, ctx['filas'])
    try:
        ctx['atraso'] = CloserService.get_previous_days_pending(user.id, dia)
    except Exception as e:
        logger.error(f"[reporte closer] atraso de {user.id} {dia}: {e}")
        db.session.rollback()
    return ctx


def auto(user, dia, ctx):
    vals = dict(CloserService.compute_daily_report_fields(user.id, dia))
    vals.pop('slots', None)
    actividad = CloserService.get_daily_activity_summary(user.id, dia)
    vals['referrals_sourced'] = actividad.get('referidos_capturados', 0)
    vals['referrals_scheduled'] = actividad.get('referidos_capturados', 0)
    # Llamadas, presentaciones y lo que no tiene columna, contados como el dashboard (ADR-W423).
    r = (ctx or {}).get('resumen')
    vals.update(closer_dia.a_columnas(r))
    vals.update(closer_dia.extra(r))
    vals['seg_pendientes'] = _seguimientos_pendientes(user, dia)
    return vals


def _seguimientos_pendientes(user, dia):
    """Los seguimientos que tocaban hasta ese día y siguen sin hacerse (la lista del paso Seguimientos)."""
    from app.services.closer_followup_service import CloserFollowUpService
    try:
        return sum(len(v) for v in CloserFollowUpService.get_today_grouped(user.id, dia.isoformat()).values())
    except Exception as e:
        logger.error(f"[reporte closer] seguimientos pendientes de {user.id} {dia}: {e}")
        db.session.rollback()
        return None


def _comision(user, cash_dia):
    """{dia, mes, tasa}: la comisión del cash del día y la que va del mes (la de la tarjeta del mazo).
    La del mes se guarda en memoria un par de minutos: el autoguardado arma el día en cada tecla."""
    import time
    hit = _COMISION.get(user.id)
    if not hit or time.time() - hit[0] > TTL_COMISION:
        from app.services.commission_service import CommissionService
        try:
            c = CommissionService.get_closer_commission(user)
            hit = (time.time(), {'tasa': c['rate'], 'mes': c['commission']})
        except Exception as e:
            logger.error(f"[reporte closer] comisión de {user.id}: {e}")
            db.session.rollback()
            return None
        if len(_COMISION) > 500:
            _COMISION.clear()
        _COMISION[user.id] = hit
    c = hit[1]
    return {'dia': round((cash_dia or 0) * c['tasa'], 2), 'mes': c['mes'], 'tasa': c['tasa']}


def _compacto(vals, d, r, cob):
    """El día en una pantalla (ADR-W431): desglose del cash, embudo de llamadas y seguimientos."""
    g = lambda k: vals.get(k) or 0  # noqa: E731
    ll = r['llamadas'] if r else None
    fugas = [('cancelo', 'Cancelaron', d['canceladas']), ('reagendo', 'Reagendaron', d['reprogramadas']),
             ('no_show', 'No show', d['no_show'])]
    if ll:
        fugas.append(('sin_resultado', 'Sin resultado', ll['primera']['sin_resultado'] + ll['segunda']['sin_resultado']))
        fugas.append(('por_ocurrir', 'Todavía no pasaron', ll['primera']['por_ocurrir'] + ll['segunda']['por_ocurrir']))
    hechos = g('follow_ups_sent') + g('recoveries_contacted')
    pendientes = vals.get('seg_pendientes')
    return {
        'cash': [{'k': k, 'l': l, 'v': round(sum((cob['por_tipo'].get(t) or {}).get('neto', 0) for t in tipos), 2)}
                 for k, l, tipos in GRUPOS_CASH if any((cob['por_tipo'].get(t) or {}).get('neto') for t in tipos)],
        'llamadas': {
            'agendas': d['agendas'], 'primeras': g('first_call_scheduled'), 'segundas': g('second_call_scheduled'),
            'fugas': [{'k': k, 'l': l, 'v': v} for k, l, v in fugas if v],
            'presentes': d['asistieron'],
            'oferta': r['presentaciones'] if r else g('offers_made'),
            'ventas': d['ventas'], 'senas': d['senas'],
            'ocupacion': d['slots_ocupados'],
        },
        'seguimientos': {'lista': hechos + (pendientes or 0), 'hechos': hechos,
                         'respondieron': g('follow_ups_replied') + g('recoveries_replied'), 'pendientes': pendientes},
    }


def sugeridos(user, dia, ctx, vals):
    """Slots: el último valor que cargó; si nunca cargó, las agendas del día."""
    previo = CloserDailyReport.query.filter(
        CloserDailyReport.closer_id == user.id, CloserDailyReport.date < dia,
        CloserDailyReport.slots.isnot(None), CloserDailyReport.slots > 0,
    ).order_by(CloserDailyReport.date.desc()).first()
    if previo:
        return {'slots': previo.slots}
    agendas = derivados(vals)['agendas']
    return {'slots': agendas} if agendas else {}


def derivados(v):
    """Las cuentas del día desde los valores. Con lo calculado por persona (`closer_dia.extra`) usa eso;
    un día viejo sin eso cae a las columnas por agenda."""
    g = lambda k: v.get(k) or 0  # noqa: E731
    agendas = g('first_call_scheduled') + g('second_call_scheduled')
    asistieron = g('first_call_attended') + g('second_call_attended')
    no_show = g('first_call_no_show') + g('second_call_no_show')
    reprog = g('first_call_rescheduled') + g('second_call_rescheduled')
    canc = g('first_call_canceled') + g('second_call_canceled')
    por_persona = v.get('personas_asistieron') is not None
    # Una seña no es una venta (ADR-W421): las ventas son todo lo demás.
    ventas = g('ventas_p') if por_persona else sum(g(f'{k}_count') for k, _ in TIPOS_VENTA if k != 'deposit')
    senas = g('senas_p') if por_persona else g('deposit_count')
    presentes = g('personas_asistieron') if por_persona else asistieron
    bruto = sum(g(f'{k}_cash_collected') for k, _ in TIPOS_VENTA)
    cash = v['cash_neto'] if v.get('cash_neto') is not None else bruto
    en_llamada = sum(g(f'{k}_in_call_cash') for k, _ in TIPOS_VENTA)
    # Show up sobre los cuatro destinos (ADR-W112), 1ª y 2ª juntas.
    base = g('show_base') if v.get('show_base') is not None else asistieron + no_show + reprog + canc
    presentes_llamada = g('show_asistieron') if v.get('show_base') is not None else asistieron
    return {
        'agendas': agendas, 'asistieron': asistieron, 'no_show': no_show, 'reprogramadas': reprog,
        'canceladas': canc, 'ventas': ventas, 'senas': senas, 'cash': round(cash, 2), 'bruto': round(bruto, 2),
        'revenue': round(g('revenue'), 2), 'in_call_cash': round(en_llamada, 2),
        'show_rate': pct(presentes_llamada, base),
        'close_llamada': pct(ventas, presentes),
        'close_senas': pct(ventas + senas, presentes),
        'slots_ocupados': pct(agendas, v.get('slots')),
    }


def kpis_de(vals):
    """{clave: v} de lo que va en los kpis y en el historial (para el promedio de 7 días)."""
    d = derivados(vals)
    return {'cash': d['cash'], 'revenue': d['revenue'], 'ventas': d['ventas'], 'show_rate': d['show_rate'],
            'close_llamada': d['close_llamada']}


def hubo_trabajo(vals, dia=None):
    return derivados(vals)['agendas'] > 0


def _sin_resultado(ctx):
    # Mismo criterio que cierre_dia_service.resumen_del_dia: ya pasó y sigue «pendiente».
    return [f for f in ctx['filas'] if f['post_call']['key'] == 'pendiente' and f['ya_paso']]


def pendientes(user, dia, ctx, vals):
    agendas = []
    for f in _sin_resultado(ctx):
        llamada = 'Segunda llamada' if f.get('tipo_llamada') == 'segunda' else 'Primera llamada'
        agendas.append({'id': f['id'], 'nombre': f['cliente'], 'hora': hora_local(user, f['fecha']),
                        'detalle': f'{llamada} sin resultado', 'opciones': list(OPCIONES)})
    avisos = []
    a = ctx.get('atraso') or {}
    for clave, uno, varios in (('confirmaciones_pendientes', 'confirmación atrasada', 'confirmaciones atrasadas'),
                               ('llamadas_sin_registrar', 'llamada sin registrar', 'llamadas sin registrar'),
                               ('seguimientos_sin_realizar', 'seguimiento atrasado', 'seguimientos atrasados')):
        if a.get(clave):
            avisos.append({'titulo': plural(a[clave], uno, varios), 'detalle': 'De días anteriores'})
    return {'agendas': agendas, 'avisos': avisos}


def _meta_seguimientos(user, dia):
    from app.services.closer_followup_service import CloserFollowUpService
    try:
        return CloserFollowUpService.get_daily_goal_progress(user.id, dia.isoformat()).get('faltan')
    except Exception as e:
        logger.error(f"[reporte closer] meta de seguimientos de {user.id}: {e}")
        return None


def _usd(v):
    return f"US$ {round(v or 0):,}".replace(',', '.')


def _subs(r, d):
    """La línea de debajo de cada kpi: de dónde sale el número."""
    if not r:
        return {}
    ll, cob = r['llamadas'], r['cobros']
    partes = [f"{closer_dia.ROTULO_LLAMADA[t]} {ll[t]['show']:g}% ({ll[t]['asistio']}/{ll[t]['base']})"
              for t in closer_dia.TIPOS if ll[t]['base']]
    n_cobros = sum(x['n'] for x in cob['por_tipo'].values())
    return {
        'cash': f"Bruto {_usd(cob['bruto'])} · {plural(n_cobros, 'cobro', 'cobros')}" if n_cobros else 'Sin cobros',
        'revenue': ('Lo vendido, no lo cobrado' if not cob['ventas_revenue']
                    else f"De {plural(cob['ventas_revenue'], 'venta o seña', 'ventas y señas')}"),
        'show_rate': ' · '.join(partes) or 'Sin llamadas que ya pasaron',
        'close_llamada': (f"Con señas: {d['close_senas']}% · {r['ventas'] + r['senas']} de {r['asistieron']}"
                          if r['asistieron'] else 'Nadie se presentó todavía'),
    }


def numeros(user, dia, ctx, vals, kpis):
    d = derivados(vals)
    g = lambda k: vals.get(k) or 0  # noqa: E731
    r = ctx.get('resumen')
    subs = _subs(r, d)
    base_show = vals.get('show_base')
    cuentas = {'show_rate': (vals.get('show_asistieron') or 0, base_show) if base_show else None,
               'close_llamada': (d['ventas'], r['asistieron']) if r and r['asistieron'] else None}
    kpis = [{**k, 'sub': subs.get(k['clave']), 'ir': KPI_IR.get(k['clave']),
             'cuenta': f"{cuentas[k['clave']][0]:g} de {cuentas[k['clave']][1]:g}" if cuentas.get(k['clave']) else None}
            for k in kpis]
    ll = r['llamadas'] if r else None
    celda = lambda k: {'clave': k, 'v': g(k)}  # noqa: E731
    filas_llamadas = [{'l': l, 'celdas': [celda(f'first_call_{k}'), celda(f'second_call_{k}')]}
                      for l, k in (('Agendas', 'scheduled'), ('Se presentaron', 'attended'), ('No show', 'no_show'),
                                   ('Reagendaron', 'rescheduled'), ('Cancelaron', 'canceled'))]
    if ll and (ll['primera']['sin_resultado'] or ll['segunda']['sin_resultado']):
        filas_llamadas.append({'l': 'Sin resultado', 'celdas': [{'clave': 'l1_sin_resultado', 'v': ll['primera']['sin_resultado']},
                                                               {'clave': 'l2_sin_resultado', 'v': ll['segunda']['sin_resultado']}]})
    cob = r['cobros'] if r else {'por_tipo': {}, 'neto': d['cash'], 'bruto': d['bruto'], 'revenue': d['revenue'], 'ventas_revenue': 0}
    partes = [{'clave': f'{k}_cash_collected', 'l': l, 'v': (cob['por_tipo'].get(k) or {}).get('neto', 0),
               'sub': plural(cob['por_tipo'][k]['n'], 'cobro', 'cobros') if k in cob['por_tipo'] else ''} for k, l in TIPOS_VENTA]
    limpio = not _sin_resultado(ctx) and not (ctx.get('atraso') or {}).get('total')
    faltan_seg = _meta_seguimientos(user, dia)
    personas = r['personas'] if r else 0
    compacto = _compacto(vals, d, r, cob)
    compacto['comision'] = _comision(user, cob['neto'])
    return {
        'fuente': FUENTE,
        'kpis': kpis,
        'closer': compacto,
        # Por persona, como el embudo del dashboard (ADR-W421): cada lead una vez aunque tenga 1ª y 2ª.
        'embudo': {'tit': 'Del día · por persona', 'unidad': 'n', 'pasos': [
            {'clave': 'personas', 'l': 'Personas', 'v': personas},
            {'clave': 'personas_asistieron', 'l': 'Se presentaron', 'v': r['asistieron'] if r else 0},
            {'clave': 'presentaciones', 'l': 'Presentación', 'v': r['presentaciones'] if r else g('offers_made')},
            {'clave': 'ventas_p', 'l': 'Ventas', 'v': d['ventas']}]},
        'personas': r['lista'] if r else [],
        'bloques': [
            {'t': 'cifras', 'tit': 'Cierre y agenda', 'en_embudo': True, 'items': [
                {'clave': 'senas_p', 'l': 'Señas', 'v': d['senas'], 'suf': ''},
                {'clave': 'no_cerradas', 'l': 'No cerradas', 'v': r['no_cerradas'] if r else None, 'suf': ''},
                {'clave': 'slots', 'l': 'Slots disponibles', 'v': vals.get('slots'), 'mano': True, 'suf': ''},
                {'clave': 'confirmations_done', 'l': 'Confirmaciones', 'v': g('confirmations_done'),
                 'suf': f"de {d['agendas']}" if d['agendas'] else ''},
                {'clave': 'decision_makers', 'l': 'Decisores', 'v': g('decision_makers'), 'suf': ''},
                {'clave': 'referrals_sourced', 'l': 'Referidos', 'v': g('referrals_sourced'), 'suf': ''}]},
            {'t': 'comparar', 'tit': 'Llamadas', 'cols': ['1ª', '2ª'], 'corr': False, 'conv': False,
             'filas': filas_llamadas},
            {'t': 'mix', 'tit': 'Cobros', 'f': 'usd', 'total': {'clave': 'cash', 'v': cob['neto']},
             'sub': f"neto · bruto {_usd(cob['bruto'])}", 'partes': partes,
             'pie': [{'clave': 'revenue', 'l': 'Revenue', 'v': cob['revenue'], 'f': 'usd'},
                     {'clave': 'in_call_cash', 'l': 'Cobrado en llamada (bruto)', 'v': d['in_call_cash'], 'f': 'usd'}]},
            {'t': 'pasos', 'tit': 'Seguimiento y recuperación', 'series': [
                {'nombre': 'Seguimientos', 'pasos': [
                    {'clave': 'follow_ups_sent', 'l': 'Contactados', 'v': g('follow_ups_sent')},
                    {'clave': 'follow_ups_replied', 'l': 'Respondieron', 'v': g('follow_ups_replied')},
                    {'clave': 'follow_ups_closed', 'l': 'Cerrados', 'v': g('follow_ups_closed')}]},
                {'nombre': 'Recuperaciones', 'pasos': [
                    {'clave': 'recoveries_contacted', 'l': 'Contactados', 'v': g('recoveries_contacted')},
                    {'clave': 'recoveries_replied', 'l': 'Respuestas', 'v': g('recoveries_replied')},
                    {'clave': 'recoveries_scheduled', 'l': 'Agendas', 'v': g('recoveries_scheduled')}]}]},
        ],
        'tasas': [
            {'clave': 'show_1', 'l': 'Show up 1ª', 'v': ll['primera']['show'] if ll else None},
            {'clave': 'show_2', 'l': 'Show up 2ª', 'v': ll['segunda']['show'] if ll else None},
            {'clave': 'presentacion_rate', 'l': 'Presentación', 'v': r['presentacion_rate'] if r else None},
            {'clave': 'close_llamada', 'l': 'Close / call', 'v': d['close_llamada']},
            {'clave': 'close_senas', 'l': 'Close con señas', 'v': d['close_senas']},
            {'clave': 'slots_ocupados', 'l': 'Slots ocupados', 'v': d['slots_ocupados']}],
        'logros': [{'l': 'Primer cobro', 'si': cob['neto'] > 0},
                   {'l': 'Día limpio', 'si': limpio},
                   {'l': 'Meta de seguimientos', 'si': faltan_seg == 0}],
    }


KPIS = (('cash', 'Cash collected', 'usd'), ('revenue', 'Revenue', 'usd'), ('show_rate', 'Show up', '%'),
        ('close_llamada', 'Close rate / call', '%'))


def candidatos(user, ctx):
    """Las personas del día para la victoria: primero las que compraron, después las que asistieron."""
    orden = {'venta': 0, 'sena': 1, 'asistio': 2, 'seguimiento': 2, 'segunda_llamada': 3}
    filas = sorted(ctx['filas'], key=lambda f: (orden.get(f['post_call']['key'], 9), f['fecha'] or ''))
    salida = []
    for f in filas:
        clave = f['post_call']['key']
        que = {'venta': 'Cerró la venta', 'sena': 'Dejó seña'}.get(clave, f['post_call']['label'])
        if clave == 'pendiente':
            que = 'Segunda llamada' if f.get('tipo_llamada') == 'segunda' else 'Primera llamada'
        hora = hora_local(user, f['fecha'])
        salida.append({'id': f"appt:{f['id']}", 'nombre': f['cliente'], 'detalle': f"{que} · {hora}" if hora else que})
    return salida


def persistir(user, dia, close, vals):
    """Vuelca los números en `closer_daily_reports` (la fila que leen Discord y la dirección)."""
    from app.reporte_dia.comun import texto_victoria
    row = fila(user, dia)
    if row is None:
        row = CloserDailyReport(closer_id=user.id, date=dia)
        db.session.add(row)
    for c in COLUMNAS:
        if c in vals:
            setattr(row, c, vals[c] if vals[c] is not None else 0)
    row.slots = vals.get('slots') or 0
    # Lo que no tiene columna, para que el día cerrado se vea igual que abierto (ADR-W423).
    from sqlalchemy.orm.attributes import flag_modified
    d = dict(close.data or {})
    d['calculados'] = {k: vals[k] for k in CALCULADOS if vals.get(k) is not None}
    close.data = d
    flag_modified(close, 'data')
    row.is_non_working_day = bool(close.is_non_working_day)
    victoria = texto_victoria(close)
    row.reflection_victory = victoria or None
    row.reflection_opportunity = close.tomorrow or None
    row.reflections = {'victory': victoria, 'opportunity': close.tomorrow or '',
                       'platform_issue': close.platform_issue or ''}
    # «Enviado»: la última vez que la persona escribió (si fue a la mañana siguiente, sale tarde).
    row.created_at = getattr(close, 'escrito_en', None) or close.updated_at or datetime.utcnow()
    return row


def discord(row):
    from app.api.public.closer import _trigger_closer_report_discord
    _trigger_closer_report_discord(row)


def ventana(user, dia):
    """(inicio, fin) UTC del día del closer, como lo usa compute_daily_report_fields."""
    return CloserService._day_bounds_utc(user, dia)
