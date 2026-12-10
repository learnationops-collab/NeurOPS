"""La señal de verificación contra Meta para todo lo que lee Marketing (ADR-W489).

La misma regla que Setting › Analizar (ADR-W487): igual a Meta es robusto; menos de 5% de diferencia, validado; hasta 15%,
revisar; más, no coincide; sin uno de los lados, sin dato. La pantalla de Analizar la calcula en `cuentas.js` con la misma
regla: si cambia acá, cambia allá.

Cada palabra clave de Setting se verifica en dos cosas:
  · mensajes: las conversaciones que escribieron la palabra contra los resultados de Meta (clic + vista);
  · gasto: el que Work reparte a la palabra contra el de Meta.
De esas dos sale su veredicto (el peor). Una palabra que no queda validada tiene costos y tasas que no se leen como
ciertos: Rendimiento la marca y Learnito lo dice al lado del número.
"""
import logging
import time

logger = logging.getLogger(__name__)

NIVELES = ('robusto', 'ok', 'rev', 'mal', 'gris')
ROTULO = {'robusto': 'Robusto', 'ok': 'Validado', 'rev': 'Revisar', 'mal': 'No coincide', 'gris': 'Sin dato'}
# Qué cifra manda (ADR-W496): el gasto, Meta; las conversaciones, Work; una palabra que no cuadra se decide por lo de después.
CRITERIO = 'Su costo por conversación es solo una pista: decidí con sus agendas, ventas y ROAS.'
REGLA = 'Robusto: igual a Meta. Validado: menos de 5% de diferencia. Revisar: hasta 15%. No coincide: más de 15%.'
MARGEN = 2
VIGENCIA = 300
_cache = {}


def veredicto(a, b, margen=0):
    """`margen`: en conteos chicos, hasta cuántas unidades de diferencia se toman como validado (2 conversaciones de 5
    son el 40%, pero no dicen nada)."""
    if a is None or b is None:
        return 'gris'
    if round(float(a), 4) == round(float(b), 4):
        return 'robusto'
    d = abs(a - b) / (abs(b) or 1)
    return 'ok' if d < 0.05 or abs(a - b) <= margen else 'rev' if d <= 0.15 else 'mal'


def peor(lista):
    """El peor de varios veredictos; uno sin dato no deja que el resto quede robusto ni validado."""
    return next((x for x in ('mal', 'rev', 'gris', 'ok', 'robusto') if x in lista), 'gris')


def validado(x):
    return x in ('robusto', 'ok')


def _comparacion(work, meta, margen=0):
    return {'work': work, 'meta': meta, 'veredicto': veredicto(work, meta, margen)}


def _calcular(desde, hasta, gasto_work):
    from app.services import setting_analizar_conversaciones as conv
    from app.services.setting_analizar_service import _meta
    meta = _meta(desde, hasta)
    # Un día que Meta no trae se saca de los dos lados: el resto se sigue comparando.
    sin_dato = set(meta['dias_sin_dato'])
    work = conv.resumen([c for c in conv.nuevas(desde, hasta) if c['dia'].isoformat() not in sin_dato])
    claves = {}
    for clave, m in meta['claves'].items():
        if not (m.get('gasto') or m.get('mensajes')):
            continue
        meta_mensajes = m.get('mensajes')
        mensajes = _comparacion(work['por_clave'].get(clave, 0), meta_mensajes, MARGEN)
        gasto = _comparacion(gasto_work.get(clave), m.get('gasto'))
        claves[clave] = {'mensajes': mensajes, 'gasto': gasto, 'veredicto': peor([mensajes['veredicto'], gasto['veredicto']])}
    total = _comparacion(work['conversaciones'], meta['conversaciones'])
    return {'desde': desde.isoformat(), 'hasta': hasta.isoformat(), 'regla': REGLA, 'dias_sin_dato': meta['dias_sin_dato'],
            'mensajes': total, 'veredicto': peor([total['veredicto']] + [c['veredicto'] for c in claves.values()]),
            'claves': claves}


def del_periodo(desde, hasta, tablero):
    """La verificación del período; `tablero`: el de `anuncios_service.tablero` (de ahí el gasto de cada palabra en Work).
    None si no se pudo calcular: lo que la lee sigue sin la señal."""
    gasto_work = {f['clave']: round(float(f.get('gasto') or 0), 2) for f in tablero.get('filas') or [] if f.get('clave')}
    llave = (desde, hasta, tuple(sorted(gasto_work.items())))
    ahora = time.monotonic()
    if llave in _cache and ahora - _cache[llave][0] < VIGENCIA:
        return _cache[llave][1]
    try:
        valor = _calcular(desde, hasta, gasto_work)
    except Exception as e:  # la señal no puede tumbar la pantalla ni a Learnito
        logger.error(f'verificacion_meta {desde}..{hasta}: {e}')
        return None
    _cache[llave] = (ahora, valor)
    if len(_cache) > 50:
        _cache.pop(next(iter(_cache)))
    return valor


def anotar(tablero, desde, hasta):
    """Le pone a cada fila de palabra clave su `verificacion` y al tablero la del período (`verificacion`)."""
    v = del_periodo(desde, hasta, tablero)
    tablero['verificacion'] = v
    if v:
        for f in tablero.get('filas') or []:
            if f.get('clave') in v['claves']:
                f['verificacion'] = v['claves'][f['clave']]
    return tablero


def aviso(v):
    """Una línea para un reporte en texto: qué no coincide con Meta y qué no se puede leer como cierto. None si todo cuadra."""
    if not v:
        return None
    flojas = [(k, c) for k, c in v['claves'].items() if not validado(c['veredicto'])]
    partes = []
    if not validado(v['mensajes']['veredicto']):
        m = v['mensajes']
        partes.append(f"los mensajes entrantes ({ROTULO[m['veredicto']].lower()}: Work {m['work']}, Meta {m['meta'] if m['meta'] is not None else 'sin dato'})")
    for k, c in flojas:
        cual = 'mensajes' if not validado(c['mensajes']['veredicto']) else 'gasto'
        x = c[cual]
        partes.append(f"{k} ({ROTULO[c['veredicto']].lower()} en {cual}: Work {x['work']}, Meta {x['meta']})")
    faltan = f" (sin {len(v['dias_sin_dato'])} día(s) que Meta no trae)" if v['dias_sin_dato'] else ''
    if not partes:
        return f"Verificado con Meta: {ROTULO[v['veredicto']].lower()}{faltan}."
    extra = f'; y {len(partes) - 5} más' if len(partes) > 5 else ''
    return f'No cuadra con Meta{faltan}: ' + '; '.join(partes[:5]) + extra + '. ' + CRITERIO
