"""Marketing › Setting › Change (ADR-W502): cómo se movió cada cifra de Setting día por día.

Devuelve la forma de la Variabilidad de Dirección comercial (`comercial_variabilidad`), así la pantalla
reusa el mismo componente (barras, curva, mapa; comparar, picos y caídas, tendencia):

  · `dias`, `hoy` y `series`: una por cifra (gasto, resultados de Meta, entrantes, cualificados, % de
    cualificación, costos, agendas, ventas, cash collected y ROAS). Cada una con sub-series por funnel
    (Todas, Lead magnet, Direct sale) y, en lo que se suma, `personas`: las palabras que más trajeron,
    para repartir cada día (la capa se llama «Palabras» en Marketing).
  · `previo` y `semana` en cada sub-serie, y `referencias` con sus rangos: el período anterior del mismo
    largo y la semana anterior, día contra día.

Las cifras salen del mismo tablero que la tabla de palabras clave (`anuncios_service.tablero`): entrantes,
cualificados, gasto y agendas por día de cada palabra; las ventas, por el día del cobro; los resultados
de Meta, de `MetaGastoDiario.mensajes`.
"""
from collections import defaultdict
from datetime import date, timedelta

from app import db
from app.models import MetaAnuncio, MetaGastoDiario
from app.models.marketing import clave_de_reporte
from app.services import anuncios_service

MAX_PALABRAS = 6
FUNNELS = (('Todas', None, 'brand-secondary'), ('Lead magnet', 'lead_magnet', 'info'), ('Direct sale', 'direct', 'brand-secondary'))
# Lo que se suma día a día, en el orden de los índices de `_por_dia`.
SUMAS = ('gasto', 'meta', 'entrantes', 'cualificados', 'agendas', 'ventas', 'cash')
DEFS = [
    {'key': 'gasto', 'label': 'Gasto', 'unidad': '$', 'tone': 'warning', 'help': 'Lo que gastó Meta cada día en los anuncios de Setting.'},
    {'key': 'meta', 'label': 'Resultados de Meta', 'unidad': '', 'tone': 'info', 'help': 'Conversaciones que Meta cuenta cada día (clic + vista).'},
    {'key': 'entrantes', 'label': 'Entrantes', 'unidad': '', 'tone': 'brand-secondary', 'help': 'Leads que escribieron una palabra clave, por el día en que entraron.'},
    {'key': 'cualificados', 'label': 'Cualificados', 'unidad': '', 'tone': 'success', 'help': 'Entrantes del día que quedaron cualificados.'},
    {'key': 'pct_cualif', 'label': '% cualificación', 'unidad': '%', 'tone': 'success', 'tipo': 'tasa',
     'help': 'Cualificados sobre entrantes de cada día. Arriba, el promedio de los días con entrantes.', 'de': ('cualificados', 'entrantes', 100)},
    {'key': 'costo_lead', 'label': '$ / lead', 'unidad': '$', 'tone': 'cat-3', 'tipo': 'tasa',
     'help': 'Gasto del día sobre sus entrantes.', 'de': ('gasto', 'entrantes', 1)},
    {'key': 'costo_cualif', 'label': '$ / cualificado', 'unidad': '$', 'tone': 'cat-3', 'tipo': 'tasa',
     'help': 'Gasto del día sobre sus cualificados.', 'de': ('gasto', 'cualificados', 1)},
    {'key': 'agendas', 'label': 'Agendas', 'unidad': '', 'tone': 'info', 'help': 'Agendas de Setting por el día en que se tomaron.'},
    {'key': 'costo_agenda', 'label': '$ / agenda', 'unidad': '$', 'tone': 'cat-3', 'tipo': 'tasa',
     'help': 'Gasto del día sobre sus agendas.', 'de': ('gasto', 'agendas', 1)},
    {'key': 'ventas', 'label': 'Ventas', 'unidad': '', 'tone': 'success', 'help': 'Ventas nuevas de Setting por el día del cobro.'},
    {'key': 'cash', 'label': 'Cash collected', 'unidad': '$', 'tone': 'brand-secondary', 'help': 'Lo cobrado de las ventas nuevas cada día, neto de comisiones.'},
    {'key': 'roas', 'label': 'ROAS', 'unidad': 'x', 'tone': 'success', 'tipo': 'tasa',
     'help': 'Cash collected del día sobre el gasto del día.', 'de': ('cash', 'gasto', 1)},
]


def _dias(desde, hasta):
    return [(desde + timedelta(days=i)).isoformat() for i in range((hasta - desde).days + 1)]


