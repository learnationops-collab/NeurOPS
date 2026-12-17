"""Marketing › Reportes del Ágora (ADR-W592, Academia ADR-425; mockup docs/mockups/reporte-marketing-agora/).

Pedido de Mario (reunión de Marketing del 16/12): a las 9:00 del equipo, lo de ayer; los lunes, además, la semana.
Y en la columna del canal, el día con su calendario (`por_dia`, GET /chat/marketing-por-dia).

Las cifras son las del hub de Marketing (`anuncios_service.tablero`, una sola consulta para todo el rango):
  · leads de Setting: los entrantes de las palabras clave sin archivar; cualificados, los suyos (en Workshop no se sabe);
  · leads de Workshop: los clics al grupo de WhatsApp desde las landings (`fuentes_service._leads_de_workshop`);
  · gasto: el de Meta por embudo (ADR-W496); agendas: por día de alta, de cada fuente.
Los costos se calculan sobre esas sumas. La tarjeta llega armada: la Academia solo la dibuja (x-chat.marketing-card).
"""
import logging
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from app.agendas_v2.operacion import ZONA_EQUIPO

logger = logging.getLogger(__name__)

CAMPOS = ('s_leads', 'w_leads', 'calif', 's_ag', 'w_ag', 's_gasto', 'w_gasto')
MAX_DIAS = 62
DIAS_SEMANA = ('lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo')
LETRAS = ('L', 'M', 'M', 'J', 'V', 'S', 'D')
# Alarma: contra las dos semanas anteriores, el % de cualificación por debajo de 3/4 o el $ / cualificado un tercio arriba.
BASE_ALARMA = 14


def hoy():
    return datetime.now(ZoneInfo(ZONA_EQUIPO)).date()


def _rango(desde, hasta):
    return [desde + timedelta(days=i) for i in range((hasta - desde).days + 1)]


def por_dia(desde, hasta):
    """{fecha ISO: {CAMPOS}} de cada día del rango (los días sin nada, en cero)."""
    from app.services import anuncios_service, fuentes_service

    out = {d.isoformat(): dict.fromkeys(CAMPOS, 0) for d in _rango(desde, hasta)}
    tb = anuncios_service.tablero(desde, hasta, base='alta')
    for f in tb['filas']:
        if f['archivado']:
            continue
        for d, v in f['dias'].items():
            if d in out:
                out[d]['s_leads'] += v[0]
                out[d]['calif'] += v[1]
    gasto = {'setting': 's_gasto', 'workshop': 'w_gasto'}
    for e in tb['embudos']:
        k = gasto.get(e.get('embudo'))
        for d, monto in ((e.get('dias') or {}).items() if k else ()):
            if str(d) in out:
                out[str(d)][k] += monto
    agendas = {'setting': 's_ag', 'workshop': 'w_ag'}
    for fuente in tb['fuentes']['fuentes']:
        k = agendas.get(fuente['key'])
        for d, n in ((fuente.get('agendas_dias') or {}).items() if k else ()):
            if str(d) in out:
                out[str(d)][k] += int(n or 0)
    for d in _rango(desde, hasta):
        out[d.isoformat()]['w_leads'] = int(fuentes_service._leads_de_workshop(d, d) or 0)
    for v in out.values():
        v['s_gasto'], v['w_gasto'] = round(v['s_gasto'], 2), round(v['w_gasto'], 2)
    return out


def _suma(datos, dias):
    c = dict.fromkeys(CAMPOS, 0)
    for d in dias:
        for k in CAMPOS:
            c[k] += (datos.get(d.isoformat()) or {}).get(k, 0)
    return _metricas(c)


def _div(a, b):
    return a / b if b else None


