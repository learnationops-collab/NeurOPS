"""Marketing › Rendimiento › Setting (ADR-W444, W449): cada palabra clave del período juzgada contra referencias.

Una fila por palabra clave con gasto o entrantes: gasto, entrantes, cualificados, quién descalificó, agendas, agendas A+B y
ventas (cobradas en el período y por cohorte: las de quienes entraron en el período, aunque compren después). Las cifras
salen de `anuncios_service.tablero` (las mismas de la tabla de Palabras clave), así que suman igual. La pantalla calcula
costos, tonos, veredicto y diagnóstico: acá solo se cuenta.

Referencias (`MarketingReferencia`): cifra por cifra, un valor fijo o el promedio histórico, que es el total de las
palabras clave en los 90 días anteriores al período (sin el período). Los mínimos de volumen y los días de madurez
también son referencias.
"""
import logging
import time as reloj
from collections import defaultdict
from datetime import date, datetime, timedelta

from sqlalchemy import func

from app import db
from app.models import Ad, FinancialSale, MarketingReferencia, MetaAnuncio, MetaGastoDiario
from app.services import anuncios_service
from app.services.anuncios_claves_service import _en_tandas
from app.services.comercial_service import ComercialService, venta_completada
from app.services.commission_service import cash_neto
from app.services.marketing_formulas import dividir
from app.services.segmentos_lectura import de_agendas_del_libro

logger = logging.getLogger(__name__)

CIFRAS = ('ent', 'cual', 'pcual', 'age', 'ab', 'cac', 'roas')
MINIMOS = ('min_e', 'min_a', 'min_v', 'madurez')
MODOS = ('hist', 'fijo')
POR_DEFECTO = {'ent': 8, 'cual': 15, 'pcual': 40, 'age': 70, 'ab': 60, 'cac': 450, 'roas': 3,
               'min_e': 20, 'min_a': 5, 'min_v': 3, 'madurez': 21}
HISTORIA_DIAS = 90
_BUENOS = ('A', 'B')
_MEMORIA = {}  # {(desde, hasta): (cuándo, filas)}: la historia de 90 días tarda y no cambia en el día
_VIGENCIA = 3600


def _primera_actividad():
    """{clave: fecha} del primer rastro de cada palabra clave: el anuncio creado o el primer gasto en Meta."""
    primera = {}
    for clave, cuando in db.session.query(Ad.clave, func.min(Ad.created_at)).filter(Ad.clave.isnot(None)).group_by(Ad.clave):
        if cuando:
            primera[clave] = cuando.date()
    for clave, fecha in db.session.query(MetaAnuncio.clave, func.min(MetaGastoDiario.fecha)) \
            .join(MetaGastoDiario, MetaGastoDiario.meta_ad_id == MetaAnuncio.meta_ad_id) \
            .filter(MetaAnuncio.clave.isnot(None), MetaGastoDiario.gasto > 0).group_by(MetaAnuncio.clave):
        if fecha and (clave not in primera or fecha < primera[clave]):
            primera[clave] = fecha
    return primera


def _ventas_de_cohorte(personas_por_clave, desde):
    """{clave: (ventas, new cash)} de las personas que entraron por esa palabra en el período, cobradas desde el inicio
    del período hasta hoy. Un cobro sin persona no se puede seguir y no cuenta."""
    uuids = {p for ps in personas_por_clave.values() for p in ps}
    compras = defaultdict(list)
    inicio = datetime.combine(desde, datetime.min.time())
    for tanda in _en_tandas(uuids):
        for cobro in FinancialSale.query.filter(FinancialSale.person_uuid.in_(tanda), FinancialSale.date >= inicio):
            if venta_completada(cobro) and ComercialService.clasificar_venta(cobro)[2]:
                compras[cobro.person_uuid].append(cash_neto(cobro))
    salida = {}
    for clave, personas in personas_por_clave.items():
        montos = [m for p in personas for m in compras.get(p, [])]
        salida[clave] = (len(montos), round(sum(montos), 2))
    return salida


def _filas(desde, hasta):
    tablero = anuncios_service.tablero(desde, hasta, detalle=True)
    filas = [f for f in tablero['filas'] if f['clave'] and not f['archivado']]
    segmento = de_agendas_del_libro({i for f in filas for i in f['_agenda_ids']})
    personas = {f['clave']: {p for _, p in f['_leads'] if p and not str(p).startswith('conversacion:')} for f in filas}
    cohorte = _ventas_de_cohorte(personas, desde)
    primera = _primera_actividad()
    hoy = date.today()
    salida = []
    for f in filas:
        vc, ncc = cohorte.get(f['clave'], (0, 0.0))
        inicio = primera.get(f['clave'])
        salida.append({
            'clave': f['clave'], 'nombre': f['nombre'], 'campana': f['campana'], 'conjunto': f['conjunto'],
            'gasto': round(f['gasto'], 2), 'entrantes': f['entrantes'], 'cualificados': f['calificados'],
            'desc': {m: f.get(f'desc_{m}', 0) for m in ('apertura', 'setter', 'formulario', 'closer')},
            'agendas': f['agendas'], 'agendas_ab': sum(1 for i in f['_agenda_ids'] if segmento.get(i) in _BUENOS),
            'ventas': f['ventas'], 'new_cash': round(f['new_cash'], 2),
            'ventas_cohorte': vc, 'new_cash_cohorte': ncc,
            'dias': (hoy - inicio).days if inicio else None,
        })
    salida.sort(key=lambda r: (-r['gasto'], -r['entrantes'], r['nombre']))
    return salida, tablero['moneda']


