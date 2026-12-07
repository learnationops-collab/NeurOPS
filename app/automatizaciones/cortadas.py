"""Recorridos que quedaron «en curso» a mitad de un mensaje (ADR-W396).

En curso es un estado de paso: dura lo que tarda en salir un mensaje. Si una ejecución sigue así, se cortó:
  · un deploy reinició el proceso durante el «escribiendo…», cuando el reloj ya había guardado el
    recorrido y soltado el candado (04/12/2026: dos leads de «cerebro» sin el primer mensaje);
  · Meta falló un momento («Service temporarily unavailable», 02/12/2026) y el motor la dejó para reintentar.
Cada vuelta del reloj las retoma desde el mensaje donde quedaron, sin repetir las partes que ya salieron.
Pasado TARDE desde el corte no se contesta: responder tarde como si fuera recién es peor que no responder.
"""
from datetime import timedelta

from app import db
from app.automatizaciones.modelos import AutEjecucion, IgMensaje
from app.automatizaciones.motor import CORTADA_POR_PAUSA

# Más que cualquier mensaje con sus pausas de «escribiendo…» (hasta 10 s por parte).
QUIETA = timedelta(minutes=2)
TARDE = timedelta(minutes=30)
TARDE_DETALLE = 'Se cortó a mitad de un mensaje y pasó más de media hora: no se contesta tarde'


def retomar(motor):
    """Retoma las ejecuciones en curso que nadie está moviendo. Devuelve cuántas tocó."""
    cortadas = (AutEjecucion.query
                .filter(AutEjecucion.estado == AutEjecucion.EN_CURSO, AutEjecucion.actualizada_en <= motor.ahora - QUIETA)
                .order_by(AutEjecucion.id).all())
    for ejecucion in cortadas:
        # En curso no usa `despertar_en`: acá guarda desde cuándo está cortada, para no reintentar para siempre.
        desde = ejecucion.despertar_en or ejecucion.actualizada_en
        ejecucion.despertar_en = desde
        contacto = ejecucion.contacto
        if motor.ahora - desde > TARDE:
            motor._cerrar(ejecucion, AutEjecucion.ERROR, TARDE_DETALLE)
        elif contacto.bot_pausado_hasta and contacto.bot_pausado_hasta > motor.ahora:
            motor._cerrar(ejecucion, AutEjecucion.CANCELADA, CORTADA_POR_PAUSA)
        else:
            salieron = IgMensaje.query.filter_by(ejecucion_id=ejecucion.id, nodo_id=ejecucion.nodo_actual).count()
            ejecucion.detalle = None
            motor._correr(ejecucion, saltear=salieron)
        db.session.flush()
    return len(cortadas)