def _metricas(c):
    c = dict(c)
    c['leads'], c['ag'], c['gasto'] = c['s_leads'] + c['w_leads'], c['s_ag'] + c['w_ag'], c['s_gasto'] + c['w_gasto']
    c['pct'] = _div(c['calif'] * 100, c['s_leads'])
    c['cpl'], c['cpl_s'], c['cpl_w'] = _div(c['gasto'], c['leads']), _div(c['s_gasto'], c['s_leads']), _div(c['w_gasto'], c['w_leads'])
    c['cpc'] = _div(c['s_gasto'], c['calif'])
    c['cpa'], c['cpa_s'] = _div(c['gasto'], c['ag']), _div(c['s_gasto'], c['s_ag'])
    return c


def _plata(n):
    if n is None:
        return '–'
    if n >= 100:
        return f'${n:,.0f}'.replace(',', '.')
    return f'${n:.2f}'.replace('.', ',')


# Las seis cifras: clave, título, valor y extra, renglón de abajo, si mejor es subir (1) o bajar (-1), con qué se compara.
TILES = (
    ('calif', 'Cualificados', lambda c: (str(c['calif']), f"{round(c['pct'])}%" if c['pct'] is not None else ''),
     lambda c: 'solo Setting', 1, 'pct'),
    ('ag', 'Agendas', lambda c: (str(c['ag']), ''), lambda c: f"{c['s_ag']} Setting · {c['w_ag']} Workshop", 1, 'ag'),
    ('gasto', 'Gasto', lambda c: (_plata(c['gasto']), ''), lambda c: f"{_plata(c['s_gasto'])} · {_plata(c['w_gasto'])}", 0, 'gasto'),
    ('cpl', '$ / lead', lambda c: (_plata(c['cpl']), ''), lambda c: f"Setting {_plata(c['cpl_s'])} · WS {_plata(c['cpl_w'])}", -1, 'cpl'),
    ('cpc', '$ / cualificado', lambda c: (_plata(c['cpc']), ''), lambda c: 'solo Setting', -1, 'cpc'),
    ('cpa', '$ / agenda', lambda c: (_plata(c['cpa']), ''), lambda c: f"Setting {_plata(c['cpa_s'])}", -1, 'cpa'),
)


def _flecha(v, antes, mejor, puntos):
    """{texto, tono: bien | mal | ''} o None: en puntos para el %, en % para lo demás; menos de 1 pt o 3% es «=»."""
    if v is None or antes is None or not mejor:
        return None
    d = v - antes if puntos else _div((v - antes) * 100, antes)
    if d is None:
        return None
    if abs(d) < (1 if puntos else 3):
        return {'texto': '=', 'tono': ''}
    return {'texto': f"{'▲' if d > 0 else '▼'} {abs(round(d))}{' pts' if puntos else '%'}",
            'tono': 'bien' if d * mejor > 0 else 'mal'}


def _tiles(c, antes, serie=None):
    salida = []
    for k, titulo, valor, sub, mejor, cmp in TILES:
        v, extra = valor(c)
        salida.append({
            'k': k, 'titulo': titulo, 'valor': v, 'extra': extra, 'sub': sub(c),
            'dif': _flecha(c[cmp], antes[cmp], mejor, cmp == 'pct') if antes else None,
            'serie': [round(x[cmp] or 0, 2) for x in serie] if serie else None,
        })
    return salida


def _alarma(c, base):
    if c['pct'] is not None and base['pct'] and c['pct'] < base['pct'] * 0.75:
        return f"Cualificación {round(c['pct'])}% · las dos semanas anteriores, {round(base['pct'])}%"
    if c['cpc'] is not None and base['cpc'] and c['cpc'] > base['cpc'] * 4 / 3:
        return f"$ / cualificado {_plata(c['cpc'])} · las dos semanas anteriores, {_plata(base['cpc'])}"
    return None


def _cabeza(c, antes, base_txt):
    return {'leads': c['leads'], 'antes': antes['leads'], 'base': base_txt,
            'setting': c['s_leads'], 'workshop': c['w_leads']}


