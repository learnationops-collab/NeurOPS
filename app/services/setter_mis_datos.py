"""Mis datos del setter: su dashboard, contado desde el Inbox (ADR-W601).

El setter ya no carga el reporte a mano: el reporte se arma con el Inbox (`reporte_inbox`), así que el dashboard
cuenta lo mismo y de la misma fuente, para el período que elija. Cada número es una lista: lo que se manda son las
conversaciones (y las agendas) de cada etapa, con su día, su canal y su grupo; el frontend cuenta, filtra por canal
y arma el día a día con esas mismas listas, así el número y la lista no pueden divergir.

Las listas:
  · entrantes      conversaciones cuyo primer mensaje del lead cayó en el período; grupo: cual, sin, nolead, inab.
  · cualificados   los entrantes cualificados; grupo: la etapa en que están hoy.
  · dolor          las que en el período llegaron a Dolor o más adelante (Oferta, Link); grupo: la etapa de hoy.
  · ofertas        lo mismo, desde Oferta. Una que saltó etapas cuenta en las anteriores: el embudo siempre baja.
  · links          a las que se les mandó el link de agenda (`primer_link`); grupo: la etapa de hoy.
  · aperturas      a las que el setter les escribió a mano por primera vez; grupo: resp o sin.
  · seguimientos   follow-ups; grupo: «etapa:resp» o «etapa:sin» (entrantes, dolor, oferta, link o una agregada).
  · bienvenidas    las hechas; grupo: resp o sin.
  · agendas        las generadas (`ComercialService.generadas`, una por persona y por fecha de creación); grupo:
                   el resultado (por_venir, sin_reporte, asistio, venta, no_show, cancelo, reagendo, descalificada).

Comparar (`agregado`): lo mismo, pero solo cuántos hay por día, canal y grupo, sin nombres: el de otro setter o el
del equipo no muestra con quién habló.
"""
import logging
from collections import Counter
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from app.automatizaciones import reporte_inbox
from app.automatizaciones.fases import NOMBRES
from app.services import paises_lectura
from app.services.comercial_service import ComercialService

logger = logging.getLogger(__name__)

UTC = ZoneInfo('UTC')
# Más que esto no se cuenta de una vez: el Inbox se lee mensaje por mensaje.
TOPE_DIAS = 93
_ETAPA_LINK = {'confirmacion': 'agendo', 'link': 'link', 'nolead': 'nolead', 'inabrible': 'inab'}


def zona_de(usuario):
    try:
        return ZoneInfo(usuario.timezone or 'UTC')
    except Exception:  # zona mal cargada: UTC, como el reporte
        return UTC


def _dia(iso, zona):
    """El día local de un instante ISO en UTC (`...Z` o sin zona)."""
    if not iso:
        return None
    en = datetime.fromisoformat(iso.replace('Z', ''))
    if en.tzinfo is None:
        en = en.replace(tzinfo=UTC)
    return en.astimezone(zona).date().isoformat()


def _item(x, zona, grupo):
    return {'id': x['id'], 'quien': x['quien'], 'fase': NOMBRES.get(x.get('fase'), x.get('fase')),
            'canal': x.get('canal'), 'en': x['en'], 'dia': _dia(x['en'], zona), 'grupo': grupo}


def _respondido(hechos, respondidos):
    claves = Counter((x['id'], x['en']) for x in respondidos)
    salida = []
    for x in hechos:
        k = (x['id'], x['en'])
        salida.append((x, 'resp' if claves[k] > 0 else 'sin'))
        if claves[k] > 0:
            claves[k] -= 1
    return salida


def _llegaron(detalle, zona, etapas):
    """Las conversaciones que pasaron por alguna de esas etapas del embudo, una vez cada una, con la primera fecha."""
    primera = {}
    for etapa in etapas:
        for x in detalle.get(f'embudo.{etapa}', []):
            if x['id'] not in primera or x['en'] < primera[x['id']]['en']:
                primera[x['id']] = x
    return [_item(x, zona, x.get('fase') or 'sin_fase') for x in primera.values()]


def _grupo_agenda(f):
    key = f['post_call']['key']
    if key == 'pendiente':
        return 'sin_reporte' if f.get('ya_paso') else 'por_venir'
    if key == 'venta' or f.get('con_venta'):
        return 'venta'
    if f.get('asistio'):
        return 'asistio'
    return key if key in ('no_show', 'cancelo', 'reagendo', 'descalificada') else 'otro'


