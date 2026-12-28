"""Setting › Dashboard › «Del lead a la agenda»: cuánto tardan en agendar desde que entran por una palabra clave (la
ventana de 7 días de Instagram; reunión de estrategia del 07/12/2026). De acá salen la cifra (`vista`) y su lista (`lista`).
"""
from collections import defaultdict
from datetime import date, datetime, time
from statistics import median

from app import db
from app.models import Conversation
from app.services import anuncios_service, conteo_agendas_service
from app.services.anuncios_claves_service import _en_tandas, _por_persona

VENTANA_DIAS = 7  # lo que Instagram deja escribirle a un lead después de su último mensaje (etiqueta de agente humano)
TRAMOS = ((0, 1, 'Mismo día o al otro'), (2, 3, '2 a 3 días'), (4, 7, '4 a 7 días'), (8, 14, '8 a 14 días'),
          (15, None, 'Más de 14 días'))
_COLUMNAS = [
    {'key': 'persona', 'header': 'Persona', 'tipo': 'texto', 'ancho': 'minmax(160px,1.5fr)'},
    {'key': 'entrada', 'header': 'Entró', 'tipo': 'fecha', 'ancho': '130px'},
    {'key': 'alta', 'header': 'Agendó', 'tipo': 'fecha', 'ancho': '130px'},
    {'key': 'dias', 'header': 'Días', 'tipo': 'numero', 'ancho': '80px'},
    {'key': 'closer', 'header': 'Closer', 'tipo': 'texto', 'ancho': 'minmax(120px,1fr)'},
]


def _filas(desde, hasta):
    """(agendas de Setting del período, las que tienen la entrada registrada con sus días). Por fecha de alta; se toma
    la entrada más reciente antes de agendar: es la conversación que terminó en la agenda."""
    personas = [p for p in conteo_agendas_service.personas(desde, hasta, 'alta') if p['fuente'] == 'setting' and p['person_uuid']]
    lead_ids = set()
    for tanda in _en_tandas({p['person_uuid'] for p in personas}):
        lead_ids.update(lid for (lid,) in db.session.query(Conversation.id).filter(Conversation.person_uuid.in_(tanda)))
    entradas = defaultdict(list)  # persona: [instante en que entró por cada palabra clave]
    for persona, grupo in _por_persona(lead_ids, anuncios_service._clave_de_cada_anuncio()).items():
        primera = {}
        for creada, clave, _, _ in grupo['filas']:
            if clave:
                primera.setdefault(clave, creada)
        entradas[persona] = sorted(primera.values())
    filas = []
    for p in personas:
        tope = datetime.combine(date.fromisoformat(p['alta']), time.max)
        antes = [e for e in entradas.get(p['person_uuid'], []) if e <= tope]
        if antes:
            filas.append({'id': str(p['agenda_id']), 'persona': p['persona'] or 'Sin nombre',
                          'entrada': antes[-1].date().isoformat(), 'alta': p['alta'], 'closer': p['closer'] or '—',
                          'dias': (date.fromisoformat(p['alta']) - antes[-1].date()).days})
    return personas, filas


def _en_tramo(dias, tramo):
    return dias >= tramo[0] and (tramo[1] is None or dias <= tramo[1])


def vista(desde, hasta):
    personas, filas = _filas(desde, hasta)
    dias = [f['dias'] for f in filas]
    return {'con_dato': len(dias), 'agendas': len(personas), 'mediana': median(dias) if dias else None,
            'en_ventana': sum(1 for d in dias if d <= VENTANA_DIAS), 'ventana': VENTANA_DIAS,
            'tramos': [{'label': t[2], 'n': sum(1 for d in dias if _en_tramo(d, t))} for t in TRAMOS]}


def lista(desde, hasta, valor=None):
    """Las personas que suman: un tramo (su rótulo), `ventana` (dentro de los 7 días) o todas."""
    _personas, filas = _filas(desde, hasta)
    tramo = next((t for t in TRAMOS if t[2] == valor), (0, VENTANA_DIAS) if valor == 'ventana' else (0, None))
    filas = sorted((f for f in filas if _en_tramo(f['dias'], tramo)), key=lambda f: (f['dias'], f['persona']))
    return {'columnas': _COLUMNAS, 'filas': filas, 'resumen': f'{len(filas):,} personas'}
