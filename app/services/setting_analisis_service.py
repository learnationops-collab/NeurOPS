"""Marketing › Setting › Analizar (reunión de estrategia del 07/12/2026, mockup docs/mockups/dock-marketing).

Cómo va Setting en el período, en una pantalla: el embudo con su costo por paso (desde los mensajes que cuenta Meta),
por qué no califican los leads (quién los cortó) y cuánto tardan en agendar desde que entran (la ventana de 7 días de
Instagram). No cuenta nada nuevo salvo la demora: reordena `anuncios_service.tablero`, y cada cifra abre la lista de
`fuentes_registros_service` (las de Dirección › Marketing), así suman exacto.
"""
from collections import defaultdict
from datetime import date, datetime, time
from statistics import median

from app import db
from app.models import Conversation
from app.services import anuncios_service, calificacion_service, conteo_agendas_service, meta_mensajes_service
from app.services.anuncios_claves_service import _en_tandas, _por_persona
from app.services.marketing_formulas import dividir

VENTANA_DIAS = 7  # lo que Instagram deja escribirle a un lead después de su último mensaje (etiqueta de agente humano)
TRAMOS = ((0, 1, 'Mismo día o al otro'), (2, 3, '2 a 3 días'), (4, 7, '4 a 7 días'), (8, 14, '8 a 14 días'),
          (15, None, 'Más de 14 días'))
_DE_LA_FUENTE = ('leads', 'agendas', 'show_up', 'ventas_asistieron', 'new_cash', 'gasto', 'roas_new_cash', 'cac')


def _suma(filas, clave):
    return sum(f.get(clave) or 0 for f in filas)


def _embudo(fuente, filas, gasto):
    """Los pasos del embudo de Setting con su número, el % que pasa del anterior y lo que costó cada uno."""
    pasos = [('mensajes', 'Mensajes (Meta)', _suma(filas, 'mensajes')), ('leads', 'Entrantes reales', fuente['leads']),
             ('calificados', 'Calificados', _suma(filas, 'calificados')), ('agendas', 'Agendas', fuente['agendas']),
             ('show_up', 'Se presentaron', fuente['show_up']), ('ventas_asistieron', 'Compraron', fuente['ventas_asistieron'])]
    salida, previo = [], None
    for metrica, label, n in pasos:
        salida.append({'metrica': metrica, 'label': label, 'n': n or 0, 'costo': dividir(gasto, n, 2) if n else None,
                       'pct': dividir((n or 0) * 100, previo, 1) if previo else None})
        previo = n or None
    return salida


def _por_que(filas):
    """Los entrantes del período según cómo terminaron: calificados, descalificados (por quién) y pendientes."""
    motivos = {m: _suma(filas, f'desc_{m}') for m in calificacion_service.MOTIVOS}
    return {'entrantes': _suma(filas, 'entrantes'), 'calificados': _suma(filas, 'calificados'),
            'descalificados': motivos, 'en_conversacion': _suma(filas, 'en_conversacion'),
            'sin_respuesta': _suma(filas, 'sin_respuesta')}


def _demora(desde, hasta):
    """Días desde que la persona entró por una palabra clave hasta que agendó, de quienes agendaron por Setting en el
    período (por fecha de alta). Se toma la entrada más reciente antes de agendar: es la conversación que terminó en la
    agenda. Una persona sin entrada registrada (agendó sin pasar por el Inbox ni ManyChat) no cuenta."""
    personas = [p for p in conteo_agendas_service.personas(desde, hasta, 'alta') if p['fuente'] == 'setting' and p['person_uuid']]
    uuids = {p['person_uuid'] for p in personas}
    lead_ids = set()
    for tanda in _en_tandas(uuids):
        lead_ids.update(lid for (lid,) in db.session.query(Conversation.id).filter(Conversation.person_uuid.in_(tanda)))
    entradas = defaultdict(list)  # persona: [instante en que entró por cada palabra clave]
    for persona, grupo in _por_persona(lead_ids, anuncios_service._clave_de_cada_anuncio()).items():
        primera = {}
        for creada, clave, _, _ in grupo['filas']:
            if clave:
                primera.setdefault(clave, creada)
        entradas[persona] = sorted(primera.values())
    dias = []
    for p in personas:
        tope = datetime.combine(date.fromisoformat(p['alta']), time.max)
        antes = [e for e in entradas.get(p['person_uuid'], []) if e <= tope]
        if antes:
            dias.append((date.fromisoformat(p['alta']) - antes[-1].date()).days)
    tramos = [{'label': label, 'n': sum(1 for d in dias if d >= a and (b is None or d <= b))} for a, b, label in TRAMOS]
    return {'con_dato': len(dias), 'agendas': len(personas), 'mediana': median(dias) if dias else None,
            'en_ventana': sum(1 for d in dias if d <= VENTANA_DIAS), 'ventana': VENTANA_DIAS, 'tramos': tramos}


def resumen(desde: date, hasta: date):
    tablero = anuncios_service.tablero(desde, hasta)
    filas = [f for f in tablero['filas'] if not f['archivado']]
    fuente = next(f for f in tablero['fuentes']['fuentes'] if f['key'] == 'setting')
    cifras = {k: fuente.get(k) for k in _DE_LA_FUENTE}
    return {
        'desde': desde.isoformat(), 'hasta': hasta.isoformat(), 'moneda': tablero['moneda'],
        'cifras': {**cifras, 'calificados': _suma(filas, 'calificados'), 'mensajes': _suma(filas, 'mensajes')},
        'embudo': _embudo(fuente, filas, fuente.get('gasto') or 0),
        'por_que': _por_que(filas),
        'demora': _demora(desde, hasta),
        # Los mensajes de Meta se guardan desde el 08/12/2026: un período anterior los muestra incompletos.
        'mensajes_desde': meta_mensajes_service.con_dato_desde(desde, hasta),
    }
