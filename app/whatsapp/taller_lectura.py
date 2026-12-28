"""Lo que solo lee del broadcast de los talleres (ADR-W259): el resumen de cada taller."""
from app.models.whatsapp_taller import WaPasoTaller, WaPlanTaller
from app.whatsapp import audiencia
from app.whatsapp.taller import estandar


def resumenes(evento_ids):
    """Para la fila de cada taller en Próximos: {id: {contactos, pasos, programados, lanzados}}."""
    planes = (WaPlanTaller.query.filter(WaPlanTaller.event_id.in_(evento_ids), WaPlanTaller.principal.is_(True)).all()
              if evento_ids else [])
    salida = {}
    for plan in planes:
        estados = [p.estado for p in plan.pasos]
        salida[plan.event_id] = {
            'contactos': len(audiencia.miembros(plan.etiqueta)), 'pasos': len(estados),
            'programados': estados.count(WaPasoTaller.PROGRAMADO), 'lanzados': estados.count(WaPasoTaller.LANZADO),
        }
    hay_estandar = bool(estandar() and estandar().pasos)
    return {'talleres': salida, 'estandar': hay_estandar}