def tarjeta_dia(dia=None):
    """Lo de `dia` (ayer si no viene) contra el día anterior, con los últimos 7 días de cada cifra."""
    dia = dia or hoy() - timedelta(days=1)
    datos = por_dia(dia - timedelta(days=BASE_ALARMA), dia)
    c, antes = _suma(datos, [dia]), _suma(datos, [dia - timedelta(days=1)])
    serie = [_suma(datos, [d]) for d in _rango(dia - timedelta(days=6), dia)]
    previo = DIAS_SEMANA[(dia - timedelta(days=1)).weekday()]
    nombre = f"{DIAS_SEMANA[dia.weekday()]} {dia:%d/%m}"
    return {
        'tipo': 'dia', 'fecha': dia.isoformat(),
        'titulo': ('Ayer, ' if dia == hoy() - timedelta(days=1) else '') + nombre,
        'alarma': _alarma(c, _suma(datos, _rango(dia - timedelta(days=BASE_ALARMA), dia - timedelta(days=1)))),
        **_cabeza(c, antes, f'el {previo}'),
        'tiles': _tiles(c, antes, serie),
        'pie': f'Contra el {previo} · la línea, los últimos 7 días',
    }


def tarjeta_semana(lunes=None):
    """La semana de lunes a domingo (la pasada si no viene) contra la anterior, con los 7 días en barras."""
    lunes = lunes or hoy() - timedelta(days=hoy().weekday() + 7)
    dias = _rango(lunes, lunes + timedelta(days=6))
    datos = por_dia(lunes - timedelta(days=BASE_ALARMA), dias[-1])
    c, antes = _suma(datos, dias), _suma(datos, _rango(lunes - timedelta(days=7), lunes - timedelta(days=1)))
    por = [_suma(datos, [d]) for d in dias]
    mejor = max(range(7), key=lambda i: (por[i]['ag'], -i)) if any(x['ag'] for x in por) else None
    return {
        'tipo': 'semana', 'desde': lunes.isoformat(), 'hasta': dias[-1].isoformat(),
        'titulo': f'Semana del {lunes:%d/%m} al {dias[-1]:%d/%m}',
        'alarma': _alarma(c, _suma(datos, _rango(lunes - timedelta(days=BASE_ALARMA), lunes - timedelta(days=1)))),
        **_cabeza(c, antes, 'la semana anterior'),
        'barras': [{'letra': LETRAS[i], 'dia': d.day, 'leads': x['leads'], 'calif': x['calif'], 'corona': i == mejor}
                   for i, (d, x) in enumerate(zip(dias, por))],
        'tiles': _tiles(c, antes),
        'pie': 'Contra la semana anterior · ♛ el día con más agendas',
    }


def publicar(tipo='dia'):
    """Manda la tarjeta a Marketing › Reportes del Ágora (ChatNoticeApiController, `marketing`). Devuelve si salió."""
    import os

    from app.services.learnation_service import LearnationService

    if not os.environ.get('ACADEMY_API_TOKEN'):
        return False
    data = tarjeta_semana() if tipo == 'semana' else tarjeta_dia()
    sello = 'la semana' if tipo == 'semana' else 'el día'
    LearnationService._request('POST', '/chat/aviso', json={
        'canal': 'reportes-marketing', 'icono': 'sparkles', 'titulo': f"Marketing · {sello} · {data['titulo']}"[:120],
        'pie': 'Work', 'marketing': data,
    }, timeout=20)
    return True


def vuelta():
    """La de las 9:00: lo de ayer y, los lunes, también la semana pasada."""
    enviadas = 0
    for tipo in ('dia', 'semana') if hoy().weekday() == 0 else ('dia',):
        try:
            enviadas += publicar(tipo)
        except Exception as e:  # noqa: BLE001  (una que falla no frena la otra)
            logger.error(f'[REPORTE MARKETING] No salió la tarjeta {tipo}: {e}')
    return enviadas