def _filas_recordadas(desde, hasta):
    ahora = reloj.monotonic()
    guardado = _MEMORIA.get((desde, hasta))
    if guardado and ahora - guardado[0] < _VIGENCIA:
        return guardado[1]
    resultado = _filas(desde, hasta)
    for k in [k for k, (t, _) in _MEMORIA.items() if ahora - t >= _VIGENCIA]:
        del _MEMORIA[k]
    _MEMORIA[(desde, hasta)] = (ahora, resultado)
    return resultado


def historia(antes_de):
    """El promedio histórico de cada cifra: el total de las palabras clave en los 90 días anteriores a `antes_de`.
    Las ventas son por cohorte, como en la tabla."""
    desde, hasta = antes_de - timedelta(days=HISTORIA_DIAS), antes_de - timedelta(days=1)
    filas, _ = _filas_recordadas(desde, hasta)
    t = {k: sum(r[k] for r in filas) for k in ('gasto', 'entrantes', 'cualificados', 'agendas', 'agendas_ab',
                                               'ventas_cohorte', 'new_cash_cohorte')}
    g = t['gasto']
    valores = {
        'ent': dividir(g, t['entrantes']), 'cual': dividir(g, t['cualificados']),
        'pcual': dividir(t['cualificados'] * 100, t['entrantes'], 1), 'age': dividir(g, t['agendas']),
        'ab': dividir(t['agendas_ab'] * 100, t['agendas'], 1), 'cac': dividir(g, t['ventas_cohorte']),
        'roas': dividir(t['new_cash_cohorte'], g),
    }
    return {'desde': desde.isoformat(), 'hasta': hasta.isoformat(), 'valores': valores}


def referencias(antes_de=None):
    """{'cifras': {clave: {modo, fijo, hist}}, 'minimos': {clave: valor}, 'historia': {desde, hasta}}."""
    guardadas = {r.clave: r for r in MarketingReferencia.query.all()}
    hist = historia(antes_de or date.today())
    cifras = {}
    for k in CIFRAS:
        r = guardadas.get(k)
        cifras[k] = {'modo': r.modo if r and r.modo in MODOS else 'hist',
                     'fijo': r.valor if r and r.valor is not None else POR_DEFECTO[k],
                     'hist': hist['valores'][k]}
    minimos = {k: (guardadas[k].valor if k in guardadas and guardadas[k].valor is not None else POR_DEFECTO[k]) for k in MINIMOS}
    return {'cifras': cifras, 'minimos': minimos, 'historia': {'desde': hist['desde'], 'hasta': hist['hasta']}}


def guardar_referencias(cuerpo, quien):
    """`cuerpo`: {'cifras': {clave: {modo, fijo}}, 'minimos': {clave: valor}}; lo que no viene no cambia."""
    cambios = {}
    for k, v in (cuerpo.get('cifras') or {}).items():
        if k not in CIFRAS or not isinstance(v, dict):
            raise ValueError(f'Cifra desconocida: {k}')
        if v.get('modo') not in MODOS:
            raise ValueError('El modo es «hist» o «fijo».')
        fijo = float(v.get('fijo'))
        if fijo < 0:
            raise ValueError('Una referencia no puede ser negativa.')
        cambios[k] = (v['modo'], fijo)
    for k, v in (cuerpo.get('minimos') or {}).items():
        if k not in MINIMOS:
            raise ValueError(f'Mínimo desconocido: {k}')
        valor = float(v)
        if valor < 0:
            raise ValueError('Un mínimo no puede ser negativo.')
        cambios[k] = (None, valor)
    for k, (modo, valor) in cambios.items():
        fila = db.session.get(MarketingReferencia, k) or MarketingReferencia(clave=k)
        fila.modo, fila.valor, fila.actualizado_por = modo, valor, quien
        db.session.add(fila)
    db.session.commit()
    logger.info(f'Referencias de Marketing guardadas por {quien}: {sorted(cambios)}')


def vista(desde, hasta):
    filas, moneda = _filas(desde, hasta)
    return {'desde': desde.isoformat(), 'hasta': hasta.isoformat(), 'moneda': moneda, 'filas': filas,
            'referencias': referencias(desde)}
