"""Todos los que entraron al grupo del taller pasan a la lista de la campaña («Lista antiguos», ADR-W564 y W654).

Los teléfonos salen de los grupos de leads (el nuevo y los de cada conjunto) que leyó la extensión «Work» (ADR-W561).
Entran también los que agendaron: la campaña los saltea 30 días, y después vuelven a recibir si no compraron.
Desde 24 h y hasta 7 días después del inicio, cada vez que la extensión lee números nuevos entran esos también.
"""
import logging
from datetime import datetime, timedelta

from app import db
from app.models import WorkshopEvent

logger = logging.getLogger(__name__)

ESPERA = timedelta(hours=24)
VENTANA = timedelta(days=7)
MARCA = 'lista_antiguos'  # en `vivo_horas`: cuándo se pasaron por última vez
PASADOS = 'lista_antiguos_tel'  # en `vivo_horas`: los teléfonos que ya pasaron


def _telefonos(evento):
    from app.services.extension_service import DE_LEADS

    salida = set()
    for g in (evento.wa_grupos or {}).values():
        if g.get('rol') in DE_LEADS:
            salida.update(g.get('telefonos') or [])
    return salida


def pasar(evento, ahora=None):
    """Suma a la lista de la campaña a los del grupo y anota cuáles ya pasaron. Commitea. None si no hay nuevos."""
    from app.whatsapp import audiencia, campana

    ahora = ahora or datetime.utcnow()
    horas = dict(evento.vivo_horas or {})
    pasados = set(horas.get(PASADOS) or [])
    nuevos = _telefonos(evento) - pasados
    if not nuevos:
        return None
    filas = [{'telefono': t, 'nombre': None} for t in sorted(nuevos)]
    resultado = audiencia.sumar(campana.config().etiqueta, filas, None, ahora)
    horas[MARCA] = ahora.isoformat() + 'Z'
    horas[PASADOS] = sorted(pasados | nuevos)
    evento.vivo_horas = horas
    db.session.commit()
    return resultado


def vuelta(ahora=None):
    """Los talleres que empezaron hace entre 24 h y 7 días: pasa a la lista los números que falten."""
    ahora = ahora or datetime.utcnow()
    talleres = (WorkshopEvent.query.filter(WorkshopEvent.inicio_at.isnot(None),
                                           WorkshopEvent.inicio_at <= ahora - ESPERA,
                                           WorkshopEvent.inicio_at >= ahora - VENTANA).all())
    hechos = []
    for evento in talleres:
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
