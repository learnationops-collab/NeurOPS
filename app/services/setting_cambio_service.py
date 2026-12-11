"""Marketing › Setting › Change (ADR-W502, ADR-W520): cómo se movió cada cifra de Setting día por día, y qué la movió.

Desde ADR-W520 la pantalla muestra una cifra por vez, en grande, y la filtra y la abre por funnel, campaña, conjunto,
creativo y palabra clave. Para eso el backend no arma las series: manda las **unidades** más chicas que se pueden
sumar —una por palabra clave y anuncio de Meta— con sus siete sumas por día (gasto, resultados de Meta, entrantes,
cualificados, agendas, ventas y cash) en el período, el anterior del mismo largo y la semana anterior. La pantalla
suma las unidades que pasan el filtro y calcula cada cifra (las tasas, sobre las sumas) con las mismas cuentas.

De qué anuncio es cada cosa:
  · gasto y resultados de Meta: del anuncio, exacto (`MetaGastoDiario`).
  · entrantes, cualificados, agendas y ventas: del anuncio del que vino el DM cuando el motor lo guardó
    (`anuncios_atribucion_service.anuncios_por_persona`); si no, del anuncio principal de su palabra (el que más gastó),
    como hace la tabla de palabras con el conjunto (ADR del 04/11/2026). Una palabra sin anuncios de Setting queda
    «Sin anuncio».
  · el gasto viejo cargado a mano (hasta julio de 2026) que la tabla suma y Meta no trae, al anuncio principal.

Los totales son los de la tabla de palabras clave (`anuncios_service.tablero`): mismas entradas, agendas por fecha de
alta y ventas por el día del cobro.
"""
from collections import defaultdict
from datetime import date, datetime, timedelta

from app import db
from app.models import FinancialSale, MetaAnuncio, MetaGastoDiario
from app.models.marketing import clave_de_reporte
from app.services import anuncios_atribucion_service, anuncios_service

# Lo que se suma día a día, en el orden de los índices de cada unidad.
SUMAS = ('gasto', 'meta', 'entrantes', 'cualificados', 'agendas', 'ventas', 'cash')
# `de`: una tasa es (arriba / abajo) * por. `mejor: 'bajo'`: un costo, que baja cuando mejora.
DEFS = [
    {'key': 'gasto', 'label': 'Gasto', 'unidad': '$', 'tone': 'warning', 'help': 'Lo que gastó Meta cada día en los anuncios de Setting.'},
    {'key': 'meta', 'label': 'Resultados de Meta', 'unidad': '', 'tone': 'info', 'help': 'Conversaciones que Meta cuenta cada día (clic + vista).'},
    {'key': 'entrantes', 'label': 'Entrantes', 'unidad': '', 'tone': 'brand-secondary', 'help': 'Leads que escribieron una palabra clave, por el día en que entraron.'},
    {'key': 'cualificados', 'label': 'Cualificados', 'unidad': '', 'tone': 'success', 'help': 'Entrantes del día que quedaron cualificados.'},
    {'key': 'pct_cualif', 'label': '% cualificación', 'unidad': '%', 'tone': 'success', 'tipo': 'tasa',
     'help': 'Cualificados sobre entrantes.', 'de': ('cualificados', 'entrantes', 100)},
    {'key': 'costo_lead', 'label': '$ / lead', 'unidad': '$', 'tone': 'cat-3', 'tipo': 'tasa', 'mejor': 'bajo',
     'help': 'Gasto sobre entrantes.', 'de': ('gasto', 'entrantes', 1)},
    {'key': 'costo_cualif', 'label': '$ / cualificado', 'unidad': '$', 'tone': 'cat-3', 'tipo': 'tasa', 'mejor': 'bajo',
     'help': 'Gasto sobre cualificados.', 'de': ('gasto', 'cualificados', 1)},
    {'key': 'agendas', 'label': 'Agendas', 'unidad': '', 'tone': 'info', 'help': 'Agendas de Setting por el día en que se tomaron.'},
    {'key': 'costo_agenda', 'label': '$ / agenda', 'unidad': '$', 'tone': 'cat-3', 'tipo': 'tasa', 'mejor': 'bajo',
     'help': 'Gasto sobre agendas.', 'de': ('gasto', 'agendas', 1)},
    {'key': 'ventas', 'label': 'Ventas', 'unidad': '', 'tone': 'success', 'help': 'Ventas nuevas de Setting por el día del cobro.'},
    {'key': 'cash', 'label': 'Cash collected', 'unidad': '$', 'tone': 'brand-secondary', 'help': 'Lo cobrado de las ventas nuevas, neto de comisiones.'},
    {'key': 'roas', 'label': 'ROAS', 'unidad': 'x', 'tone': 'success', 'tipo': 'tasa',
     'help': 'Cash collected sobre gasto.', 'de': ('cash', 'gasto', 1)},
]


