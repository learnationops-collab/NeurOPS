"""El link de agenda de cada taller (ADR-W683): `…/agenda/workshop/<evento>?o=w<id>`.

El código dice de qué clase viene la agenda aunque el lead reserve días después, cuando ya corre la semana de la clase
siguiente. Queda en `agenda_payload['taller_id']` (y en su copia del libro, `raw_data['agendas_v2']`) y manda sobre la
fecha en el origen guardado (`origen_service`) y en los números de cada taller (`workshop_metrics_service`). Sin
código, el taller sigue saliendo de la fecha.

Los mensajes guardan el link sin código: `con_codigo` se lo pone al mandar o copiar, así el estándar sirve para todos
los talleres.
"""
import os
import re
from datetime import timedelta

from app import db
from app.models import FinancialAgenda, WorkshopEvent

FUNNEL = 'workshop'
_CODIGO = re.compile(r'w(\d{1,9})')
_LINK = re.compile(r'(https?://[^\s"\'<>?]+/agendas-v2/agenda/' + FUNNEL + r'/[\w-]+)(\?[\w=&%-]*)?')
# Cuánto después de su semana se busca una agenda que llegó por el link de un taller.
MARGEN_LINK = timedelta(days=120)


def codigo(taller_id):
    return f'w{taller_id}'


def _taller_id(origen):
    m = _CODIGO.fullmatch(str(origen or ''))
    return int(m.group(1)) if m else None


def marcas(funnel, origen, clic=None):
    """Lo que suma a la agenda haber llegado por el funnel Workshop: el taller del link y el clic del anuncio."""
    if not funnel or funnel.get('slug') != FUNNEL:
        return {}
    tid = _taller_id(origen)
    salida = {'taller_id': tid} if tid and db.session.get(WorkshopEvent, tid) else {}
    if clic:
        salida['clic'] = clic
    return salida


def del_payload(payload):
    """El id del taller del link de esa agenda, o None."""
    tid = payload.get('taller_id') if isinstance(payload, dict) else None
    return tid if isinstance(tid, int) else None


def fijar(appt):
    """La agenda que llegó con el link de un taller es de ese taller desde que nace. No commitea."""
    tid = del_payload(appt.agenda_payload)
    if tid:
        appt.workshop_event_id, appt.atribucion = tid, 'workshop'


def al_reagendar(payload, previa):
    """El payload de una reagenda conserva el taller y el clic de la agenda original: cambiar la fecha con el link de
    otra semana no cambia quién la trajo."""
    viejo = previa.agenda_payload if isinstance(previa.agenda_payload, dict) else {}
    tid = del_payload(viejo) or previa.workshop_event_id
    salida = {k: v for k, v in payload.items() if k not in ('taller_id', 'clic')}
    if tid:
        salida['taller_id'] = tid
    clic = viejo.get('clic') or (payload.get('clic') if tid else None)
    return {**salida, 'clic': clic} if clic else salida


def con_codigo(texto, taller_id):
    """El mismo texto con el código del taller en cada link de agenda del Workshop. Cambia el de otro taller y respeta
    cualquier otro `?…` (p. ej. el de la grabación)."""
    if not texto or not taller_id:
        return texto

    def poner(m):
        cola = m.group(2) or ''
        if cola and not re.fullmatch(r'\?o=w\d+', cola):
            return m.group(0)
        return f'{m.group(1)}?o={codigo(taller_id)}'

    return _LINK.sub(poner, texto)


def url_de_regla(regla, url):
    """El link de una regla `paso:<id>` con el código del taller de ese paso; las demás reglas no son de un taller."""
    clave = regla.plantilla or ''
    if not clave.startswith('paso:') or not clave[5:].isdigit():
        return url
    from app.models.whatsapp_taller import WaPasoTaller
    paso = db.session.get(WaPasoTaller, int(clave[5:]))
    return con_codigo(url, paso.plan.event_id) if paso and paso.plan else url


def links(evento):
    """[{nombre, url}] de los eventos publicados del funnel Workshop, con el código de este taller."""
    from app.agendas_v2 import servicio

    d = servicio.colecciones()
    base = (os.environ.get('FRONTEND_URL') or 'https://work.thelearnation.com').rstrip('/')
    ids = {f['id']: f['slug'] for f in d['funnels'] if f['slug'] == FUNNEL and f.get('activo')}
    return [{'nombre': e['nombre'],
             'url': f'{base}/agendas-v2/agenda/{FUNNEL}/{e["slug"]}?o={codigo(evento.id)}'}
            for e in d['eventos']
            if e.get('funnel') in ids and e.get('activo') is not False and servicio.version_publicada(e)]


class DeLaVentana:
    """Qué agendas del libro son de los talleres con fecha en [desde, hasta] según su link."""

    def __init__(self, desde, hasta, inicio):
        self.fechas = dict(WorkshopEvent.query.with_entities(WorkshopEvent.id, WorkshopEvent.date))
        self.ids = [i for i, f in self.fechas.items() if f and desde <= f <= hasta]
        self.inicio = inicio

    def filtro(self):
        """Las que llegaron por el link aunque su alta sea de otra semana."""
        if not self.ids:
            return db.false()
        return db.and_(
            FinancialAgenda.created_at >= self.inicio, FinancialAgenda.created_at <= self.inicio + MARGEN_LINK,
            FinancialAgenda.raw_data[('agendas_v2', 'taller_id')].as_integer().in_(self.ids))

    def es_mia(self, agenda):
        """True o False si el link lo dice; None si no trae taller (decide la fecha)."""
        tid = del_payload((agenda.raw_data or {}).get('agendas_v2'))
        return tid in self.ids if tid in self.fechas else None