def _por_dia(desde, hasta):
    """{clave: {fecha: [gasto, meta, entrantes, cualificados, agendas, ventas, cash]}} y {clave: nombre}."""
    from app.models import FinancialSale
    tablero = anuncios_service.tablero(desde, hasta, detalle=True)
    salida = defaultdict(lambda: defaultdict(lambda: [0.0] * len(SUMAS)))
    nombres = {}
    cobros = {}
    for f in tablero['filas']:
        clave = f['clave'] or ''
        nombres[clave] = f['nombre']
        for fecha, (n, calif, gasto, agendas, *_resto) in f['dias'].items():
            x = salida[clave][fecha]
            x[0] += gasto
            x[2] += n
            x[3] += calif
            x[4] += agendas
        for i, neto in f.get('_ventas') or []:
            cobros[i] = (clave, neto)
    for i in range(0, len(ids := list(cobros)), 500):
        for cid, cuando in db.session.query(FinancialSale.id, FinancialSale.date).filter(FinancialSale.id.in_(ids[i:i + 500])):
            clave, neto = cobros[cid]
            x = salida[clave][(cuando.date() if hasattr(cuando, 'date') else cuando).isoformat()]
            x[5] += 1
            x[6] += neto
    for clave, fecha, mensajes in db.session.query(MetaAnuncio.clave, MetaGastoDiario.fecha, db.func.sum(MetaGastoDiario.mensajes)) \
            .join(MetaAnuncio, MetaAnuncio.meta_ad_id == MetaGastoDiario.meta_ad_id) \
            .filter(MetaAnuncio.embudo == 'setting', MetaGastoDiario.fecha >= desde, MetaGastoDiario.fecha <= hasta) \
            .group_by(MetaAnuncio.clave, MetaGastoDiario.fecha):
        salida[clave_de_reporte(clave) if clave else ''][fecha.isoformat()][1] += int(mensajes or 0)
    return salida, nombres


def _vals(datos, claves, dias, i):
    return [round(sum(datos[c][d][i] for c in claves if d in datos[c]), 2) for d in dias]


def _serie_de(defn, datos, claves, dias):
    """Los valores de una cifra por día para esas palabras: lo que se suma, sumado; una tasa, sobre las sumas."""
    if 'de' not in defn:
        return _vals(datos, claves, dias, SUMAS.index(defn['key']))
    arriba, abajo, por = defn['de']
    a, b = _vals(datos, claves, dias, SUMAS.index(arriba)), _vals(datos, claves, dias, SUMAS.index(abajo))
    return [round(x * por / y, 2) if y else 0 for x, y in zip(a, b)]


def _alinear(vals, largo):
    return [vals[i] if i < len(vals) else None for i in range(largo)]


def series(desde, hasta):
    from app.services.setting_analizar_service import _funnels
    dias = _dias(desde, hasta)
    largo = len(dias)
    datos, nombres = _por_dia(desde, hasta)
    funnel_de = {c: (lista[0]['funnel'] if lista else None) for c, lista in _funnels().items()}

    rangos = {'previo': (desde - timedelta(days=largo), desde - timedelta(days=1))}
    semana = (desde - timedelta(days=7), hasta - timedelta(days=7))
    if semana != rangos['previo']:
        rangos['semana'] = semana
    otros = {k: (_por_dia(a, b)[0], _dias(a, b)) for k, (a, b) in rangos.items()}

    def claves_de(d, funnel):
        return [c for c in d if funnel is None or funnel_de.get(c) == funnel]

    # Las palabras de cada funnel que más trajeron en el período: las que reparten cada día.
    total = lambda c: sum(v[2] for v in datos[c].values()) + sum(v[0] for v in datos[c].values()) / 100  # noqa: E731
    salida = []
    for defn in DEFS:
        subs = []
        for rotulo, funnel, tono in FUNNELS:
            claves = claves_de(datos, funnel)
            if funnel and not claves:
                continue
            sub = {'label': rotulo, 'tone': tono if funnel else defn['tone'], 'vals': _serie_de(defn, datos, claves, dias)}
            for k, (d, ds) in otros.items():
                sub[k] = _alinear(_serie_de(defn, d, claves_de(d, funnel), ds), largo)
            if 'de' not in defn:
                top = sorted((c for c in claves if c), key=total, reverse=True)[:MAX_PALABRAS]
                personas = [{'nombre': nombres.get(c, c), 'k': j, 'vals': _serie_de(defn, datos, [c], dias)} for j, c in enumerate(top)]
                resto = [c for c in claves if c not in top]
                vals_resto = _serie_de(defn, datos, resto, dias)
                if any(vals_resto):
                    personas.append({'nombre': 'Otras', 'otros': True, 'vals': vals_resto})
                if len(personas) > 1:
                    sub['personas'] = personas
            subs.append(sub)
        s = {k: v for k, v in defn.items() if k != 'de'}
        salida.append({**s, 'series': subs} if len(subs) > 1 else {**s, **{k: v for k, v in subs[0].items() if k != 'label'}})
    return {
        'dias': dias, 'hoy': date.today().isoformat(), 'series': salida,
        'referencias': {k: {'start': a.isoformat(), 'end': b.isoformat()} for k, (a, b) in rangos.items()},
    }
