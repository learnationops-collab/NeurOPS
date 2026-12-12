"""Planificador: las series diarias de las que sale todo (11/12/2026, ADR-W547).

Un valor por día y por cifra, de `desde` a `hasta`. La pantalla suma con ellas cualquier ventana (el mes,
7, 30, 60 o 90 días), arma la historia mes a mes (las cuotas de cada mes) y dibuja las tendencias; acá no
hay ninguna definición nueva:

  · agendas, show up, presentaciones, ventas y señas: las agendas de Closing por fecha de reunión
    (`ComercialService.agendas`, sin el triage ni las Momentum, como Analizar);
  · cash, en neto, partido en ventas nuevas, cuotas, señas y el resto: los cobros del Closing
    (`ComercialService.ventas` + `area_venta.de_closing`);
  · leads y calificados de Setting, agendas por fuente (fecha de alta) y gasto por embudo: el tablero de
    Marketing (`anuncios_service.tablero`);
  · leads de Workshop: los clics al grupo de WhatsApp de las landings (`workshop_meta_service`).
"""
import logging
from datetime import timedelta

import pytz

logger = logging.getLogger(__name__)

AGENDAS = ('agendas', 'base', 'asistieron', 'presentaciones', 'ventas', 'senas')
COBROS = ('cash', 'cash_nuevas', 'cash_cuotas', 'cash_senas', 'n_nuevas', 'n_cuotas', 'n_senas')
MARKETING = ('leads_set', 'calificados', 'gasto_set', 'gasto_ws', 'leads_ws', 'ag_set', 'ag_ws', 'ag_otras')
CLAVES = AGENDAS + COBROS + MARKETING

ZONA = pytz.timezone('America/La_Paz')


def dia_de(valor):
    return valor[:10] if valor else None


def filas(desde, hasta):
    """(agendas de Closing, cobros del Closing) del período: las mismas filas que cuenta Analizar."""
    from app.services.area_venta import de_closing
    from app.services.comercial_analitica import _sin_triage
    from app.services.comercial_service import ComercialService

    agendas = [f for f in _sin_triage(ComercialService.agendas(desde, hasta)) if f.get('tipo_llamada') != 'momentum']
    return agendas, de_closing(ComercialService.ventas(desde, hasta))


def _de_agendas(agendas, pos, s):
    for f in agendas:
        i = pos.get(dia_de(f.get('fecha')))
        if i is None:
            continue
        s['agendas'][i] += 1
        s['base'][i] += 1 if f['base_show_up'] else 0
        if f['asistio']:
            s['asistieron'][i] += 1
            s['presentaciones'][i] += 1 if f['presento'] else 0
        clave = f['post_call']['key']
        if clave in ('venta', 'sena'):
            s['ventas' if clave == 'venta' else 'senas'][i] += 1


def _de_cobros(ventas, pos, s):
    for f in ventas:
        i = pos.get(dia_de(f.get('fecha')))
        if i is None:
            continue
        neto = f['monto_neto']
        s['cash'][i] += neto
        tipo = 'nuevas' if f['es_venta'] else {'cuota': 'cuotas', 'seña': 'senas'}.get(f['tipo_pago']['key'])
        if tipo:
            s[f'cash_{tipo}'][i] += neto
            s[f'n_{tipo}'][i] += 1


def _de_marketing(desde, hasta, pos, s):
    from app.services import anuncios_service

    tablero = anuncios_service.tablero(desde, hasta)
    for fila in tablero['filas']:
        if fila['archivado']:
            continue
        for fecha, v in fila['dias'].items():
            if fecha in pos:
                s['leads_set'][pos[fecha]] += v[0]
                s['calificados'][pos[fecha]] += v[1]
    for embudo, clave in (('setting', 'gasto_set'), ('workshop', 'gasto_ws')):
        for e in tablero['embudos']:
            if e['embudo'] == embudo:
                for fecha, gasto in e['dias'].items():
                    if fecha in pos:
                        s[clave][pos[fecha]] += gasto
    fuentes = tablero['fuentes']
    por_fuente = {f['key']: f['agendas_dias'] for f in fuentes['fuentes']}
    por_fuente['otras'] = fuentes['otras']['agendas_dias']
    for fuente, clave in (('setting', 'ag_set'), ('workshop', 'ag_ws'), ('otras', 'ag_otras')):
        for fecha, n in (por_fuente.get(fuente) or {}).items():
            if fecha in pos:
                s[clave][pos[fecha]] += n


def _de_workshop(desde, hasta, pos, s):
    """Los clics al grupo de WhatsApp por día (hora de Bolivia), con el filtro de `_landings_entre`."""
    from app import db
    from app.api.metrics import EVENTO_CLIC_WHATSAPP
    from app.models import LandingTracking
    from app.services.workshop_meta_service import _limites_utc

    inicio, fin = _limites_utc(desde, hasta, ZONA)
    consulta = db.session.query(LandingTracking.created_at).filter(
        LandingTracking.evento == EVENTO_CLIC_WHATSAPP, LandingTracking.created_at >= inicio,
        LandingTracking.created_at < fin, LandingTracking.utm_campaign.isnot(None),
        ~LandingTracking.page_path.like('%/replay%'))
    for (creado,) in consulta:
        local = pytz.utc.localize(creado).astimezone(ZONA).date().isoformat()
        if local in pos:
            s['leads_ws'][pos[local]] += 1


def series(desde, hasta, agendas, ventas):
    """`{clave: [valor por día]}` de `desde` a `hasta`, y qué bloques no se pudieron leer (`sin`)."""
    from app import db

    n = (hasta - desde).days + 1
    pos = {(desde + timedelta(days=i)).isoformat(): i for i in range(n)}
    s = {c: [0.0] * n for c in CLAVES}
    _de_agendas(agendas, pos, s)
    _de_cobros(ventas, pos, s)
    sin = []
    for nombre, leer in (('marketing', _de_marketing), ('workshop', _de_workshop)):
        try:
            leer(desde, hasta, pos, s)
        except Exception as e:
            # Sin Marketing el Planificador sigue: proyecta el cierre, sin la parte de anuncios.
            logger.error(f"planificador_series {nombre}: {e}")
            db.session.rollback()
            sin.append(nombre)
    return {c: [round(v, 2) for v in valores] for c, valores in s.items()}, sin