def _dias(desde, hasta):
    return [(desde + timedelta(days=i)).isoformat() for i in range((hasta - desde).days + 1)]


def _iso(fecha):
    if isinstance(fecha, str):
        return fecha[:10]
    return (fecha.date() if hasattr(fecha, 'date') else fecha).isoformat()


def _contexto(desde, hasta):
    """Lo que vale para los tres rangos: los anuncios de Setting, el principal de cada palabra, de qué anuncio vino cada
    persona y la palabra de cada anuncio viejo. `desde`..`hasta` cubre los tres rangos."""
    from app.services.anuncios_claves_service import _clave_de_cada_anuncio
    anuncios = {a.meta_ad_id: a for a in MetaAnuncio.query.filter(MetaAnuncio.embudo == 'setting')}
    gasto = dict(db.session.query(MetaGastoDiario.meta_ad_id, db.func.sum(MetaGastoDiario.gasto))
                 .filter(MetaGastoDiario.fecha >= desde, MetaGastoDiario.fecha <= hasta,
                         MetaGastoDiario.meta_ad_id.in_(list(anuncios) or ['-']))
                 .group_by(MetaGastoDiario.meta_ad_id).all())
    principal = {}
    candidatos = sorted(anuncios.values(), key=lambda a: (gasto.get(a.meta_ad_id) or 0, a.estado == 'ACTIVE',
                                                          a.creado_at or datetime.min), reverse=True)
    for a in candidatos:
        if a.clave:
            principal.setdefault(clave_de_reporte(a.clave), a.meta_ad_id)
    return {'anuncios': anuncios, 'principal': principal, 'de_persona': anuncios_atribucion_service.anuncios_por_persona(),
            'clave_de_anuncio': _clave_de_cada_anuncio()}


def _celdas(desde, hasta, ctx):
    """{(clave, meta_ad_id): [[valor por día] por cada una de SUMAS]} del rango."""
    dias = _dias(desde, hasta)
    pos = {d: i for i, d in enumerate(dias)}
    n = len(dias)
    celdas = defaultdict(lambda: [[0.0] * n for _ in SUMAS])
    anuncios, principal, de_persona = ctx['anuncios'], ctx['principal'], ctx['de_persona']

    def sumar(clave, ad, k, fecha, valor):
        i = pos.get(_iso(fecha))
        if i is not None and valor:
            celdas[(clave or '', ad or '')][k][i] += valor

    def anuncio_de(persona, clave_original, clave):
        ad = de_persona.get((persona, clave_original))
        return ad if ad in anuncios else principal.get(clave)

    # Gasto y resultados de Meta: de cada anuncio. El gasto, solo el de los que tienen palabra (como la tabla).
    gasto_meta = defaultdict(float)
    for ad, fecha, gasto, mensajes in db.session.query(
            MetaGastoDiario.meta_ad_id, MetaGastoDiario.fecha, db.func.sum(MetaGastoDiario.gasto),
            db.func.sum(MetaGastoDiario.mensajes)) \
            .filter(MetaGastoDiario.fecha >= desde, MetaGastoDiario.fecha <= hasta,
                    MetaGastoDiario.meta_ad_id.in_(list(anuncios) or ['-'])) \
            .group_by(MetaGastoDiario.meta_ad_id, MetaGastoDiario.fecha):
        clave = clave_de_reporte(anuncios[ad].clave) if anuncios[ad].clave else ''
        if clave:
            sumar(clave, ad, 0, fecha, float(gasto or 0))
            gasto_meta[(clave, _iso(fecha))] += float(gasto or 0)
        sumar(clave, ad, 1, fecha, int(mensajes or 0))
    # Lo que la tabla suma de gasto y Meta no trae (lo cargado a mano hasta julio de 2026), al anuncio principal.
    por_clave, _sin_clave, _moneda = anuncios_service._gasto(desde, hasta, ctx['clave_de_anuncio'])
    for clave, fechas in por_clave.items():
        for fecha, monto in fechas.items():
            resto = monto - gasto_meta.get((clave, fecha), 0)
            if resto > 0.005:
                sumar(clave, principal.get(clave), 0, fecha, resto)

    desde_dt, hasta_dt = anuncios_service._limites(desde, hasta)
    for e in anuncios_service.entradas_del_periodo(desde_dt, hasta_dt, ctx['clave_de_anuncio']):
        clave = clave_de_reporte(e['clave'])
        ad = anuncio_de(e['persona'], e['clave'], clave)
        sumar(clave, ad, 2, e['dia'], 1)
        if e['calificacion'] == 'true':
            sumar(clave, ad, 3, e['dia'], 1)

    agendas, _sin = anuncios_service._agendas(desde_dt, hasta_dt, ctx['clave_de_anuncio'])
    for clave_original, a in agendas.items():
        clave = clave_de_reporte(clave_original)
        for persona, alta in zip(a['personas'], a['altas']):
            sumar(clave, anuncio_de(persona, clave_original, clave), 4, alta, 1)

    ventas = anuncios_service._ventas(desde_dt, hasta_dt, ctx['clave_de_anuncio'])[0]
    cobros = {cid: (clave, neto) for clave, v in ventas.items() for cid, neto in v['cobros_venta']}
    ids = list(cobros)
    for i in range(0, len(ids), 500):
        for cid, cuando, persona in db.session.query(FinancialSale.id, FinancialSale.date, FinancialSale.person_uuid) \
                .filter(FinancialSale.id.in_(ids[i:i + 500])):
            clave_original, neto = cobros[cid]
            clave = clave_de_reporte(clave_original)
            ad = anuncio_de(persona, clave_original, clave)
            sumar(clave, ad, 5, cuando, 1)
            sumar(clave, ad, 6, cuando, neto)
    return celdas


