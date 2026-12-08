"""`POST /api/reporte/enviar`: mandar el reporte del día ahora, sin esperar al cierre de las 10:00 (Mario, 08/12/2026, ADR-W423).

Nada lo bloquea: lo que falta (pendientes, victoria, «mañana», seguimientos atrasados) se avisa pero no frena
el envío. Cierra el día como el job (`cierre.cerrar_dia`): fija lo sugerido a mano, guarda los números en
la tabla del rol, calcula el estado y lo manda a Discord. Se puede volver a enviar: recalcula y manda de nuevo.
Escribir después del envío sigue guardando, como en un día cerrado por el job.
"""
import logging
from datetime import datetime

from sqlalchemy.orm.attributes import flag_modified

from app import db
from app.reporte_dia.comun import cierre_o_nuevo, datos
from app.reporte_dia.dia import calcular, modulo
from app.reporte_dia.estado import status_guardado

logger = logging.getLogger(__name__)


def enviar(user, rol, dia):
    """Cierra y manda el día. Devuelve (calc, salió_a_discord)."""
    m = modulo(rol)
    close = cierre_o_nuevo(user, dia, rol, m, nacer_cerrado=False)
    calc = calcular(user, dia, rol, close, recalcular=True)
    d = datos(close)
    for item in calc['mano']:
        if item['clave'] not in d['mano'] and item['valor'] is not None:
            d['mano'][item['clave']] = item['valor']
    d['enviado_en'] = datetime.utcnow().isoformat() + 'Z'
    close.data = d
    flag_modified(close, 'data')
    close.escrito_en = datetime.utcnow()
    close.closed_at = close.closed_at or datetime.utcnow()
    close.status = status_guardado(close, calc['faltan'])
    row = m.persistir(user, dia, close, calc['vals'])
    db.session.commit()
    try:
        m.discord(row)
        return calc, True
    except Exception as e:
        logger.error(f"[reporte] Discord al enviar {user.username} {dia}: {e}")
        return calc, False
