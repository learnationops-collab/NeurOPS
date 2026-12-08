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
from app.reporte_dia.comun import a_discord, cierre_o_nuevo, datos
from app.reporte_dia.dia import calcular, modulo
from app.reporte_dia.estado import status_guardado

logger = logging.getLogger(__name__)


PASOS_TIEMPO = ('numeros', 'victoria', 'manana')
MAX_SEGUNDOS = 6 * 3600


def _tiempo(crudo):
    """Lo que tardó en hacer el reporte (ADR-W431): {segundos, pasos:{numeros, victoria, manana}, iniciado_en}.
    None si no vino o no sirve."""
    if not isinstance(crudo, dict):
        return None
    def seg(v):
        try:
            return max(0, min(MAX_SEGUNDOS, int(float(v))))
        except (TypeError, ValueError):
            return 0
    pasos = crudo.get('pasos') if isinstance(crudo.get('pasos'), dict) else {}
    limpio = {k: seg(pasos.get(k)) for k in PASOS_TIEMPO}
    total = sum(limpio.values()) or seg(crudo.get('segundos'))
    if not total:
        return None
    return {'segundos': total, 'pasos': limpio, 'iniciado_en': str(crudo.get('iniciado_en') or '')[:40]}


def enviar(user, rol, dia, tiempo=None):
    """Cierra y manda el día. Devuelve (calc, salió_a_discord). `tiempo` se guarda solo la primera vez:
    volver a enviar no pisa lo que tardó el reporte original."""
    m = modulo(rol)
    close = cierre_o_nuevo(user, dia, rol, m, nacer_cerrado=False)
    calc = calcular(user, dia, rol, close, recalcular=True)
    d = datos(close)
    for item in calc['mano']:
        if item['clave'] not in d['mano'] and item['valor'] is not None:
            d['mano'][item['clave']] = item['valor']
    d['enviado_en'] = datetime.utcnow().isoformat() + 'Z'
    t = _tiempo(tiempo)
    if t and not d.get('tiempo'):
        d['tiempo'] = {**t, 'enviado_en': d['enviado_en']}
    close.data = d
    flag_modified(close, 'data')
    close.escrito_en = datetime.utcnow()
    close.closed_at = close.closed_at or datetime.utcnow()
    close.status = status_guardado(close, calc['faltan'])
    row = m.persistir(user, dia, close, calc['vals'])
    db.session.commit()
    try:
        a_discord(m, row, close)
        return calc, True
    except Exception as e:
        logger.error(f"[reporte] Discord al enviar {user.username} {dia}: {e}")
        return calc, False