def _compacto(sumas):
    """{índice de la suma: valores}, sin las sumas en cero: la mayoría de las unidades no tienen ventas."""
    if not sumas:
        return None
    salida = {str(k): [round(v, 2) for v in vals] for k, vals in enumerate(sumas) if any(vals)}
    return salida or None


def vista(desde, hasta):
    """Ver el docstring del módulo. `unidades`: [{palabra, anuncio, campana, conjunto, funnel, v: {actual, previo,
    semana}}], cada rango `{índice de SUMAS: [valor por día]}` alineado día por día con `dias`."""
    from app.automatizaciones.bandeja import funnel_de_campana
    from app.services.setting_analizar_service import _funnels
    largo = (hasta - desde).days + 1
    rangos = {'actual': (desde, hasta), 'previo': (desde - timedelta(days=largo), desde - timedelta(days=1))}
    semana = (desde - timedelta(days=7), hasta - timedelta(days=7))
    if semana != rangos['previo']:
        rangos['semana'] = semana
    ctx = _contexto(min(a for a, _b in rangos.values()), hasta)
    celdas = {k: _celdas(a, b, ctx) for k, (a, b) in rangos.items()}
    funnel_de_palabra = {c: (lista[0]['funnel'] if lista else None) for c, lista in _funnels().items()}

    unidades = []
    for clave, ad in sorted({u for c in celdas.values() for u in c}):
        v = {k: _compacto(c.get((clave, ad))) for k, c in celdas.items()}
        if not any(v.values()):
            continue
        a = ctx['anuncios'].get(ad)
        unidades.append({
            'palabra': clave or 'Sin palabra clave',
            'anuncio': (a.nombre or ad) if a else 'Sin anuncio',
            'campana': (a.campana or 'Sin campaña') if a else 'Sin campaña',
            'conjunto': (a.conjunto or 'Sin conjunto') if a else 'Sin conjunto',
            'funnel': (funnel_de_campana(a.campana) if a else None) or funnel_de_palabra.get(clave),
            'v': v,
        })
    return {
        'dias': _dias(desde, hasta), 'hoy': date.today().isoformat(),
        'sumas': list(SUMAS), 'metricas': DEFS, 'unidades': unidades,
        'referencias': {k: {'start': a.isoformat(), 'end': b.isoformat()} for k, (a, b) in rangos.items() if k != 'actual'},
    }
