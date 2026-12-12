"""Lo que solo lee del broadcast de los talleres (ADR-W259, ADR-W526): el historial y el resumen de cada taller."""
from datetime import date, timedelta

from app import db
from app.models import WorkshopEvent
from app.models.whatsapp_taller import WaPasoTaller, WaPlanTaller
from app.whatsapp import audiencia
from app.whatsapp.taller import _conteos, _iso, estandar, paso_json, valores


def historial(semanas=26, limite=40):
    """Marketing › Workshop › Broadcasts (ADR-W526): los talleres que tienen broadcast, el más nuevo primero, con sus
    pasos tal como salieron (texto, a quién, cuándo y cómo les fue). Solo lee: no crea planes ni calcula audiencias."""
    filas = (db.session.query(WaPlanTaller, WorkshopEvent).join(WorkshopEvent, WorkshopEvent.id == WaPlanTaller.event_id)
             .filter(WorkshopEvent.date >= date.today() - timedelta(weeks=semanas))
             .order_by(WorkshopEvent.date.desc()).limit(limite).all())
    conteos = _conteos([p.lote for plan, _ in filas for p in plan.pasos if p.lote])
    return [{'id': e.id, 'nombre': e.name, 'fecha': e.date.isoformat(), 'inicio_at': _iso(e.inicio_at),
             'etiqueta': plan.etiqueta, 'variables': valores(e), 'pasos': [paso_json(p, e, conteos) for p in plan.pasos]}
            for plan, e in filas if plan.pasos]


def resumenes(evento_ids):
    """Para la fila de cada taller en Próximos: {id: {contactos, pasos, programados, lanzados}}."""
    planes = WaPlanTaller.query.filter(WaPlanTaller.event_id.in_(evento_ids)).all() if evento_ids else []
    salida = {}
    for plan in planes:
        estados = [p.estado for p in plan.pasos]
        salida[plan.event_id] = {
            'contactos': len(audiencia.miembros(plan.etiqueta)), 'pasos': len(estados),
            'programados': estados.count(WaPasoTaller.PROGRAMADO), 'lanzados': estados.count(WaPasoTaller.LANZADO),
        }
    hay_estandar = bool(estandar() and estandar().pasos)
    return {'talleres': salida, 'estandar': hay_estandar}
