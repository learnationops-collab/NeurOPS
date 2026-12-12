"""Los que entraron al grupo del taller y no agendaron pasan a la lista de la campaña («Lista antiguos», ADR-W564).

Los teléfonos salen de los grupos de leads (el nuevo y los de cada conjunto) que leyó la extensión «Work» (ADR-W561).
Corre una vez por taller, 24 h después del inicio: así entran las agendas del pitch y de esa noche. Los que agendan
más tarde no reciben la invitación igual: la campaña saltea a los que agendaron en los últimos 30 días.
Sin teléfonos leídos (Dari no abrió los grupos con la extensión) no hace nada y lo vuelve a mirar hasta 7 días después.
"""
import logging
from datetime import datetime, timedelta

from app import db
from app.models import WorkshopEvent

logger = logging.getLogger(__name__)

ESPERA = timedelta(hours=24)
VENTANA = timedelta(days=7)
MARCA = 'lista_antiguos'  # en `vivo_horas`: cuándo se pasaron


def _telefonos(evento):
    from app.services.extension_service import DE_LEADS

    salida = set()
    for g in (evento.wa_grupos or {}).values():
        if g.get('rol') in DE_LEADS:
            salida.update(g.get('telefonos') or [])
    return salida


def _agendados(evento):
    from app.services import workshop_agendas_service as agendas

    filas = agendas.agendas_de_talleres([evento], 'America/Argentina/Buenos_Aires')['filas']
    return {''.join(c for c in str(f.get('telefono') or '') if c.isdigit())[-8:] for f in filas if f.get('telefono')}


def pasar(evento, ahora=None):
    """Suma a la lista de la campaña a los del grupo que no agendaron y deja la marca. Commitea. None sin teléfonos."""
    from app.whatsapp import audiencia, campana

    ahora = ahora or datetime.utcnow()
    telefonos = _telefonos(evento)
    if not telefonos:
        return None
    agendados = _agendados(evento)
    filas = [{'telefono': t, 'nombre': None} for t in sorted(telefonos) if t[-8:] not in agendados]
    resultado = audiencia.sumar(campana.config().etiqueta, filas, None, ahora)
    horas = dict(evento.vivo_horas or {})
    horas[MARCA] = ahora.isoformat() + 'Z'
    evento.vivo_horas = horas
    db.session.commit()
    return {**resultado, 'agendaron': len(telefonos) - len(filas)}


def vuelta(ahora=None):
    """Los talleres que empezaron hace entre 24 h y 7 días y todavía no pasaron su grupo a la lista."""
    ahora = ahora or datetime.utcnow()
    talleres = (WorkshopEvent.query.filter(WorkshopEvent.inicio_at.isnot(None),
                                           WorkshopEvent.inicio_at <= ahora - ESPERA,
                                           WorkshopEvent.inicio_at >= ahora - VENTANA).all())
    hechos = []
    for evento in talleres:
        if MARCA in (evento.vivo_horas or {}):
            continue
        try:
            r = pasar(evento, ahora)
        except Exception as e:
            db.session.rollback()
            logger.error(f'No se pudo pasar el grupo del taller {evento.date} a la lista: {e}')
            continue
        if r:
            logger.info(f'Taller {evento.date}: grupo a la lista de la campaña {r}')
            hechos.append((evento.id, r))
    return hechos