def listas(setter, desde, hasta):
    """Las listas del período de un setter (ver el docstring del módulo), con el país de cada agenda."""
    from app.automatizaciones.reporte_inbox import _dia_utc
    tz = setter.timezone
    zona = zona_de(setter)
    ini, _ = _dia_utc(desde, tz)
    _, fin = _dia_utc(hasta, tz)
    r = reporte_inbox.contar_rango(setter.id, ini, fin)
    d = r['detalle']

    entrantes, cualificados = [], []
    for canal in ('anuncios', 'inbound'):
        ids = lambda k: {x['id'] for x in d.get(f'{canal}.{k}', [])}  # noqa: E731
        leads, nolead, inab = ids('leads'), ids('no_lead'), ids('inabribles')
        for x in d.get(f'{canal}.entrantes', []):
            g = ('inab' if x['id'] in inab else 'nolead' if x['id'] in nolead
                 else 'cual' if x['id'] in leads else 'sin')
            entrantes.append(_item(x, zona, g))
            if g == 'cual':
                cualificados.append(_item(x, zona, x.get('fase') or 'sin_fase'))

    dolor = _llegaron(d, zona, ('dolor', 'oferta', 'link'))
    ofertas = _llegaron(d, zona, ('oferta', 'link'))
    links = [_item(x, zona, _ETAPA_LINK.get(x.get('fase'), 'antes')) for x in d.get('embudo.link', [])]
    aperturas = [_item(x, zona, g) for canal in ('anuncios', 'inbound')
                 for x, g in _respondido(d.get(f'{canal}.ap_entrantes', []), d.get(f'{canal}.ap_entrantes_resp', []))]
    seguimientos = [_item(x, zona, f'{k.split(".", 1)[1]}:{g}') for k, v in d.items() if k.startswith('followups.')
                    for x, g in _respondido(v, d.get(f'followups_respondidos.{k.split(".", 1)[1]}', []))]
    bienvenidas = [_item(x, zona, g) for x, g in
                   _respondido(d.get('bienvenidas.hechas', []), d.get('bienvenidas.respondidas', []))]

    generadas = ComercialService.generadas(desde, hasta, setter_id=setter.id)
    paises_lectura.con_pais(generadas)
    usuarios = r.get('usuarios') or {}
    agendas = []
    for f in generadas:
        ig = (f.get('ig') or '').strip().lstrip('@').lower()
        creada = f.get('creada')
        agendas.append({'id': f['id'], 'quien': f.get('ig') or f.get('cliente'), 'cliente': f.get('cliente'),
                        'en': f'{creada}Z' if creada and '+' not in creada else creada, 'dia': _dia(f.get('creada'), zona), 'cita': f.get('fecha'),
                        'canal': usuarios.get(ig), 'grupo': _grupo_agenda(f), 'pais': f.get('pais'),
                        'pais_label': paises_lectura.ETIQUETAS.get(f.get('pais'))})
    return {'entrantes': entrantes, 'cualificados': cualificados, 'dolor': dolor, 'ofertas': ofertas, 'links': links, 'aperturas': aperturas,
            'seguimientos': seguimientos, 'bienvenidas': bienvenidas, 'agendas': agendas}


def agregado(ls):
    """{lista: [[dia, canal, grupo, n], ...]}: las mismas listas, solo contadas."""
    return {k: [[*c, n] for c, n in Counter((x['dia'], x['canal'], x['grupo']) for x in v).items()]
            for k, v in ls.items()}


def limites(desde, hasta):
    if hasta < desde:
        desde, hasta = hasta, desde
    if (hasta - desde).days + 1 > TOPE_DIAS:
        desde = hasta - timedelta(days=TOPE_DIAS - 1)
    return desde, hasta


def anterior(desde, hasta):
    """Con qué se compara el período: si arranca el 1 y no pasa de un mes, los mismos días del mes anterior (del 1 al 18
    de diciembre contra del 1 al 18 de noviembre); hasta una semana, los mismos días de la semana anterior; si no, el tramo
    de igual largo justo antes."""
    import calendar
    if desde.day == 1 and desde.month == hasta.month and desde.year == hasta.year:
        mes = date(desde.year - (desde.month == 1), 12 if desde.month == 1 else desde.month - 1, 1)
        ultimo = calendar.monthrange(mes.year, mes.month)[1]
        entero = hasta.day == calendar.monthrange(hasta.year, hasta.month)[1]  # el mes completo: el anterior completo
        return mes, mes.replace(day=ultimo if entero else min(hasta.day, ultimo))
    largo = (hasta - desde).days + 1
    if largo <= 7:  # hoy o esta semana: los mismos días de la semana anterior
        return desde - timedelta(days=7), hasta - timedelta(days=7)
    return desde - timedelta(days=largo), desde - timedelta(days=1)


def wins(setter_id, desde, hasta):
    from app.services import setter_analitica
    try:
        return setter_analitica.wins_de(setter_analitica.pares_de(desde, hasta, setter_id))
    except Exception as e:
        logger.error(f"[setter_mis_datos] wins {setter_id}: {e}")
        return []
